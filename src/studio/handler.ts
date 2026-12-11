import crypto from 'node:crypto';
import {
  checkMilestonePrerequisites,
  computeOverallCompletion,
  createInitialMilestones,
} from '../core/milestones.js';
import { redactObject } from '../core/secrets.js';
import type {
  CrawlReport,
  DestinationBuildArtifact,
  ExtractedPage,
  JobStage,
  MigrationJob,
  ProjectConfig,
  ProjectMilestone,
  ProjectProfile,
  QAReport,
  RebrandingReport,
} from '../core/types.js';
import {
  buildDestinationBundlePortable,
  comparePortable,
  crawlProjectPortable,
  runQAPortable,
  runRebrandingPortable,
  validateProjectConfiguration,
} from '../engine/runtime-engine.js';
import { createSyntheticDemoProject } from '../engine/synthetic-fixtures.js';
import type { StudioStore } from './store.js';

export interface StudioRuntimeConfig {
  environment: string;
  studioName: string;
  runtime: 'cloudflare-workers' | 'node';
  adminUser: string;
  adminPassword: string;
  sessionSecret: string;
  runnerUrl?: string;
  runnerSharedSecret?: string;
  store: StudioStore;
  renderHtml: () => string;
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function timingSafeEqualStr(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function isAuthConfigured(cfg: StudioRuntimeConfig): boolean {
  return (
    typeof cfg.adminUser === 'string' &&
    cfg.adminUser.trim().length > 0 &&
    typeof cfg.adminPassword === 'string' &&
    cfg.adminPassword.trim().length > 0 &&
    typeof cfg.sessionSecret === 'string' &&
    cfg.sessionSecret.trim().length >= 16
  );
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 20;
}

interface SessionPayload {
  u: string;
  jti: string;
  exp: number;
}

function signToken(username: string, secret: string, ttlMs = 12 * 3600 * 1000): string {
  const payload = Buffer.from(
    JSON.stringify({ u: username, jti: crypto.randomUUID(), exp: Date.now() + ttlMs } satisfies SessionPayload),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function parseVerifiedToken(cookieHeader: string | null, secret: string): SessionPayload | null {
  if (!cookieHeader || !secret || secret.length < 16) return null;
  const match = cookieHeader.match(/studio_session=([^;]+)/);
  if (!match) return null;
  const [payload, sig] = match[1].split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.u || !parsed.jti || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function verifyActiveSession(
  cookieHeader: string | null,
  cfg: StudioRuntimeConfig,
): Promise<SessionPayload | null> {
  if (!isAuthConfigured(cfg)) return null;
  const parsed = parseVerifiedToken(cookieHeader, cfg.sessionSecret);
  if (!parsed) return null;
  if (await cfg.store.isSessionRevoked(parsed.jti)) return null;
  return parsed;
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      ...extraHeaders,
    },
  });
}

async function parseBody<T = Record<string, unknown>>(request: Request): Promise<T> {
  try {
    const text = await request.text();
    return text ? (JSON.parse(text) as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

async function createAndTrackJob(
  store: StudioStore,
  projectId: string,
  stage: JobStage,
  fn: (job: MigrationJob) => Promise<Record<string, unknown>>,
): Promise<{ job: MigrationJob; result: Record<string, unknown> }> {
  const now = new Date().toISOString();
  const job: MigrationJob = {
    id: makeId('job'),
    projectId,
    stage,
    status: 'running',
    progress: 10,
    createdAt: now,
    updatedAt: now,
    startedAt: now,
    attempt: 1,
    maxAttempts: 3,
    logs: [
      {
        timestamp: now,
        level: 'info',
        stage,
        message: `Started ${stage} job for project ${projectId}`,
      },
    ],
  };
  await store.saveJob(redactObject(job));

  try {
    const result = await fn(job);
    job.status = 'completed';
    job.progress = 100;
    job.completedAt = new Date().toISOString();
    job.summary = result;
    job.logs.push({
      timestamp: job.completedAt,
      level: 'info',
      stage,
      message: `Completed ${stage} job successfully.`,
    });
    await store.saveJob(redactObject(job));
    return { job, result };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    job.status = 'failed';
    job.error = msg;
    job.completedAt = new Date().toISOString();
    job.logs.push({
      timestamp: job.completedAt,
      level: 'error',
      stage,
      message: `Job failed: ${msg}`,
    });
    await store.saveJob(redactObject(job));
    throw err;
  }
}

async function executeStage(
  store: StudioStore,
  project: ProjectConfig,
  stage: string,
  actor: string,
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const projectId = project.id;

  if (stage === 'audit') {
    const validation = validateProjectConfiguration(project);
    await store.saveArtifact(projectId, 'audit_report', {
      ...validation,
      checkedAt: new Date().toISOString(),
    });
    await store.appendAudit({
      id: makeId('aud'),
      projectId,
      actor,
      action: 'stage.audit',
      details: { valid: validation.valid, errorCount: validation.errors.length },
      createdAt: new Date().toISOString(),
    });
    return validation;
  }

  if (stage === 'inspect') {
    const { job, result } = await createAndTrackJob(store, projectId, 'inspect', async () => {
      const report = await crawlProjectPortable(project, { maxPagesOverride: 5 });
      const inspectData = {
        projectId,
        sourceUrl: project.source.url,
        adapter: report.adapter,
        inspectedAt: new Date().toISOString(),
        pagesDiscovered: report.pagesDiscovered,
        samplePages: report.pages.map((p) => ({
          path: p.path,
          url: p.url,
          title: p.title,
          statusCode: p.statusCode,
          depth: p.depth,
          navigationLinks: p.navigationLinks,
          internalLinksCount: p.internalLinks.length,
          assetsCount: p.assets.length,
        })),
      };
      await store.saveArtifact(projectId, 'inspect_report', inspectData);
      return inspectData;
    });
    await store.appendAudit({
      id: makeId('aud'),
      projectId,
      actor,
      action: 'stage.inspect',
      details: { jobId: job.id, pagesDiscovered: result.pagesDiscovered },
      createdAt: new Date().toISOString(),
    });
    return { job, inspect: result };
  }

  if (stage === 'crawl' || stage === 'extract') {
    const resumeJobId = typeof body.resumeJobId === 'string' ? body.resumeJobId : undefined;
    let alreadyCrawled: string[] = [];
    if (resumeJobId) {
      const existing = await store.getJob(resumeJobId);
      alreadyCrawled = existing?.checkpoint?.crawledUrls ?? [];
    }

    const { job, result } = await createAndTrackJob(store, projectId, 'crawl', async (j) => {
      const crawledUrls = [...alreadyCrawled];
      const report = await crawlProjectPortable(project, {
        alreadyCrawledUrls: alreadyCrawled,
        onProgress: async (count, total, lastUrl) => {
          crawledUrls.push(lastUrl);
          j.progress = Math.min(95, Math.round((count / Math.max(1, total)) * 90) + 5);
          j.checkpoint = { crawledUrls, pendingUrls: [], lastCompletedStage: 'crawl' };
        },
      });

      // Merge with existing pages if resuming
      if (resumeJobId && alreadyCrawled.length > 0) {
        const prev = await store.getArtifact<CrawlReport>(projectId, 'crawl_report');
        if (prev) {
          const byPath = new Map(prev.pages.map((p) => [p.path, p]));
          for (const p of report.pages) byPath.set(p.path, p);
          report.pages = Array.from(byPath.values());
          report.pagesCrawled = report.pages.length;
        }
      }

      await store.saveArtifact(projectId, 'crawl_report', report);
      return {
        pagesDiscovered: report.pagesDiscovered,
        pagesCrawled: report.pagesCrawled,
        pagesFailed: report.pagesFailed,
        assetsDiscovered: report.assetsDiscovered,
      };
    });

    await store.appendAudit({
      id: makeId('aud'),
      projectId,
      actor,
      action: 'stage.crawl',
      details: { jobId: job.id, ...result },
      createdAt: new Date().toISOString(),
    });
    const report = await store.getArtifact<CrawlReport>(projectId, 'crawl_report');
    return { job, report };
  }

  if (stage === 'export') {
    const crawlReport = await store.getArtifact<CrawlReport>(projectId, 'crawl_report');
    if (!crawlReport) throw new Error('No crawl report found. Run Discovery/Extraction first.');
    const exportBundle = {
      projectId,
      exportedAt: new Date().toISOString(),
      pageCount: crawlReport.pages.length,
      assetCount: crawlReport.assetsDiscovered,
      sitemap: crawlReport.pages.map((p) => ({ path: p.path, title: p.title, url: p.url })),
      assets: crawlReport.pages.flatMap((p) => p.assets),
      extractedRecords: crawlReport.pages.map((p) => ({
        path: p.path,
        title: p.title,
        fields: p.extractedFields,
      })),
    };
    await store.saveArtifact(projectId, 'export_bundle', exportBundle);
    await store.appendAudit({
      id: makeId('aud'),
      projectId,
      actor,
      action: 'stage.export',
      details: { pageCount: exportBundle.pageCount, assetCount: exportBundle.assetCount },
      createdAt: new Date().toISOString(),
    });
    return exportBundle;
  }

  if (stage === 'rebrand') {
    const crawlReport = await store.getArtifact<CrawlReport>(projectId, 'crawl_report');
    if (!crawlReport) throw new Error('No crawl report found. Run Crawl/Extraction before Rebranding.');
    const dryRun = Boolean(body.dryRun);
    const approvedIds = Array.isArray(body.approvedIds) ? (body.approvedIds as string[]) : [];

    const { job, result } = await createAndTrackJob(store, projectId, 'rebrand', async () => {
      if (!dryRun) {
        await store.saveArtifact(projectId, 'rollback_snapshot', crawlReport.pages);
      }
      const { pages, report } = runRebrandingPortable(project, crawlReport.pages, {
        dryRun,
        approvedIds,
      });
      await store.saveArtifact(projectId, dryRun ? 'rebrand_preview' : 'rebrand_report', report);
      if (!dryRun) {
        await store.saveArtifact(projectId, 'rebranded_pages', pages);
      }
      return {
        dryRun,
        totalReplacements: report.totalReplacements,
        ambiguousCount: report.ambiguousCount,
        removedLogoAssets: report.removedLogoAssets.length,
        passedValidation: report.passedValidation,
      };
    });

    await store.appendAudit({
      id: makeId('aud'),
      projectId,
      actor,
      action: dryRun ? 'stage.rebrand.preview' : 'stage.rebrand.apply',
      details: { jobId: job.id, ...result },
      createdAt: new Date().toISOString(),
    });
    const report = await store.getArtifact<RebrandingReport>(
      projectId,
      dryRun ? 'rebrand_preview' : 'rebrand_report',
    );
    return { job, report };
  }

  if (stage === 'rollback') {
    const snapshot = await store.getArtifact<ExtractedPage[]>(projectId, 'rollback_snapshot');
    if (!snapshot) throw new Error('No rollback snapshot available for this project.');
    await store.saveArtifact(projectId, 'rebranded_pages', snapshot);
    await store.appendAudit({
      id: makeId('aud'),
      projectId,
      actor,
      action: 'stage.rebrand.rollback',
      details: { restoredPages: snapshot.length },
      createdAt: new Date().toISOString(),
    });
    return { ok: true, restoredPages: snapshot.length };
  }

  if (stage === 'build') {
    const crawlReport = await store.getArtifact<CrawlReport>(projectId, 'crawl_report');
    if (!crawlReport) throw new Error('No crawl report found. Run Extraction first.');
    const rebrandedPages = await store.getArtifact<ExtractedPage[]>(projectId, 'rebranded_pages');
    const targetPages = rebrandedPages ?? crawlReport.pages;

    const { job, result } = await createAndTrackJob(store, projectId, 'build', async () => {
      const artifact = buildDestinationBundlePortable(project, targetPages);
      await store.saveArtifact(projectId, 'destination_build', artifact);
      return { pageCount: artifact.pageCount, brand: artifact.brand, domain: artifact.domain };
    });

    await store.appendAudit({
      id: makeId('aud'),
      projectId,
      actor,
      action: 'stage.build',
      details: { jobId: job.id, ...result },
      createdAt: new Date().toISOString(),
    });
    const buildArtifact = await store.getArtifact<DestinationBuildArtifact>(projectId, 'destination_build');
    return { job, build: buildArtifact };
  }

  if (stage === 'compare' || stage === 'test') {
    const crawlReport = await store.getArtifact<CrawlReport>(projectId, 'crawl_report');
    if (!crawlReport) throw new Error('No crawl report found. Run Extraction first.');
    const rebrandedPages = await store.getArtifact<ExtractedPage[]>(projectId, 'rebranded_pages');
    const targetPages = rebrandedPages ?? crawlReport.pages;
    const destinationBuild = await store.getArtifact<DestinationBuildArtifact>(projectId, 'destination_build');

    const { job, result } = await createAndTrackJob(store, projectId, stage as JobStage, async () => {
      if (stage === 'compare') {
        const comp = comparePortable(project, crawlReport.pages, targetPages);
        await store.saveArtifact(projectId, 'comparison_report', comp);
        return { coveragePercent: comp.coveragePercent, missingPaths: comp.missingPaths.length };
      }
      const { comparison, qa } = runQAPortable(project, crawlReport.pages, targetPages, destinationBuild);
      await store.saveArtifact(projectId, 'comparison_report', comparison);
      await store.saveArtifact(projectId, 'qa_report', qa);
      return {
        passed: qa.passed,
        passedChecks: qa.passedChecks,
        failedChecks: qa.failedChecks,
        coveragePercent: comparison.coveragePercent,
      };
    });

    await store.appendAudit({
      id: makeId('aud'),
      projectId,
      actor,
      action: `stage.${stage}`,
      details: { jobId: job.id, ...result },
      createdAt: new Date().toISOString(),
    });
    const comparison = await store.getArtifact(projectId, 'comparison_report');
    const qa = await store.getArtifact<QAReport>(projectId, 'qa_report');
    return { job, comparison, qa };
  }

  throw new Error(`Unsupported stage: ${stage}`);
}

export async function handleStudioRequest(
  request: Request,
  cfg: StudioRuntimeConfig,
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();
  const { store } = cfg;

  // Public health endpoint
  if (pathname === '/api/health' && method === 'GET') {
    return jsonResponse({
      ok: true,
      service: cfg.studioName,
      environment: cfg.environment,
      runtime: cfg.runtime,
      timestamp: new Date().toISOString(),
    });
  }

  // Serve Web Control Panel UI
  if ((pathname === '/' || pathname === '/index.html') && method === 'GET') {
    return new Response(cfg.renderHtml(), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // Auth endpoints
  if (pathname === '/api/auth/login' && method === 'POST') {
    // Fail closed if server credentials or session secret are missing/weak
    if (!isAuthConfigured(cfg)) {
      return jsonResponse({ error: 'Authentication service is not configured.' }, 503);
    }
    const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? 'local';
    if (!checkLoginRateLimit(ip)) {
      return jsonResponse({ error: 'Too many login attempts. Please wait 1 minute.' }, 429);
    }
    const body = await parseBody<{ username?: string; password?: string }>(request);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username || !password || !password.trim()) {
      return jsonResponse({ error: 'Username and non-empty password are required.' }, 401);
    }
    if (
      timingSafeEqualStr(username, cfg.adminUser.trim()) &&
      timingSafeEqualStr(password, cfg.adminPassword)
    ) {
      const token = signToken(username, cfg.sessionSecret);
      const secureFlag = url.protocol === 'https:' ? '; Secure' : '';
      await store.appendAudit({
        id: makeId('aud'),
        actor: username,
        action: 'auth.login',
        details: { runtime: cfg.runtime },
        createdAt: new Date().toISOString(),
      });
      return jsonResponse(
        { ok: true, user: username },
        200,
        {
          'Set-Cookie': `studio_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${secureFlag}`,
        },
      );
    }
    return jsonResponse({ error: 'Invalid username or password.' }, 401);
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    const active = await verifyActiveSession(request.headers.get('cookie'), cfg);
    if (active) {
      await store.revokeSession(active.jti, active.exp);
      await store.appendAudit({
        id: makeId('aud'),
        actor: active.u,
        action: 'auth.logout',
        details: { sessionRevoked: true },
        createdAt: new Date().toISOString(),
      });
    }
    const secureFlag = url.protocol === 'https:' ? '; Secure' : '';
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': `studio_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureFlag}` },
    );
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    if (!isAuthConfigured(cfg)) {
      return jsonResponse({ authenticated: false, user: null, configured: false }, 503);
    }
    const active = await verifyActiveSession(request.headers.get('cookie'), cfg);
    return jsonResponse({ authenticated: Boolean(active), user: active?.u ?? null });
  }

  // Dedicated Node.js Browser Runner Callback (authenticated by RUNNER_SHARED_SECRET, not session cookie)
  if (pathname === '/api/runner/callback' && method === 'POST') {
    const shared = cfg.runnerSharedSecret?.trim() ?? '';
    if (shared.length < 16) {
      return jsonResponse({ error: 'Runner callback authentication not configured.' }, 503);
    }
    const authHeader = request.headers.get('authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token || !timingSafeEqualStr(token, shared)) {
      return jsonResponse({ error: 'Unauthorized runner callback.' }, 401);
    }
    const body = await parseBody<{
      jobId?: string;
      projectId?: string;
      status?: 'completed' | 'failed';
      error?: string;
      report?: CrawlReport;
    }>(request);
    if (!body.jobId || !body.projectId) {
      return jsonResponse({ error: 'Missing jobId or projectId.' }, 400);
    }
    const job = await store.getJob(body.jobId);
    if (!job) return jsonResponse({ error: 'Job not found.' }, 404);
    const now = new Date().toISOString();
    job.status = body.status === 'completed' ? 'completed' : 'failed';
    job.progress = job.status === 'completed' ? 100 : job.progress ?? 0;
    job.completedAt = now;
    if (body.error) job.error = body.error;
    if (body.report) {
      await store.saveArtifact(body.projectId, 'crawl_report', body.report);
      job.summary = {
        pagesCrawled: body.report.pagesCrawled,
        assetsDiscovered: body.report.assetsDiscovered,
        via: 'external-node-runner',
      };
    }
    job.logs.push({
      timestamp: now,
      level: job.status === 'completed' ? 'info' : 'error',
      stage: job.stage,
      message: `Runner callback received: ${job.status}`,
    });
    await store.saveJob(redactObject(job));
    await store.appendAudit({
      id: makeId('aud'),
      projectId: body.projectId,
      actor: 'browser-runner',
      action: 'runner.callback',
      details: { jobId: body.jobId, status: job.status },
      createdAt: now,
    });
    return jsonResponse({ ok: true, jobId: job.id, status: job.status });
  }

  // Everything under /api/* requires valid admin authentication (fail closed if unconfigured)
  if (pathname.startsWith('/api/')) {
    if (!isAuthConfigured(cfg)) {
      return jsonResponse({ error: 'Authentication service is not configured.' }, 503);
    }
    const session = await verifyActiveSession(request.headers.get('cookie'), cfg);
    if (!session) {
      return jsonResponse({ error: 'Authentication required.' }, 401);
    }
    const user = session.u;

    try {
      // 1. Dashboard Overview
      if (pathname === '/api/dashboard' && method === 'GET') {
        const projects = await store.listProjects();
        const jobs = await store.listJobs();
        const audit = await store.listAudit(undefined, 20);
        const projectSummaries = await Promise.all(
          projects.map(async (p) => {
            const ms = await store.listMilestones(p.id);
            const qa = await store.getArtifact<QAReport>(p.id, 'qa_report');
            const crawl = await store.getArtifact<CrawlReport>(p.id, 'crawl_report');
            return {
              id: p.id,
              name: p.name,
              sourceUrl: p.source.url,
              adapter: p.crawl.adapter,
              oldBrand: p.rebranding.oldBrand,
              newBrand: p.rebranding.newBrand,
              completionPercent: computeOverallCompletion(ms),
              milestonesCompleted: ms.filter((m) => m.status === 'completed').length,
              milestonesTotal: ms.length,
              pagesCrawled: crawl?.pagesCrawled ?? 0,
              qaPassed: qa?.passed ?? null,
            };
          }),
        );
        return jsonResponse({
          kpis: {
            totalProjects: projects.length,
            totalJobs: jobs.length,
            completedJobs: jobs.filter((j) => j.status === 'completed').length,
            failedJobs: jobs.filter((j) => j.status === 'failed').length,
            qaPassedProjects: projectSummaries.filter((p) => p.qaPassed === true).length,
          },
          projects: projectSummaries,
          recentJobs: jobs.slice(0, 10),
          recentAudit: audit,
        });
      }

      // 2. Profiles
      if (pathname === '/api/profiles' && method === 'GET') {
        return jsonResponse({ profiles: await store.listProfiles() });
      }
      if (pathname === '/api/profiles' && method === 'POST') {
        const body = await parseBody<Partial<ProjectProfile>>(request);
        if (!body.id || !body.name) return jsonResponse({ error: 'Profile id and name are required.' }, 400);
        const profile: ProjectProfile = {
          id: body.id.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
          name: body.name,
          description: body.description ?? '',
          template: body.template ?? {},
          createdAt: new Date().toISOString(),
        };
        await store.saveProfile(profile);
        await store.appendAudit({
          id: makeId('aud'),
          actor: user,
          action: 'profile.save',
          details: { profileId: profile.id },
          createdAt: new Date().toISOString(),
        });
        return jsonResponse({ ok: true, profile }, 201);
      }

      // 3. Projects CRUD + Synthetic Demo Loader
      if (pathname === '/api/projects' && method === 'GET') {
        return jsonResponse({ projects: await store.listProjects() });
      }

      if (pathname === '/api/projects/demo' && method === 'POST') {
        const body = await parseBody<{ variant?: 'alpha' | 'beta' | 'both' }>(request);
        const variants: Array<'alpha' | 'beta'> =
          body.variant === 'alpha' ? ['alpha'] : body.variant === 'beta' ? ['beta'] : ['alpha', 'beta'];
        const created: ProjectConfig[] = [];
        for (const v of variants) {
          const proj = createSyntheticDemoProject(v);
          await store.saveProject(proj);
          const existingMs = await store.listMilestones(proj.id);
          if (existingMs.length === 0) {
            await store.saveMilestones(proj.id, createInitialMilestones(proj));
          }
          created.push(proj);
        }
        await store.appendAudit({
          id: makeId('aud'),
          actor: user,
          action: 'project.demo.seed',
          details: { created: created.map((c) => c.id) },
          createdAt: new Date().toISOString(),
        });
        return jsonResponse({ ok: true, projects: created }, 201);
      }

      if (pathname === '/api/projects' && method === 'POST') {
        const body = await parseBody<ProjectConfig>(request);
        const validation = validateProjectConfiguration(body);
        if (!validation.valid) {
          return jsonResponse({ error: 'Configuration validation failed', details: validation.errors }, 400);
        }
        await store.saveProject(body);
        await store.saveMilestones(body.id, createInitialMilestones(body));
        await store.appendAudit({
          id: makeId('aud'),
          projectId: body.id,
          actor: user,
          action: 'project.create',
          details: { name: body.name, adapter: body.crawl.adapter },
          createdAt: new Date().toISOString(),
        });
        return jsonResponse({ ok: true, project: body }, 201);
      }

      const projectMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)$/);
      if (projectMatch) {
        const id = projectMatch[1];
        if (method === 'GET') {
          const project = await store.getProject(id);
          if (!project) return jsonResponse({ error: 'Project not found' }, 404);
          let milestones = await store.listMilestones(id);
          if (milestones.length === 0) {
            milestones = createInitialMilestones(project);
            await store.saveMilestones(id, milestones);
          }
          return jsonResponse({ project, milestones });
        }
        if (method === 'PUT') {
          const body = await parseBody<ProjectConfig>(request);
          body.id = id;
          const validation = validateProjectConfiguration(body);
          if (!validation.valid) {
            return jsonResponse({ error: 'Configuration validation failed', details: validation.errors }, 400);
          }
          await store.saveProject(body);
          await store.appendAudit({
            id: makeId('aud'),
            projectId: id,
            actor: user,
            action: 'project.update',
            details: { name: body.name },
            createdAt: new Date().toISOString(),
          });
          return jsonResponse({ ok: true, project: body });
        }
        if (method === 'DELETE') {
          await store.deleteProject(id);
          await store.appendAudit({
            id: makeId('aud'),
            projectId: id,
            actor: user,
            action: 'project.delete',
            createdAt: new Date().toISOString(),
          });
          return jsonResponse({ ok: true });
        }
      }

      // 4. Milestones
      const msListMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/milestones$/);
      if (msListMatch && method === 'GET') {
        const id = msListMatch[1];
        const project = await store.getProject(id);
        if (!project) return jsonResponse({ error: 'Project not found' }, 404);
        let milestones = await store.listMilestones(id);
        if (milestones.length === 0) {
          milestones = createInitialMilestones(project);
          await store.saveMilestones(id, milestones);
        }
        return jsonResponse({
          milestones,
          overallCompletionPercent: computeOverallCompletion(milestones),
        });
      }

      const msActionMatch = pathname.match(
        /^\/api\/projects\/([a-z0-9-]+)\/milestones\/([A-Za-z0-9-]+)\/(run|approve|pause|resume|retry)$/,
      );
      if (msActionMatch && method === 'POST') {
        const [, projectId, milestoneId, action] = msActionMatch;
        const project = await store.getProject(projectId);
        if (!project) return jsonResponse({ error: 'Project not found' }, 404);
        let milestones = await store.listMilestones(projectId);
        if (milestones.length === 0) {
          milestones = createInitialMilestones(project);
          await store.saveMilestones(projectId, milestones);
        }
        const milestone = milestones.find((m) => m.id === milestoneId);
        if (!milestone) return jsonResponse({ error: 'Milestone not found' }, 404);
        const body = await parseBody<Record<string, unknown>>(request);

        if (action === 'pause') {
          milestone.status = 'paused';
          milestone.logs.push(`[${new Date().toISOString()}] Paused by ${user}.`);
          await store.saveMilestone(projectId, milestone);
          return jsonResponse({ ok: true, milestone });
        }

        if (action === 'approve') {
          milestone.approvedBy = user;
          milestone.approvedAt = new Date().toISOString();
          milestone.status = 'completed';
          milestone.completionPercent = 100;
          milestone.logs.push(`[${milestone.approvedAt}] Approved by ${user}.`);
          if (milestone.id === 'M5-rebrand') {
            // Execute actual live rebrand upon approval
            const res = await executeStage(store, project, 'rebrand', user, {
              dryRun: false,
              approvedIds: body.approvedIds ?? [],
            });
            milestone.evidence = res.report as Record<string, unknown>;
          }
          await store.saveMilestone(projectId, milestone);
          await store.appendAudit({
            id: makeId('aud'),
            projectId,
            actor: user,
            action: 'milestone.approve',
            details: { milestoneId },
            createdAt: new Date().toISOString(),
          });
          return jsonResponse({ ok: true, milestone });
        }

        // run / resume / retry
        const prereq = checkMilestonePrerequisites(milestones, milestoneId);
        if (!prereq.ready) {
          milestone.status = 'blocked';
          milestone.blockers = prereq.unmet.map((u) => `Unmet prerequisite: ${u}`);
          await store.saveMilestone(projectId, milestone);
          return jsonResponse(
            { error: 'Milestone prerequisites not met', blockers: milestone.blockers, milestone },
            409,
          );
        }

        milestone.status = 'running';
        milestone.errors = [];
        milestone.blockers = [];
        milestone.logs.push(`[${new Date().toISOString()}] ${action.toUpperCase()} triggered by ${user}.`);
        await store.saveMilestone(projectId, milestone);

        try {
          if (milestone.id === 'M5-rebrand' && milestone.requiresApproval && !milestone.approvedAt) {
            const preview = await executeStage(store, project, 'rebrand', user, { dryRun: true });
            milestone.status = 'awaiting_approval';
            milestone.completionPercent = 65;
            milestone.evidence = preview.report as Record<string, unknown>;
            milestone.logs.push(
              `[${new Date().toISOString()}] Dry-run preview complete. Awaiting human approval gate.`,
            );
            await store.saveMilestone(projectId, milestone);
            return jsonResponse({ ok: true, milestone, preview });
          }

          if (milestone.id === 'M8-deploy') {
            const qa = await store.getArtifact<QAReport>(projectId, 'qa_report');
            if (!qa?.passed) {
              milestone.status = 'blocked';
              milestone.blockers = ['Automated QA must pass before deployment handoff.'];
              await store.saveMilestone(projectId, milestone);
              return jsonResponse({ error: 'Blocked: QA has not passed.', milestone }, 409);
            }
            milestone.status = 'awaiting_approval';
            milestone.completionPercent = 80;
            milestone.validationResults = qa.checks.map((c) => ({
              check: c.name,
              passed: c.passed,
              details: c.details,
            }));
            milestone.evidence = {
              deploymentTarget: project.destination.deployment,
              github: project.destination.github,
              qaPassed: true,
            };
            milestone.logs.push(`[${new Date().toISOString()}] Deployment readiness verified. Awaiting final approval.`);
            await store.saveMilestone(projectId, milestone);
            return jsonResponse({ ok: true, milestone });
          }

          const res = await executeStage(store, project, milestone.stage, user, body);
          milestone.status = 'completed';
          milestone.completionPercent = 100;
          milestone.evidence = res;
          if (milestone.id === 'M7-qa' && res.qa) {
            const qa = res.qa as QAReport;
            milestone.validationResults = qa.checks.map((c) => ({
              check: c.name,
              passed: c.passed,
              details: c.details,
            }));
            if (!qa.passed) {
              milestone.status = 'failed';
              milestone.completionPercent = 70;
              milestone.errors = qa.checks.filter((c) => !c.passed).map((c) => c.details);
            }
          }
          milestone.logs.push(`[${new Date().toISOString()}] Milestone finished with status: ${milestone.status}.`);
          await store.saveMilestone(projectId, milestone);
          return jsonResponse({ ok: true, milestone, result: res });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          milestone.status = 'failed';
          milestone.errors.push(msg);
          milestone.logs.push(`[${new Date().toISOString()}] Error: ${msg}`);
          await store.saveMilestone(projectId, milestone);
          return jsonResponse({ error: msg, milestone }, 500);
        }
      }

      // 5. Direct pipeline stage execution
      const stageMatch = pathname.match(
        /^\/api\/projects\/([a-z0-9-]+)\/run\/(audit|inspect|crawl|extract|export|rebrand|rollback|build|compare|test)$/,
      );
      if (stageMatch && method === 'POST') {
        const [, projectId, stage] = stageMatch;
        const project = await store.getProject(projectId);
        if (!project) return jsonResponse({ error: 'Project not found' }, 404);
        const body = await parseBody<Record<string, unknown>>(request);
        const res = await executeStage(store, project, stage, user, body);
        return jsonResponse(res);
      }

      // 5b. Dedicated Node.js Browser Runner Dispatch (Worker -> Runner)
      const runnerDispatchMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/runner\/dispatch$/);
      if (runnerDispatchMatch && method === 'POST') {
        const projectId = runnerDispatchMatch[1];
        const project = await store.getProject(projectId);
        if (!project) return jsonResponse({ error: 'Project not found' }, 404);
        const body = await parseBody<{ runnerUrl?: string; callbackUrl?: string }>(request);
        const runnerUrl = (body.runnerUrl || project.destination.deployment?.browserRunnerUrl || cfg.runnerUrl || '').trim();
        const shared = cfg.runnerSharedSecret?.trim() ?? '';
        if (!runnerUrl) {
          return jsonResponse({ error: 'No dedicated Node.js runner URL configured.' }, 400);
        }
        if (shared.length < 16) {
          return jsonResponse({ error: 'RUNNER_SHARED_SECRET is not configured (>= 16 chars required).' }, 503);
        }

        const now = new Date().toISOString();
        const job: MigrationJob = {
          id: makeId('job'),
          projectId,
          stage: 'crawl',
          status: 'running',
          progress: 15,
          createdAt: now,
          updatedAt: now,
          startedAt: now,
          attempt: 1,
          maxAttempts: 3,
          logs: [{ timestamp: now, level: 'info', stage: 'crawl', message: `Dispatching job to Node.js runner: ${runnerUrl}` }],
        };
        await store.saveJob(redactObject(job));

        try {
          const runnerRes = await fetch(`${runnerUrl.replace(/\/+$/, '')}/runner/execute`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${shared}`,
            },
            body: JSON.stringify({ jobId: job.id, project, callbackUrl: body.callbackUrl }),
            signal: AbortSignal.timeout(15_000),
          });
          const runnerData = (await runnerRes.json().catch(() => ({}))) as {
            ok?: boolean;
            error?: string;
            report?: CrawlReport;
          };
          if (!runnerRes.ok || !runnerData.ok) {
            throw new Error(runnerData.error || `Runner responded with HTTP ${runnerRes.status}`);
          }
          if (runnerData.report) {
            await store.saveArtifact(projectId, 'crawl_report', runnerData.report);
          }
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = new Date().toISOString();
          job.summary = {
            pagesCrawled: runnerData.report?.pagesCrawled ?? 0,
            assetsDiscovered: runnerData.report?.assetsDiscovered ?? 0,
            via: 'external-node-runner',
          };
          job.logs.push({ timestamp: job.completedAt, level: 'info', stage: 'crawl', message: 'Runner completed job and persisted crawl_report.' });
          await store.saveJob(redactObject(job));
          await store.appendAudit({
            id: makeId('aud'),
            projectId,
            actor: user,
            action: 'runner.dispatch.completed',
            details: { jobId: job.id, runnerUrl },
            createdAt: job.completedAt,
          });
          return jsonResponse({ ok: true, job, report: runnerData.report });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          job.status = 'failed';
          job.error = `Runner unavailable or failed: ${msg}`;
          job.completedAt = new Date().toISOString();
          job.logs.push({ timestamp: job.completedAt, level: 'error', stage: 'crawl', message: job.error });
          await store.saveJob(redactObject(job));
          await store.appendAudit({
            id: makeId('aud'),
            projectId,
            actor: user,
            action: 'runner.dispatch.failed',
            details: { jobId: job.id, error: msg },
            createdAt: job.completedAt,
          });
          return jsonResponse({ error: job.error, job }, 502);
        }
      }

      // 6. Artifacts & Exports
      const artMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/artifacts\/([a-z0-9_-]+)$/);
      if (artMatch && method === 'GET') {
        const [, projectId, kind] = artMatch;
        const data = await store.getArtifact(projectId, kind);
        return jsonResponse({ projectId, kind, data });
      }

      const expMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/export\/(json|markdown|csv)$/);
      if (expMatch && method === 'GET') {
        const [, projectId, format] = expMatch;
        const project = await store.getProject(projectId);
        if (!project) return jsonResponse({ error: 'Project not found' }, 404);
        const crawl = await store.getArtifact<CrawlReport>(projectId, 'crawl_report');
        const rebrand = await store.getArtifact<RebrandingReport>(projectId, 'rebrand_report');
        const comparison = await store.getArtifact(projectId, 'comparison_report');
        const qa = await store.getArtifact<QAReport>(projectId, 'qa_report');

        if (format === 'json') {
          return new Response(
            JSON.stringify({ project, crawl, rebrand, comparison, qa }, null, 2),
            {
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Content-Disposition': `attachment; filename="${projectId}-report.json"`,
              },
            },
          );
        }
        if (format === 'csv') {
          const rows = ['path,title,status,assets,links'];
          for (const p of crawl?.pages ?? []) {
            rows.push(
              `"${p.path}","${p.title.replace(/"/g, '""')}",${p.statusCode},${p.assets.length},${p.internalLinks.length}`,
            );
          }
          return new Response(rows.join('\n'), {
            headers: {
              'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition': `attachment; filename="${projectId}-pages.csv"`,
            },
          });
        }
        const md = [
          `# Migration & Rebranding Report — ${project.name}`,
          `- **Project ID:** ${project.id}`,
          `- **Source:** ${project.source.url} (${project.crawl.adapter})`,
          `- **Rebrand:** ${project.rebranding.oldBrand} (${project.rebranding.oldDomain}) -> ${project.rebranding.newBrand} (${project.rebranding.newDomain})`,
          `- **Pages Crawled:** ${crawl?.pagesCrawled ?? 0}`,
          `- **Total Replacements:** ${rebrand?.totalReplacements ?? 0}`,
          `- **QA Status:** ${qa ? (qa.passed ? 'PASSED' : 'FAILED') : 'Not Run'}`,
        ].join('\n');
        return new Response(md, {
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Content-Disposition': `attachment; filename="${projectId}-report.md"`,
          },
        });
      }

      // 7. Jobs management (list, pause, resume, retry)
      if (pathname === '/api/jobs' && method === 'GET') {
        const projectId = url.searchParams.get('projectId') ?? undefined;
        return jsonResponse({ jobs: await store.listJobs(projectId) });
      }

      const jobActionMatch = pathname.match(/^\/api\/jobs\/([A-Za-z0-9_-]+)\/(pause|resume|retry)$/);
      if (jobActionMatch && method === 'POST') {
        const [, jobId, action] = jobActionMatch;
        const job = await store.getJob(jobId);
        if (!job) return jsonResponse({ error: 'Job not found' }, 404);
        const now = new Date().toISOString();

        if (action === 'pause') {
          job.status = 'paused';
          job.logs.push({ timestamp: now, level: 'warn', stage: job.stage, message: `Paused by ${user}.` });
          await store.saveJob(job);
          return jsonResponse({ ok: true, job });
        }

        if (action === 'retry') {
          if (job.attempt >= job.maxAttempts) {
            return jsonResponse({ error: `Max attempts (${job.maxAttempts}) reached.` }, 400);
          }
          job.attempt += 1;
          job.status = 'pending';
          job.error = undefined;
          job.logs.push({
            timestamp: now,
            level: 'warn',
            stage: job.stage,
            message: `Retry #${job.attempt} triggered by ${user}.`,
          });
          await store.saveJob(job);
          const proj = await store.getProject(job.projectId);
          if (proj) {
            const res = await executeStage(store, proj, job.stage, user, {});
            return jsonResponse({ ok: true, retriedFrom: job.id, result: res });
          }
          return jsonResponse({ ok: true, job });
        }

        if (action === 'resume') {
          job.status = 'running';
          job.logs.push({ timestamp: now, level: 'info', stage: job.stage, message: `Resumed by ${user}.` });
          await store.saveJob(job);
          const proj = await store.getProject(job.projectId);
          if (proj) {
            const res = await executeStage(store, proj, job.stage, user, { resumeJobId: job.id });
            return jsonResponse({ ok: true, resumedFrom: job.id, result: res });
          }
          return jsonResponse({ ok: true, job });
        }
      }

      // 8. Audit History
      if (pathname === '/api/audit' && method === 'GET') {
        const projectId = url.searchParams.get('projectId') ?? undefined;
        return jsonResponse({ events: await store.listAudit(projectId, 100) });
      }

      // 9. Deployment Status
      if (pathname === '/api/deployment' && method === 'GET') {
        return jsonResponse({
          controlPlane: {
            provider: 'Cloudflare Workers',
            runtime: cfg.runtime,
            environment: cfg.environment,
            database: cfg.runtime === 'cloudflare-workers' ? 'Cloudflare D1 (migration-rebranding-studio-db)' : 'Local FileStudioStore (.studio-data)',
            devUrl: 'https://migration-rebranding-studio-dev.168peptides.workers.dev',
            status: 'healthy',
          },
          browserRunner: {
            architecture: 'Dedicated Node.js Playwright/Chromium Runner (decoupled from Workers)',
            supportedAdapters: ['http', 'synthetic', 'firecrawl', 'playwright (external runner)', 'filesystem (CLI/local)'],
            command: 'npm run studio:dev / npm run migration:crawl',
          },
          security: {
            authMode: 'HMAC-SHA256 Signed HttpOnly SameSite=Strict Cookie',
            rateLimiting: 'Enabled (20 login attempts / min)',
            secretStorage: 'Cloudflare Worker Secrets / Local .cursor/secrets/secrets.local.json (gitignored)',
            secretRedaction: 'Enabled on all job logs and audit events',
          },
        });
      }

      return jsonResponse({ error: 'API route not found' }, 404);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : String(err) },
        500,
      );
    }
  }

  return new Response('Not Found', { status: 404 });
}
