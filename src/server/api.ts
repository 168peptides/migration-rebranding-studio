import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createDefaultProjectConfig, loadProjectConfig, saveProjectConfig, validateProjectConfig } from '../core/config.js';
import { resolveSecret } from '../core/secrets.js';
import type { ProjectConfig } from '../core/types.js';
import { MigrationEngine } from '../engine/migration-engine.js';

const PORT = Number(process.env.PORT ?? 4100);
const DATA_DIR = path.resolve(process.cwd(), '.studio-data');
const PROJECTS_DIR = path.join(DATA_DIR, 'projects');
fs.mkdirSync(PROJECTS_DIR, { recursive: true });

const engine = new MigrationEngine();

const ADMIN_USER =
  process.env.STUDIO_ADMIN_USER ?? resolveSecret('migrationStudio.adminUsername').value ?? 'admin';
const ADMIN_PASS =
  process.env.STUDIO_ADMIN_PASSWORD ?? resolveSecret('migrationStudio.adminPassword').value ?? 'studio-dev-local';
const SESSION_SECRET =
  process.env.STUDIO_SESSION_SECRET ??
  resolveSecret('migrationStudio.sessionSecret').value ??
  crypto.randomBytes(32).toString('hex');

const rateLimits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string, limit = 120, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimits.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

function signSession(username: string): string {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + 8 * 3600 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(cookieHeader?: string): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(/studio_session=([^;]+)/);
  if (!match) return null;
  const [payload, sig] = match[1].split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { u: string; exp: number };
    if (Date.now() > data.exp) return null;
    return data.u;
  } catch {
    return null;
  }
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function sendJson(res: http.ServerResponse, status: number, data: unknown, headers?: Record<string, string>) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}

function listProjects(): Array<{ id: string; configPath: string; config: ProjectConfig }> {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  const entries = fs.readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.yaml') || f.endsWith('.json'));
  return entries.map((f) => {
    const configPath = path.join(PROJECTS_DIR, f);
    const config = loadProjectConfig(configPath);
    return { id: config.id, configPath, config };
  });
}

export function createStudioServer(): http.Server {
  return http.createServer(async (req, res) => {
    const ip = req.socket.remoteAddress ?? 'unknown';
    if (!checkRateLimit(ip)) {
      return sendJson(res, 429, { error: 'Too many requests' });
    }

    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const pathname = url.pathname;
    const method = req.method ?? 'GET';

    // Public health check
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, service: 'migration-rebranding-studio', timestamp: new Date().toISOString() });
    }

    // Serve Web Control Panel UI
    if ((pathname === '/' || pathname === '/index.html') && method === 'GET') {
      const htmlPath = path.resolve(process.cwd(), 'public/index.html');
      if (fs.existsSync(htmlPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(fs.readFileSync(htmlPath, 'utf8'));
        return;
      }
    }

    // Auth endpoints
    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      if (body.username === ADMIN_USER && body.password === ADMIN_PASS) {
        const token = signSession(String(body.username));
        return sendJson(
          res,
          200,
          { ok: true, user: body.username },
          { 'Set-Cookie': `studio_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800` },
        );
      }
      return sendJson(res, 401, { error: 'Invalid credentials' });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': 'studio_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' },
      );
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      const user = verifySession(req.headers.cookie);
      return sendJson(res, 200, { authenticated: Boolean(user), user });
    }

    // All remaining /api/* routes require authentication
    if (pathname.startsWith('/api/')) {
      const user = verifySession(req.headers.cookie);
      if (!user) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }

      try {
        if (pathname === '/api/projects' && method === 'GET') {
          return sendJson(res, 200, { projects: listProjects().map((p) => p.config) });
        }

        if (pathname === '/api/projects' && method === 'POST') {
          const body = await readJsonBody(req);
          const config =
            body.source && body.crawl && body.destination
              ? (body as unknown as ProjectConfig)
              : createDefaultProjectConfig({
                  id: String(body.id ?? `proj-${Date.now()}`),
                  name: String(body.name ?? 'Untitled Project'),
                  sourceUrl: String(body.sourceUrl ?? 'https://example.com/'),
                  oldBrand: String(body.oldBrand ?? 'Old Brand'),
                  newBrand: String(body.newBrand ?? 'New Brand'),
                  oldDomain: String(body.oldDomain ?? 'example.com'),
                  newDomain: String(body.newDomain ?? 'new-example.com'),
                  adapter: (body.adapter as ProjectConfig['crawl']['adapter']) ?? 'http',
                });

          const validation = validateProjectConfig(config);
          if (!validation.valid) {
            return sendJson(res, 400, { error: 'Validation failed', details: validation.errors });
          }

          const configPath = path.join(PROJECTS_DIR, `${config.id}.yaml`);
          saveProjectConfig(configPath, config);
          return sendJson(res, 201, { ok: true, project: config });
        }

        const runMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/run\/(audit|inspect|crawl|export|rebrand|build|compare|test)$/);
        if (runMatch && method === 'POST') {
          const [, projectId, stage] = runMatch;
          const configPath = path.join(PROJECTS_DIR, `${projectId}.yaml`);
          if (!fs.existsSync(configPath)) return sendJson(res, 404, { error: 'Project not found' });
          const config = loadProjectConfig(configPath);
          const body = await readJsonBody(req);

          switch (stage) {
            case 'audit':
              return sendJson(res, 200, engine.audit(config));
            case 'inspect':
              return sendJson(res, 200, await engine.inspect(config));
            case 'crawl':
              return sendJson(res, 200, await engine.crawl(config, { configPath }));
            case 'export':
              return sendJson(res, 200, engine.exportData(config));
            case 'rebrand':
              return sendJson(res, 200, engine.rebrand(config, { dryRun: Boolean(body.dryRun) }).report);
            case 'build':
              return sendJson(res, 200, engine.buildDestination(config));
            case 'compare':
              return sendJson(res, 200, engine.compare(config));
            case 'test':
              return sendJson(res, 200, engine.runQA(config));
          }
        }

        if (pathname === '/api/jobs' && method === 'GET') {
          const projectId = url.searchParams.get('projectId') ?? undefined;
          return sendJson(res, 200, { jobs: engine.getJobStore().list(projectId) });
        }

        const retryMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/retry$/);
        if (retryMatch && method === 'POST') {
          const job = engine.getJobStore().prepareRetry(retryMatch[1]);
          return sendJson(res, 200, { ok: true, job });
        }

        return sendJson(res, 404, { error: 'Not found' });
      } catch (err) {
        return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
      }
    }

    res.writeHead(404);
    res.end('Not found');
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = createStudioServer();
  server.listen(PORT, () => {
    console.log(`Migration & Rebranding Studio running at http://localhost:${PORT}`);
  });
}
