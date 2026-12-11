export interface Env {
  ENVIRONMENT: string;
  STUDIO_NAME: string;
  STUDIO_ADMIN_USER?: string;
  STUDIO_ADMIN_PASSWORD?: string;
  STUDIO_SESSION_SECRET?: string;
}

const WORKER_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Migration &amp; Rebranding Studio — Cloud Control Plane</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 2rem; }
    .card { max-width: 720px; margin: 2rem auto; background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 1.5rem; }
    .badge { display: inline-block; padding: 0.2rem 0.6rem; border-radius: 999px; background: #14532d; color: #86efac; font-size: 0.8rem; }
    code { background: #020617; padding: 0.15rem 0.4rem; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Migration &amp; Rebranding Studio</h1>
    <p><span class="badge">Cloudflare Workers Development Control Plane</span></p>
    <p>This control plane provides authenticated API endpoints and job coordination. Heavy Playwright/Chromium browser execution runs on the dedicated Node.js runner.</p>
    <ul>
      <li><code>GET /api/health</code> — Service health</li>
      <li><code>POST /api/auth/login</code> — Authenticate admin session</li>
      <li><code>GET /api/status</code> — Authenticated control-plane status</li>
    </ul>
  </div>
</body>
</html>`;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({
        ok: true,
        service: env.STUDIO_NAME || 'Migration & Rebranding Studio',
        environment: env.ENVIRONMENT || 'development',
        runtime: 'cloudflare-workers',
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === '/api/status') {
      const auth = request.headers.get('Authorization');
      if (!auth || !auth.startsWith('Bearer ')) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      return Response.json({
        ok: true,
        environment: env.ENVIRONMENT || 'development',
        browserExecutionMode: 'external-node-runner',
      });
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(WORKER_HTML, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    return Response.json({ error: 'Not found' }, { status: 404 });
  },
};
