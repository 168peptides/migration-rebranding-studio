import crypto from 'node:crypto';
import http from 'node:http';
import { resolveSecret } from '../core/secrets.js';
import { FileStudioStore } from '../studio/file-store.js';
import { handleStudioRequest } from '../studio/handler.js';
import type { StudioStore } from '../studio/store.js';
import { renderStudioHtml } from '../ui/studio-app.js';

const PORT = Number(process.env.PORT ?? 4100);

export function createStudioServer(options?: {
  store?: StudioStore;
  adminUser?: string;
  adminPassword?: string;
  sessionSecret?: string;
}): http.Server {
  const store = options?.store ?? new FileStudioStore();
  const adminUser =
    options?.adminUser ??
    process.env.STUDIO_ADMIN_USER ??
    resolveSecret('migrationStudio.adminUsername').value ??
    'admin';
  const adminPassword =
    options?.adminPassword ??
    process.env.STUDIO_ADMIN_PASSWORD ??
    resolveSecret('migrationStudio.adminPassword').value ??
    'studio-dev-local';
  const sessionSecret =
    options?.sessionSecret ??
    process.env.STUDIO_SESSION_SECRET ??
    resolveSecret('migrationStudio.sessionSecret').value ??
    crypto.randomBytes(32).toString('hex');

  return http.createServer(async (req, res) => {
    try {
      const origin = `http://${req.headers.host ?? `localhost:${PORT}`}`;
      const url = new URL(req.url ?? '/', origin);
      const method = req.method ?? 'GET';

      const chunks: Buffer[] = [];
      if (method !== 'GET' && method !== 'HEAD') {
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
      }

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (Array.isArray(v)) headers.set(k, v.join(', '));
        else if (v !== undefined) headers.set(k, v);
      }

      const fetchReq = new Request(url.toString(), {
        method,
        headers,
        body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
      });

      const fetchRes = await handleStudioRequest(fetchReq, {
        environment: process.env.NODE_ENV ?? 'development',
        studioName: 'Migration & Rebranding Studio',
        runtime: 'node',
        adminUser,
        adminPassword,
        sessionSecret,
        store,
        renderHtml: renderStudioHtml,
      });

      const resHeaders: Record<string, string | string[]> = {};
      fetchRes.headers.forEach((val, key) => {
        resHeaders[key] = val;
      });
      res.writeHead(fetchRes.status, resHeaders);
      const buf = Buffer.from(await fetchRes.arrayBuffer());
      res.end(buf);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = createStudioServer();
  server.listen(PORT, () => {
    console.log(`Migration & Rebranding Studio running at http://localhost:${PORT}`);
  });
}
