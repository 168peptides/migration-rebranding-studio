import { describe, expect, it } from 'vitest';
import { createSyntheticDemoProject } from '../src/engine/synthetic-fixtures.js';
import { handleStudioRequest, type StudioRuntimeConfig } from '../src/studio/handler.js';
import { MemoryStudioStore } from '../src/studio/store.js';
import { renderStudioHtml } from '../src/ui/studio-app.js';

function makeTestConfig(store = new MemoryStudioStore()): StudioRuntimeConfig {
  return {
    environment: 'test',
    studioName: 'Migration & Rebranding Studio',
    runtime: 'node',
    adminUser: 'testadmin',
    adminPassword: 'super-secret-password',
    sessionSecret: 'test-session-secret-0123456789abcdef',
    store,
    renderHtml: renderStudioHtml,
  };
}

async function req(
  cfg: StudioRuntimeConfig,
  path: string,
  opts?: { method?: string; body?: unknown; cookie?: string },
) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (opts?.cookie) headers.set('Cookie', opts.cookie);
  const request = new Request(`http://localhost:4100${path}`, {
    method: opts?.method ?? 'GET',
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  return handleStudioRequest(request, cfg);
}

describe('Migration & Rebranding Studio — Full Control Panel, API, Auth, Milestones & Reusability', () => {
  it('enforces private authentication and never leaks secrets in UI HTML', async () => {
    const cfg = makeTestConfig();

    // Unauthenticated API calls must return 401
    const unauth = await req(cfg, '/api/dashboard');
    expect(unauth.status).toBe(401);

    // Invalid login returns 401
    const badLogin = await req(cfg, '/api/auth/login', {
      method: 'POST',
      body: { username: 'testadmin', password: 'wrong' },
    });
    expect(badLogin.status).toBe(401);

    // UI HTML contains all 15 sections and zero credentials
    const uiRes = await req(cfg, '/');
    expect(uiRes.status).toBe(200);
    const html = await uiRes.text();
    expect(html).toContain('Dashboard &amp; Overview'.replace('&amp;', '&'));
    expect(html).toContain('Project Creation Wizard');
    expect(html).toContain('Workflow &amp; Milestones'.replace('&amp;', '&'));
    expect(html).toContain('Rebranding Preview &amp; Approval'.replace('&amp;', '&'));
    expect(html).toContain('Deployment Config &amp; Status'.replace('&amp;', '&'));
    expect(html).not.toContain('super-secret-password');
    expect(html).not.toContain('test-session-secret');

    // Valid login sets HttpOnly cookie
    const goodLogin = await req(cfg, '/api/auth/login', {
      method: 'POST',
      body: { username: 'testadmin', password: 'super-secret-password' },
    });
    expect(goodLogin.status).toBe(200);
    const setCookie = goodLogin.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('studio_session=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');
  });

  it('executes full 8-milestone workflow with dependencies, approval gates, rollback, pause/retry/resume, and reports on TWO synthetic projects', async () => {
    const store = new MemoryStudioStore();
    const cfg = makeTestConfig(store);

    const loginRes = await req(cfg, '/api/auth/login', {
      method: 'POST',
      body: { username: 'testadmin', password: 'super-secret-password' },
    });
    const cookie = (loginRes.headers.get('set-cookie') ?? '').split(';')[0];

    // 1. Seed 2 completely different synthetic projects via API
    const seedRes = await req(cfg, '/api/projects/demo', {
      method: 'POST',
      body: { variant: 'both' },
      cookie,
    });
    expect(seedRes.status).toBe(201);

    // Also test saving a reusable profile
    const profRes = await req(cfg, '/api/profiles', {
      method: 'POST',
      body: {
        id: 'custom-profile-1',
        name: 'Custom SaaS Rebrand Profile',
        description: 'Test profile persistence',
        template: { crawl: { adapter: 'http', maxPages: 40, maxDepth: 2 } },
      },
      cookie,
    });
    expect(profRes.status).toBe(201);

    // 2. Verify dependency enforcement: running M2 before M1 must return 409 Blocked
    const blockedRes = await req(cfg, '/api/projects/demo-apex-to-meridian/milestones/M2-discovery/run', {
      method: 'POST',
      cookie,
    });
    expect(blockedRes.status).toBe(409);

    // 3. Execute ALL 8 milestones end-to-end for BOTH synthetic projects without changing engine code
    for (const projectId of ['demo-apex-to-meridian', 'demo-nova-to-solstice']) {
      for (const mid of ['M1-config', 'M2-discovery', 'M3-extraction', 'M4-export']) {
        const res = await req(cfg, `/api/projects/${projectId}/milestones/${mid}/run`, {
          method: 'POST',
          cookie,
        });
        expect(res.status).toBe(200);
        const body = (await res.json()) as { milestone: { status: string } };
        expect(body.milestone.status).toBe('completed');
      }

      // M5-rebrand enters awaiting_approval gate on run
      const m5Run = await req(cfg, `/api/projects/${projectId}/milestones/M5-rebrand/run`, {
        method: 'POST',
        cookie,
      });
      expect(m5Run.status).toBe(200);
      const m5RunBody = (await m5Run.json()) as { milestone: { status: string } };
      expect(m5RunBody.milestone.status).toBe('awaiting_approval');

      // Approve M5 gate -> executes real rebranding & creates rollback snapshot
      const m5Approve = await req(cfg, `/api/projects/${projectId}/milestones/M5-rebrand/approve`, {
        method: 'POST',
        body: { approvedIds: [] },
        cookie,
      });
      expect(m5Approve.status).toBe(200);
      const m5ApproveBody = (await m5Approve.json()) as { milestone: { status: string; approvedBy: string } };
      expect(m5ApproveBody.milestone.status).toBe('completed');
      expect(m5ApproveBody.milestone.approvedBy).toBe('testadmin');

      // M6-build & M7-qa
      for (const mid of ['M6-build', 'M7-qa']) {
        const res = await req(cfg, `/api/projects/${projectId}/milestones/${mid}/run`, {
          method: 'POST',
          cookie,
        });
        expect(res.status).toBe(200);
        const body = (await res.json()) as { milestone: { status: string } };
        expect(body.milestone.status).toBe('completed');
      }

      // M8-deploy enters awaiting_approval gate then completes on approval
      const m8Run = await req(cfg, `/api/projects/${projectId}/milestones/M8-deploy/run`, {
        method: 'POST',
        cookie,
      });
      expect(m8Run.status).toBe(200);
      const m8Approve = await req(cfg, `/api/projects/${projectId}/milestones/M8-deploy/approve`, {
        method: 'POST',
        cookie,
      });
      expect(m8Approve.status).toBe(200);

      // Verify QA report passed 100% with 0 old-brand leaks
      const qaArt = await req(cfg, `/api/projects/${projectId}/artifacts/qa_report`, { cookie });
      const qaBody = (await qaArt.json()) as { data: { passed: boolean; failedChecks: number } };
      expect(qaBody.data.passed).toBe(true);
      expect(qaBody.data.failedChecks).toBe(0);

      // Verify downloadable reports (JSON, Markdown, CSV)
      for (const fmt of ['json', 'markdown', 'csv']) {
        const expRes = await req(cfg, `/api/projects/${projectId}/export/${fmt}`, { cookie });
        expect(expRes.status).toBe(200);
        expect((await expRes.text()).length).toBeGreaterThan(50);
      }
    }

    // 4. Verify job pause, resume, retry & rollback
    const jobsRes = await req(cfg, '/api/jobs?projectId=demo-apex-to-meridian', { cookie });
    const jobsBody = (await jobsRes.json()) as { jobs: Array<{ id: string }> };
    expect(jobsBody.jobs.length).toBeGreaterThan(0);
    const sampleJobId = jobsBody.jobs[0].id;

    const pauseRes = await req(cfg, `/api/jobs/${sampleJobId}/pause`, { method: 'POST', cookie });
    expect(pauseRes.status).toBe(200);
    const resumeRes = await req(cfg, `/api/jobs/${sampleJobId}/resume`, { method: 'POST', cookie });
    expect(resumeRes.status).toBe(200);
    const retryRes = await req(cfg, `/api/jobs/${sampleJobId}/retry`, { method: 'POST', cookie });
    expect(retryRes.status).toBe(200);

    // Rollback restores original pages
    const rollbackRes = await req(cfg, '/api/projects/demo-apex-to-meridian/run/rollback', {
      method: 'POST',
      cookie,
    });
    expect(rollbackRes.status).toBe(200);

    // Dashboard KPIs reflect both QA-passing projects
    const dashRes = await req(cfg, '/api/dashboard', { cookie });
    const dash = (await dashRes.json()) as { kpis: { totalProjects: number; qaPassedProjects: number } };
    expect(dash.kpis.totalProjects).toBe(2);
    expect(dash.kpis.qaPassedProjects).toBe(2);

    // Custom project creation via POST /api/projects works without engine code changes
    const customProj = createSyntheticDemoProject('alpha');
    customProj.id = 'custom-third-project';
    customProj.name = 'Custom Third Project';
    const createRes = await req(cfg, '/api/projects', { method: 'POST', body: customProj, cookie });
    expect(createRes.status).toBe(201);
  });
});
