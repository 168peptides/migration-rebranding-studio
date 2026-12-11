import type {
  ComparisonReport,
  CrawlReport,
  DestinationBuildArtifact,
  ExtractedPage,
  ProjectConfig,
  QACheckResult,
  QAReport,
  RebrandingReport,
} from '../core/types.js';
import { extractPageFromHtml } from './adapters/html-extractor.js';
import { RebrandingEngine } from './rebranding-engine.js';
import { SYNTHETIC_SITES } from './synthetic-fixtures.js';

export function validateProjectConfiguration(config: Partial<ProjectConfig> | null | undefined): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Configuration must be a valid object.'], warnings };
  }
  if (!config.id || !/^[a-z0-9-]+$/.test(config.id)) {
    errors.push('`id` must be lowercase alphanumeric with hyphens (e.g. "acme-migration").');
  }
  if (!config.name?.trim()) errors.push('`name` is required.');
  if (!config.source?.url?.trim()) errors.push('`source.url` is required.');
  if (!config.crawl?.adapter) errors.push('`crawl.adapter` is required.');
  if (!config.crawl?.maxPages || config.crawl.maxPages < 1) errors.push('`crawl.maxPages` must be >= 1.');
  if (config.crawl?.maxDepth === undefined || config.crawl.maxDepth < 0) errors.push('`crawl.maxDepth` must be >= 0.');
  if (!config.destination?.outputDir?.trim()) errors.push('`destination.outputDir` is required.');

  if (config.rebranding?.enabled) {
    if (!config.rebranding.oldBrand?.trim()) errors.push('`rebranding.oldBrand` is required.');
    if (!config.rebranding.newBrand?.trim()) errors.push('`rebranding.newBrand` is required.');
    if (!config.rebranding.oldDomain?.trim()) errors.push('`rebranding.oldDomain` is required.');
    if (!config.rebranding.newDomain?.trim()) errors.push('`rebranding.newDomain` is required.');
  } else {
    warnings.push('Rebranding is disabled.');
  }

  if (config.crawl?.adapter === 'playwright') {
    warnings.push('Playwright adapter executes on the dedicated external Node.js browser runner.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

function matchesPatterns(urlPath: string, include?: string[], exclude?: string[]): boolean {
  if (exclude?.some((p) => p && new RegExp(p).test(urlPath))) return false;
  if (include && include.length > 0 && include.some(Boolean)) {
    return include.filter(Boolean).some((p) => new RegExp(p).test(urlPath));
  }
  return true;
}

export async function crawlProjectPortable(
  config: ProjectConfig,
  options?: {
    maxPagesOverride?: number;
    alreadyCrawledUrls?: string[];
    onProgress?: (crawledCount: number, discoveredCount: number, lastUrl: string) => Promise<void> | void;
  },
): Promise<CrawlReport> {
  const startedAt = new Date().toISOString();
  const maxPages = options?.maxPagesOverride ?? config.crawl.maxPages ?? 25;
  const maxDepth = config.crawl.maxDepth ?? 3;
  const already = new Set(options?.alreadyCrawledUrls ?? []);

  // Synthetic adapter (built-in demo sites, runs everywhere without external network)
  if (config.crawl.adapter === 'synthetic' || config.source.type === 'synthetic') {
    const siteId = config.source.syntheticSiteId ?? 'apex-roasters';
    const fixture = SYNTHETIC_SITES[siteId];
    if (!fixture) {
      throw new Error(`Synthetic site fixture not found: ${siteId}`);
    }
    const pages: ExtractedPage[] = [];
    for (const p of fixture.pages) {
      if (pages.length >= maxPages) break;
      const fullUrl = `${fixture.baseUrl}${p.path}`;
      if (already.has(fullUrl)) continue;
      if (!matchesPatterns(p.path, config.crawl.includePatterns, config.crawl.excludePatterns)) continue;
      const depth = p.path === '/' ? 0 : p.path.split('/').filter(Boolean).length;
      const extracted = extractPageFromHtml({
        url: fullUrl,
        baseUrl: `${fixture.baseUrl}/`,
        html: p.html,
        statusCode: 200,
        depth,
        rules: config.extraction?.rules,
        fieldMappings: config.extraction?.fieldMappings,
      });
      pages.push(extracted);
      await options?.onProgress?.(pages.length, fixture.pages.length, fullUrl);
    }

    return {
      projectId: config.id,
      sourceUrl: config.source.url,
      adapter: 'synthetic',
      startedAt,
      completedAt: new Date().toISOString(),
      pagesDiscovered: fixture.pages.length,
      pagesCrawled: pages.length,
      pagesFailed: 0,
      duplicatesSkipped: 0,
      assetsDiscovered: pages.reduce((sum, p) => sum + p.assets.length, 0),
      errors: [],
      pages,
    };
  }

  if (config.crawl.adapter === 'playwright') {
    throw new Error(
      'Playwright/Chromium browser jobs require the dedicated Node.js Browser Runner (`npm run studio:dev` or CLI). Configure `destination.deployment.browserRunnerUrl` or execute via the local runner.',
    );
  }

  // Live HTTP + Sitemap crawler (works identically in Cloudflare Workers & Node.js)
  const baseUrl = new URL(config.source.url).toString();
  const visited = new Set<string>(already);
  const seenHashes = new Set<string>();
  const queue: Array<{ url: string; depth: number }> = [];
  const pages: ExtractedPage[] = [];
  const errors: Array<{ url: string; message: string }> = [];
  let duplicatesSkipped = 0;

  if (!visited.has(baseUrl)) {
    queue.push({ url: baseUrl, depth: 0 });
  }

  if (config.crawl.followSitemap) {
    try {
      const sitemapUrl = new URL('/sitemap.xml', baseUrl).toString();
      const sRes = await fetch(sitemapUrl, { signal: AbortSignal.timeout(config.crawl.timeoutMs ?? 8000) });
      if (sRes.ok) {
        const xml = await sRes.text();
        const locs = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/gi)).map((m) => m[1].trim());
        for (const loc of locs.slice(0, maxPages * 2)) {
          if (!visited.has(loc) && !queue.some((q) => q.url === loc)) {
            queue.push({ url: loc, depth: 1 });
          }
        }
      }
    } catch {
      // sitemap is optional
    }
  }

  while (queue.length > 0 && pages.length < maxPages) {
    const item = queue.shift()!;
    if (visited.has(item.url) || item.depth > maxDepth) continue;
    const parsed = new URL(item.url);
    if (!matchesPatterns(parsed.pathname, config.crawl.includePatterns, config.crawl.excludePatterns)) continue;

    visited.add(item.url);
    try {
      const res = await fetch(item.url, {
        headers: { 'User-Agent': config.crawl.userAgent ?? 'MigrationRebrandingStudio/1.0' },
        signal: AbortSignal.timeout(config.crawl.timeoutMs ?? 12000),
      });
      const ct = res.headers.get('content-type') ?? '';
      if (!ct.includes('text/html') && !ct.includes('application/xhtml')) continue;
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

      if (item.depth < maxDepth) {
        for (const link of page.internalLinks) {
          if (!visited.has(link) && !queue.some((q) => q.url === link)) {
            queue.push({ url: link, depth: item.depth + 1 });
          }
        }
      }
      await options?.onProgress?.(pages.length, visited.size + queue.length, item.url);
    } catch (err) {
      errors.push({ url: item.url, message: err instanceof Error ? err.message : String(err) });
    }
  }

  return {
    projectId: config.id,
    sourceUrl: baseUrl,
    adapter: config.crawl.adapter,
    startedAt,
    completedAt: new Date().toISOString(),
    pagesDiscovered: visited.size + queue.length,
    pagesCrawled: pages.length,
    pagesFailed: errors.length,
    duplicatesSkipped,
    assetsDiscovered: pages.reduce((sum, p) => sum + p.assets.length, 0),
    errors,
    pages,
  };
}

export function runRebrandingPortable(
  config: ProjectConfig,
  sourcePages: ExtractedPage[],
  options?: { dryRun?: boolean; approvedIds?: string[] },
): { pages: ExtractedPage[]; report: RebrandingReport } {
  const engine = new RebrandingEngine(config.rebranding);
  return engine.rebrandPages(config.id, sourcePages, {
    dryRun: options?.dryRun ?? config.rebranding.dryRun ?? false,
    approvedIds: options?.approvedIds ? new Set(options.approvedIds) : undefined,
  });
}

export function buildDestinationBundlePortable(
  config: ProjectConfig,
  targetPages: ExtractedPage[],
): DestinationBuildArtifact {
  const files = targetPages.map((page) => {
    const cleanPath = page.path === '/' ? 'index.html' : `${page.path.replace(/^\/+/, '')}/index.html`;
    return {
      path: cleanPath,
      title: page.title,
      sizeBytes: new TextEncoder().encode(page.html).length,
      htmlPreview: page.html.slice(0, 600),
    };
  });

  const manifest = {
    projectId: config.id,
    brand: config.rebranding.enabled ? config.rebranding.newBrand : config.name,
    domain: config.rebranding.enabled ? config.rebranding.newDomain : config.source.url,
    cms: config.destination.cms ?? { enabled: false, type: 'none' },
    database: config.destination.database ?? { provider: 'none' },
    github: config.destination.github ?? null,
    deployment: config.destination.deployment ?? null,
    generatedAt: new Date().toISOString(),
    pageCount: targetPages.length,
    pages: targetPages.map((p) => ({
      path: p.path,
      title: p.title,
      assets: p.assets.length,
      extractedFields: p.extractedFields,
    })),
  };

  return {
    projectId: config.id,
    generatedAt: new Date().toISOString(),
    brand: manifest.brand,
    domain: manifest.domain,
    pageCount: targetPages.length,
    files,
    manifest,
  };
}

export function comparePortable(
  config: ProjectConfig,
  sourcePages: ExtractedPage[],
  targetPages: ExtractedPage[],
): ComparisonReport {
  const sourceByPath = new Map(sourcePages.map((p) => [p.path, p]));
  const targetByPath = new Map(targetPages.map((p) => [p.path, p]));
  const missingPaths = [...sourceByPath.keys()].filter((p) => !targetByPath.has(p));
  const extraPaths = [...targetByPath.keys()].filter((p) => !sourceByPath.has(p));

  const oldBrandLower = config.rebranding.oldBrand.toLowerCase();
  const newBrandLower = config.rebranding.newBrand.toLowerCase();

  const pageComparisons = sourcePages.map((src) => {
    const tgt = targetByPath.get(src.path);
    const tgtText = `${tgt?.title ?? ''} ${tgt?.textContent ?? ''}`.toLowerCase();
    return {
      path: src.path,
      sourceTitle: src.title,
      targetTitle: tgt?.title ?? '',
      titleChanged: src.title !== (tgt?.title ?? ''),
      oldBrandPresentInTarget: Boolean(oldBrandLower && tgtText.includes(oldBrandLower)),
      newBrandPresentInTarget: Boolean(newBrandLower && tgtText.includes(newBrandLower)),
      sourceWordCount: src.textContent.split(/\s+/).filter(Boolean).length,
      targetWordCount: (tgt?.textContent ?? '').split(/\s+/).filter(Boolean).length,
    };
  });

  const coveragePercent =
    sourcePages.length === 0
      ? 100
      : Math.round(((sourcePages.length - missingPaths.length) / sourcePages.length) * 100);

  return {
    projectId: config.id,
    timestamp: new Date().toISOString(),
    sourcePageCount: sourcePages.length,
    targetPageCount: targetPages.length,
    coveragePercent,
    missingPaths,
    extraPaths,
    pageComparisons,
  };
}

export function runQAPortable(
  config: ProjectConfig,
  sourcePages: ExtractedPage[],
  targetPages: ExtractedPage[],
  destinationBuild: DestinationBuildArtifact | null,
): { comparison: ComparisonReport; qa: QAReport } {
  const comparison = comparePortable(config, sourcePages, targetPages);
  const checks: QACheckResult[] = [];

  const minCov = config.qa?.minPageCoveragePercent ?? 90;
  checks.push({
    name: 'Page Coverage',
    passed: comparison.coveragePercent >= minCov,
    severity: 'error',
    details: `Coverage is ${comparison.coveragePercent}% (${targetPages.length}/${sourcePages.length} pages; minimum ${minCov}%).`,
  });

  if (config.rebranding.enabled && config.qa?.requireZeroOldBrandRefs !== false) {
    const rebrandEngine = new RebrandingEngine(config.rebranding);
    const remaining = rebrandEngine.scanPagesForOldBrand(targetPages);
    checks.push({
      name: 'Zero Old Brand References',
      passed: remaining.length === 0,
      severity: 'error',
      details:
        remaining.length === 0
          ? `0 references to "${config.rebranding.oldBrand}" or "${config.rebranding.oldDomain}" remain.`
          : `Found ${remaining.length} remaining old-brand references.`,
    });
  }

  for (const reqPath of config.qa?.requiredPages ?? []) {
    const ok = targetPages.some((p) => p.path === reqPath);
    checks.push({
      name: `Required Page: ${reqPath}`,
      passed: ok,
      severity: 'error',
      details: ok ? `Page ${reqPath} present in target build.` : `Missing required page ${reqPath}.`,
    });
  }

  checks.push({
    name: 'Destination Build Artifact',
    passed: Boolean(destinationBuild && destinationBuild.pageCount > 0),
    severity: 'error',
    details: destinationBuild
      ? `Generated ${destinationBuild.pageCount} destination pages for ${destinationBuild.brand}.`
      : 'Destination build has not been executed yet.',
  });

  const passedChecks = checks.filter((c) => c.passed).length;
  const failedChecks = checks.length - passedChecks;

  return {
    comparison,
    qa: {
      projectId: config.id,
      timestamp: new Date().toISOString(),
      passed: failedChecks === 0,
      totalChecks: checks.length,
      passedChecks,
      failedChecks,
      checks,
    },
  };
}
