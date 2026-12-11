import fs from 'node:fs';
import path from 'node:path';
import type { CrawlReport, ExtractedPage, ProjectConfig } from '../../core/types.js';
import { resolveSecret } from '../../core/secrets.js';
import { extractPageFromHtml } from './html-extractor.js';
import { SYNTHETIC_SITES } from '../synthetic-fixtures.js';

export interface CrawlContext {
  config: ProjectConfig;
  alreadyCrawledUrls?: string[];
  onPageCrawled?: (page: ExtractedPage, pendingCount: number) => void;
}

export interface CrawlAdapter {
  name: ProjectConfig['crawl']['adapter'];
  crawl(ctx: CrawlContext): Promise<CrawlReport>;
}

function matchesPatterns(urlPath: string, include?: string[], exclude?: string[]): boolean {
  if (exclude?.some((p) => new RegExp(p).test(urlPath))) return false;
  if (include && include.length > 0) {
    return include.some((p) => new RegExp(p).test(urlPath));
  }
  return true;
}

export class HttpCrawlAdapter implements CrawlAdapter {
  name: 'http' = 'http';

  async crawl(ctx: CrawlContext): Promise<CrawlReport> {
    const { config, alreadyCrawledUrls = [], onPageCrawled } = ctx;
    const startedAt = new Date().toISOString();
    const baseUrl = new URL(config.source.url).toString();
    const visited = new Set<string>(alreadyCrawledUrls);
    const seenHashes = new Set<string>();
    const queue: Array<{ url: string; depth: number }> = [];
    const pages: ExtractedPage[] = [];
    const errors: Array<{ url: string; message: string }> = [];
    let duplicatesSkipped = 0;

    if (!visited.has(baseUrl)) {
      queue.push({ url: baseUrl, depth: 0 });
    }

    // Optional sitemap discovery
    if (config.crawl.followSitemap) {
      try {
        const sitemapUrl = new URL('/sitemap.xml', baseUrl).toString();
        const res = await fetch(sitemapUrl, {
          signal: AbortSignal.timeout(config.crawl.timeoutMs ?? 10000),
        });
        if (res.ok) {
          const xml = await res.text();
          const locs = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/gi)).map((m) => m[1].trim());
          for (const loc of locs) {
            if (!visited.has(loc) && !queue.some((q) => q.url === loc)) {
              queue.push({ url: loc, depth: 1 });
            }
          }
        }
      } catch {
        // sitemap is optional
      }
    }

    const headers: Record<string, string> = {
      'User-Agent': config.crawl.userAgent ?? 'MigrationRebrandingStudio/1.0',
    };
    if (config.source.auth?.mode === 'bearer' && config.source.auth.credentialRef) {
      const secret = resolveSecret(config.source.auth.credentialRef);
      if (secret.value) headers['Authorization'] = `Bearer ${secret.value}`;
    }

    while (queue.length > 0 && pages.length < config.crawl.maxPages) {
      const item = queue.shift()!;
      if (visited.has(item.url)) continue;
      if (item.depth > config.crawl.maxDepth) continue;

      const parsed = new URL(item.url);
      if (!matchesPatterns(parsed.pathname, config.crawl.includePatterns, config.crawl.excludePatterns)) {
        continue;
      }

      visited.add(item.url);
      try {
        const res = await fetch(item.url, {
          headers,
          signal: AbortSignal.timeout(config.crawl.timeoutMs ?? 15000),
        });
        const contentType = res.headers.get('content-type') ?? '';
        if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
          continue;
        }
        const html = await res.text();
        const page = extractPageFromHtml({
          url: item.url,
          baseUrl,
          html,
          statusCode: res.status,
          depth: item.depth,
          rules: config.extraction?.rules,
          fieldMappings: config.extraction?.fieldMappings,
        });

        if (seenHashes.has(page.contentHash)) {
          duplicatesSkipped += 1;
          continue;
        }
        seenHashes.add(page.contentHash);
        pages.push(page);

        if (item.depth < config.crawl.maxDepth) {
          for (const link of page.internalLinks) {
            if (!visited.has(link) && !queue.some((q) => q.url === link)) {
              queue.push({ url: link, depth: item.depth + 1 });
            }
          }
        }

        onPageCrawled?.(page, queue.length);
        if (config.crawl.rateLimitMs && config.crawl.rateLimitMs > 0) {
          await new Promise((r) => setTimeout(r, config.crawl.rateLimitMs));
        }
      } catch (err) {
        errors.push({ url: item.url, message: err instanceof Error ? err.message : String(err) });
      }
    }

    const totalAssets = pages.reduce((acc, p) => acc + p.assets.length, 0);
    return {
      projectId: config.id,
      sourceUrl: baseUrl,
      adapter: this.name,
      startedAt,
      completedAt: new Date().toISOString(),
      pagesDiscovered: visited.size + queue.length,
      pagesCrawled: pages.length,
      pagesFailed: errors.length,
      duplicatesSkipped,
      assetsDiscovered: totalAssets,
      errors,
      pages,
    };
  }
}

export class FilesystemCrawlAdapter implements CrawlAdapter {
  name: 'filesystem' = 'filesystem';

  async crawl(ctx: CrawlContext): Promise<CrawlReport> {
    const { config, alreadyCrawledUrls = [], onPageCrawled } = ctx;
    const startedAt = new Date().toISOString();
    const rootDir = config.source.localRoot;
    if (!rootDir || !fs.existsSync(rootDir)) {
      throw new Error(`FilesystemCrawlAdapter requires an existing source.localRoot directory. Got: ${rootDir}`);
    }

    const baseUrl = new URL(config.source.url).toString().replace(/\/$/, '');
    const visited = new Set<string>(alreadyCrawledUrls);
    const seenHashes = new Set<string>();
    const pages: ExtractedPage[] = [];
    const errors: Array<{ url: string; message: string }> = [];
    let duplicatesSkipped = 0;

    const htmlFiles: string[] = [];
    const walk = (dir: string, depth: number) => {
      if (depth > config.crawl.maxDepth + 2) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, depth + 1);
        } else if (entry.isFile() && entry.name.endsWith('.html')) {
          htmlFiles.push(full);
        }
      }
    };
    walk(rootDir, 0);

    for (const file of htmlFiles) {
      if (pages.length >= config.crawl.maxPages) break;
      const rel = path.relative(rootDir, file).split(path.sep).join('/');
      const urlPath = rel === 'index.html' ? '/' : `/${rel.replace(/\/index\.html$/, '/')}`;
      if (!matchesPatterns(urlPath, config.crawl.includePatterns, config.crawl.excludePatterns)) {
        continue;
      }
      const pageUrl = `${baseUrl}${urlPath}`;
      if (visited.has(pageUrl)) continue;
      visited.add(pageUrl);

      try {
        const html = fs.readFileSync(file, 'utf8');
        const depth = urlPath === '/' ? 0 : urlPath.split('/').filter(Boolean).length;
        const page = extractPageFromHtml({
          url: pageUrl,
          baseUrl: `${baseUrl}/`,
          html,
          statusCode: 200,
          depth,
          rules: config.extraction?.rules,
          fieldMappings: config.extraction?.fieldMappings,
        });

        if (seenHashes.has(page.contentHash)) {
          duplicatesSkipped += 1;
          continue;
        }
        seenHashes.add(page.contentHash);
        pages.push(page);
        onPageCrawled?.(page, Math.max(0, htmlFiles.length - pages.length));
      } catch (err) {
        errors.push({ url: pageUrl, message: err instanceof Error ? err.message : String(err) });
      }
    }

    const totalAssets = pages.reduce((acc, p) => acc + p.assets.length, 0);
    return {
      projectId: config.id,
      sourceUrl: config.source.url,
      adapter: this.name,
      startedAt,
      completedAt: new Date().toISOString(),
      pagesDiscovered: htmlFiles.length,
      pagesCrawled: pages.length,
      pagesFailed: errors.length,
      duplicatesSkipped,
      assetsDiscovered: totalAssets,
      errors,
      pages,
    };
  }
}

export class FirecrawlAdapter implements CrawlAdapter {
  name: 'firecrawl' = 'firecrawl';

  async crawl(ctx: CrawlContext): Promise<CrawlReport> {
    const { config } = ctx;
    const apiKey = resolveSecret(config.source.auth?.credentialRef ?? 'firecrawl.apiKey').value;
    if (!apiKey) {
      throw new Error(
        'FirecrawlAdapter requires FIRECRAWL_API_KEY env var or firecrawl.apiKey in .cursor/secrets/secrets.local.json.',
      );
    }

    const startedAt = new Date().toISOString();
    const res = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        url: config.source.url,
        formats: ['html', 'markdown'],
      }),
    });

    if (!res.ok) {
      throw new Error(`Firecrawl API error: HTTP ${res.status}`);
    }

    const json = (await res.json()) as { data?: { html?: string } };
    const html = json.data?.html ?? '';
    const page = extractPageFromHtml({
      url: config.source.url,
      baseUrl: config.source.url,
      html,
      statusCode: 200,
      depth: 0,
      rules: config.extraction?.rules,
      fieldMappings: config.extraction?.fieldMappings,
    });

    return {
      projectId: config.id,
      sourceUrl: config.source.url,
      adapter: this.name,
      startedAt,
      completedAt: new Date().toISOString(),
      pagesDiscovered: 1,
      pagesCrawled: 1,
      pagesFailed: 0,
      duplicatesSkipped: 0,
      assetsDiscovered: page.assets.length,
      errors: [],
      pages: [page],
    };
  }
}

export class PlaywrightAdapter implements CrawlAdapter {
  name: 'playwright' = 'playwright';

  async crawl(_ctx: CrawlContext): Promise<CrawlReport> {
    throw new Error(
      'PlaywrightAdapter must be executed on the dedicated Node.js browser runner with Playwright installed (`npm install playwright`).',
    );
  }
}

export class SyntheticCrawlAdapter implements CrawlAdapter {
  name: 'synthetic' = 'synthetic';

  async crawl(ctx: CrawlContext): Promise<CrawlReport> {
    const { config, alreadyCrawledUrls = [], onPageCrawled } = ctx;
    const startedAt = new Date().toISOString();
    const siteId = config.source.syntheticSiteId ?? 'apex-roasters';
    const fixture = SYNTHETIC_SITES[siteId];
    if (!fixture) throw new Error(`Unknown synthetic site fixture: ${siteId}`);
    const already = new Set(alreadyCrawledUrls);
    const pages: ExtractedPage[] = [];

    for (const p of fixture.pages) {
      if (pages.length >= config.crawl.maxPages) break;
      const fullUrl = `${fixture.baseUrl}${p.path}`;
      if (already.has(fullUrl)) continue;
      const depth = p.path === '/' ? 0 : p.path.split('/').filter(Boolean).length;
      const page = extractPageFromHtml({
        url: fullUrl,
        baseUrl: `${fixture.baseUrl}/`,
        html: p.html,
        statusCode: 200,
        depth,
        rules: config.extraction?.rules,
        fieldMappings: config.extraction?.fieldMappings,
      });
      pages.push(page);
      onPageCrawled?.(page, Math.max(0, fixture.pages.length - pages.length));
    }

    return {
      projectId: config.id,
      sourceUrl: config.source.url,
      adapter: this.name,
      startedAt,
      completedAt: new Date().toISOString(),
      pagesDiscovered: fixture.pages.length,
      pagesCrawled: pages.length,
      pagesFailed: 0,
      duplicatesSkipped: 0,
      assetsDiscovered: pages.reduce((s, p) => s + p.assets.length, 0),
      errors: [],
      pages,
    };
  }
}

export function createCrawlAdapter(adapter: ProjectConfig['crawl']['adapter']): CrawlAdapter {
  switch (adapter) {
    case 'http':
      return new HttpCrawlAdapter();
    case 'filesystem':
      return new FilesystemCrawlAdapter();
    case 'firecrawl':
      return new FirecrawlAdapter();
    case 'playwright':
      return new PlaywrightAdapter();
    case 'synthetic':
      return new SyntheticCrawlAdapter();
    default:
      throw new Error(`Unsupported crawl adapter: ${String(adapter)}`);
  }
}
