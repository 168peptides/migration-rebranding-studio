import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createSyntheticDemoProject } from '../src/engine/synthetic-fixtures.js';
import { createBrowserRunnerServer } from '../src/runner/browser-runner.js';
import { handleStudioRequest, type StudioRuntimeConfig } from '../src/studio/handler.js';
import { MemoryStudioStore, type StudioStore } from '../src/studio/store.js';
import { renderStudioHtml } from '../src/ui/studio-app.js';

function makeCfg(overrides?: Partial<StudioRuntimeConfig>): StudioRuntimeConfig {
  return {
    environment: 'test',
    studioName: 'Migration & Rebranding Studio',
    runtime: 'cloudflare-workers',
    adminUser: 'secadmin',
    adminPassword: 'StrongPassword!2026',
    sessionSecret: 'a-very-strong-random-session-secret-32-chars',
    runnerSharedSecret: 'runner-shared-secret-min-16-chars-xyz',
    store: new MemoryStudioStore(),
    renderHtml: renderStudioHtml,
    ...overrides,
  };
}

async function call(
  cfg: StudioRuntimeConfig,
  path: string,
  opts?: { method?: string; body?: unknown; cookie?: string; auth?: string; https?: boolean },
) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (opts?.cookie) headers.set('Cookie', opts.cookie);
  if (opts?.auth) headers.set('Authorization', opts.auth);
  const origin = opts?.https ? 'https://studio.example.workers.dev' : 'http://localhost:4100';
  return handleStudioRequest(
    new Request(`${origin}${path}`, {
      method: opts?.method ?? 'GET',
      headers,
      body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
    }),
    cfg,
  );
}

describe('Acceptance Gate A — Authentication & Session Security', () => {
  it('fails closed (503) when credentials or session secret are missing or weak', async () => {
    const noPass = makeCfg({ adminPassword: '' });
    expect((await call(noPass, '/api/auth/login', { method: 'POST', body: { username: 'secadmin', password: '' } })).status).toBe(503);
    expect((await call(noPass, '/api/dashboard')).status).toBe(503);

    const weakSecret = makeCfg({ sessionSecret: 'short' });
    expect((await call(weakSecret, '/api/auth/login', { method: 'POST', body: { username: 'secadmin', password: 'StrongPassword!2026' } })).status).toBe(503);
    expect((await call(weakSecret, '/api/projects')).status).toBe(503);
  });

  it('rejects empty passwords, enforces Secure/HttpOnly/SameSite cookies, and invalidates sessions server-side on logout', async () => {
    const cfg = makeCfg();

    // Empty password rejected
    expect((await call(cfg, '/api/auth/login', { method: 'POST', body: { username: 'secadmin', password: '' } })).status).toBe(401);
    expect((await call(cfg, '/api/auth/login', { method: 'POST', body: { username: 'secadmin', password: '   ' } })).status).toBe(401);

    // Valid HTTPS login sets Secure + HttpOnly + SameSite=Strict
    const loginRes = await call(cfg, '/api/auth/login', {
      method: 'POST',
      https: true,
      body: { username: 'secadmin', password: 'StrongPassword!2026' },
    });
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');
    expect(setCookie).toContain('Secure');

    const cookie = setCookie.split(';')[0];

    // Authenticated request succeeds
    expect((await call(cfg, '/api/dashboard', { cookie })).status).toBe(200);

    // Logout revokes jti server-side
    const logoutRes = await call(cfg, '/api/auth/logout', { method: 'POST', cookie, https: true });
    expect(logoutRes.status).toBe(200);

    // Replaying the exact same cookie after logout MUST be rejected with 401
    expect((await call(cfg, '/api/dashboard', { cookie })).status).toBe(401);

    // Tampered cookie MUST be rejected with 401
    expect((await call(cfg, '/api/dashboard', { cookie: `${cookie}tampered` })).status).toBe(401);
  });

  it('enforces authorization (401) across every protected API endpoint', async () => {
    const cfg = makeCfg();
    const endpoints: Array<[string, string]> = [
      ['GET', '/api/dashboard'],
      ['GET', '/api/projects'],
      ['POST', '/api/projects'],
      ['GET', '/api/projects/demo-apex-to-meridian'],
      ['PUT', '/api/projects/demo-apex-to-meridian'],
      ['DELETE', '/api/projects/demo-apex-to-meridian'],
      ['GET', '/api/profiles'],
      ['POST', '/api/profiles'],
      ['GET', '/api/projects/demo-apex-to-meridian/milestones'],
      ['POST', '/api/projects/demo-apex-to-meridian/run/crawl'],
      ['POST', '/api/projects/demo-apex-to-meridian/runner/dispatch'],
      ['GET', '/api/jobs'],
      ['GET', '/api/audit'],
      ['GET', '/api/deployment'],
    ];
    for (const [method, ep] of endpoints) {
      const res = await call(cfg, ep, { method });
      expect(res.status, `${method} ${ep} must return 401`).toBe(401);
    }
  });
});

describe('Acceptance Gate B — Persistence CRUD, Validation & DB Error Handling', () => {
  it('supports create, retrieve, edit, delete, malformed config rejection (400), and DB error handling (500)', async () => {
    const cfg = makeCfg();
    const login = await call(cfg, '/api/auth/login', {
      method: 'POST',
      body: { username: 'secadmin', password: 'StrongPassword!2026' },
    });
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];

    // Malformed config returns 400
    const badRes = await call(cfg, '/api/projects', { method: 'POST', cookie, body: { id: 'BAD ID!!' } });
    expect(badRes.status).toBe(400);

    // Create -> Retrieve -> Edit -> Delete
    const proj = createSyntheticDemoProject('alpha');
    proj.id = 'crud-test-project';
    expect((await call(cfg, '/api/projects', { method: 'POST', cookie, body: proj })).status).toBe(201);

    const getRes = await call(cfg, '/api/projects/crud-test-project', { cookie });
    expect(getRes.status).toBe(200);
    expect(((await getRes.json()) as { project: { name: string } }).project.name).toBe(proj.name);

    proj.name = 'Updated CRUD Project Name';
    expect((await call(cfg, '/api/projects/crud-test-project', { method: 'PUT', cookie, body: proj })).status).toBe(200);
    const getEdited = await call(cfg, '/api/projects/crud-test-project', { cookie });
    expect(((await getEdited.json()) as { project: { name: string } }).project.name).toBe('Updated CRUD Project Name');

    expect((await call(cfg, '/api/projects/crud-test-project', { method: 'DELETE', cookie })).status).toBe(200);
    expect((await call(cfg, '/api/projects/crud-test-project', { cookie })).status).toBe(404);

    // Simulated DB failure returns 500 cleanly without exposing secrets
    const failingStore: StudioStore = {
      ...new MemoryStudioStore(),
      isSessionRevoked: async () => false,
      listProjects: async () => {
        throw new Error('D1_ERROR: simulated database unavailable');
      },
    } as unknown as StudioStore;
    const failCfg = makeCfg({ store: failingStore });
    const errRes = await call(failCfg, '/api/projects', { cookie });
    expect(errRes.status).toBe(500);
    const errText = await errRes.text();
    expect(errText).not.toContain('StrongPassword');
    expect(errText).not.toContain('a-very-strong-random');
  });
});

describe('Acceptance Gate E — Cloudflare Control Plane <-> Dedicated Node.js Browser Runner', () => {
  it('authenticates Worker->Runner dispatch, persists results, rejects unauthorized callbacks, and handles runner unavailability', async () => {
    const sharedSecret = 'runner-shared-secret-min-16-chars-xyz';
    const runnerServer = createBrowserRunnerServer({ sharedSecret });
    await new Promise<void>((resolve) => runnerServer.listen(0, '127.0.0.1', resolve));
    const port = (runnerServer.address() as AddressInfo).port;
    const runnerUrl = `http://127.0.0.1:${port}`;

    try {
      // 1. Direct unauthorized call to Node.js runner MUST be rejected (401)
      const unauthRunner = await fetch(`${runnerUrl}/runner/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer wrong-token' },
        body: JSON.stringify({ jobId: 'j1', project: createSyntheticDemoProject('alpha') }),
      });
      expect(unauthRunner.status).toBe(401);

      // 2. Set up Control Plane + seed project
      const cfg = makeCfg({ runnerUrl, runnerSharedSecret: sharedSecret });
      const login = await call(cfg, '/api/auth/login', {
        method: 'POST',
        body: { username: 'secadmin', password: 'StrongPassword!2026' },
      });
      const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
      const proj = createSyntheticDemoProject('beta');
      await call(cfg, '/api/projects', { method: 'POST', cookie, body: proj });

      // 3. Authorized dispatch from Control Plane -> Node.js Runner succeeds & persists crawl_report
      const dispatchRes = await call(cfg, `/api/projects/${proj.id}/runner/dispatch`, {
        method: 'POST',
        cookie,
      });
      expect(dispatchRes.status).toBe(200);
      const dispatchBody = (await dispatchRes.json()) as { ok: boolean; job: { status: string }; report: { pagesCrawled: number } };
      expect(dispatchBody.ok).toBe(true);
      expect(dispatchBody.job.status).toBe('completed');
      expect(dispatchBody.report.pagesCrawled).toBe(4);

      // Verify artifact persisted in store
      const art = await call(cfg, `/api/projects/${proj.id}/artifacts/crawl_report`, { cookie });
      expect(((await art.json()) as { data: { pagesCrawled: number } }).data.pagesCrawled).toBe(4);

      // 4. Unauthorized callback to Worker MUST return 401
      const badCb = await call(cfg, '/api/runner/callback', {
        method: 'POST',
        auth: 'Bearer invalid-secret',
        body: { jobId: 'x', projectId: proj.id, status: 'completed' },
      });
      expect(badCb.status).toBe(401);

      // 5. Runner unavailability handled cleanly (returns 502, marks job failed)
      const downRes = await call(cfg, `/api/projects/${proj.id}/runner/dispatch`, {
        method: 'POST',
        cookie,
        body: { runnerUrl: 'http://127.0.0.1:1' },
      });
      expect(downRes.status).toBe(502);
      const downBody = (await downRes.json()) as { job: { status: string; error: string } };
      expect(downBody.job.status).toBe('failed');
      expect(downBody.job.error).toContain('Runner unavailable');
    } finally {
      runnerServer.close();
    }
  });
});
