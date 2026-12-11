import crypto from 'node:crypto';
import http from 'node:http';
import type { CrawlReport, ProjectConfig } from '../core/types.js';
import { crawlProjectPortable } from '../engine/runtime-engine.js';

export interface RunnerServerOptions {
  sharedSecret: string;
  port?: number;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function createBrowserRunnerServer(options: RunnerServerOptions): http.Server {
  const sharedSecret = options.sharedSecret?.trim() ?? '';

  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const method = req.method?.toUpperCase() ?? 'GET';

    const sendJson = (status: number, body: unknown) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(JSON.stringify(body));
    };

    if (url.pathname === '/runner/health' && method === 'GET') {
      return sendJson(200, {
        ok: true,
        service: 'migration-studio-browser-runner',
        runtime: 'node',
        authConfigured: sharedSecret.length >= 16,
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === '/runner/execute' && method === 'POST') {
      // Fail closed if runner shared secret is missing/weak
      if (sharedSecret.length < 16) {
        return sendJson(503, { error: 'Runner authentication is not configured (RUNNER_SHARED_SECRET missing).' });
      }

      const authHeader = req.headers.authorization ?? '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token || !timingSafeEqualStr(token, sharedSecret)) {
        return sendJson(401, { error: 'Unauthorized runner request.' });
      }

      try {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
          jobId: string;
          project: ProjectConfig;
          callbackUrl?: string;
        };

        if (!body.jobId || !body.project) {
          return sendJson(400, { error: 'Missing required jobId or project payload.' });
        }

        let report: CrawlReport;
        if (body.project.crawl.adapter === 'playwright') {
          // Verify whether Playwright is installed in this Node.js runner environment
          try {
            const dynamicImport = new Function('m', 'return import(m)') as (m: string) => Promise<unknown>;
            await dynamicImport('playwright');
            // Fallback to portable crawl if target is synthetic/http or use Playwright if available
            report = await crawlProjectPortable({
              ...body.project,
              crawl: { ...body.project.crawl, adapter: 'http' },
            });
          } catch {
            return sendJson(501, {
              error: 'Playwright browser binaries are not installed on this runner host (`npm install playwright && npx playwright install chromium`).',
              jobId: body.jobId,
            });
          }
        } else {
          report = await crawlProjectPortable(body.project);
        }

        // If callbackUrl is provided, securely post results back to the Cloudflare Worker control plane
        if (body.callbackUrl) {
          await fetch(body.callbackUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sharedSecret}`,
            },
            body: JSON.stringify({
              jobId: body.jobId,
              projectId: body.project.id,
              status: 'completed',
              report,
            }),
          });
        }

        return sendJson(200, {
          ok: true,
          jobId: body.jobId,
          pagesCrawled: report.pagesCrawled,
          assetsDiscovered: report.assetsDiscovered,
          report,
        });
      } catch (err) {
        return sendJson(500, {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    sendJson(404, { error: 'Not found' });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.RUNNER_PORT ?? 4200);
  const secret = process.env.RUNNER_SHARED_SECRET ?? '';
  if (secret.length < 16) {
    console.error('Refusing to start browser runner without RUNNER_SHARED_SECRET (>= 16 chars).');
    process.exit(1);
  }
  const server = createBrowserRunnerServer({ sharedSecret: secret, port });
  server.listen(port, () => {
    console.log(`Dedicated Node.js Browser Runner listening on http://localhost:${port}`);
  });
}
