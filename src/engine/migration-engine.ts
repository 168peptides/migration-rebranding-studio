import fs from 'node:fs';
import path from 'node:path';
import type {
  ComparisonReport,
  CrawlReport,
  ExtractedPage,
  MigrationJob,
  ProjectConfig,
  QACheckResult,
  QAReport,
  RebrandingReport,
} from '../core/types.js';
import { validateProjectConfig } from '../core/config.js';
import { JobStore } from '../core/job-store.js';
import { createCrawlAdapter } from './adapters/crawl-adapters.js';
import { RebrandingEngine } from './rebranding-engine.js';

export class MigrationEngine {
  private readonly jobStore: JobStore;

  constructor(jobStore = new JobStore()) {
    this.jobStore = jobStore;
  }

  getJobStore(): JobStore {
    return this.jobStore;
  }

  audit(config: ProjectConfig): { valid: boolean; errors: string[]; warnings: string[] } {
    return validateProjectConfig(config);
  }

  async inspect(config: ProjectConfig): Promise<{
    projectId: string;
    sourceUrl: string;
    adapter: string;
    samplePages: Array<{ path: string; title: string; links: number; assets: number }>;
  }> {
    const inspectConfig: ProjectConfig = {
      ...config,
      crawl: { ...config.crawl, maxPages: Math.min(config.crawl.maxPages, 5), maxDepth: Math.min(config.crawl.maxDepth, 1) },
    };
    const adapter = createCrawlAdapter(inspectConfig.crawl.adapter);
    const report = await adapter.crawl({ config: inspectConfig });
    return {
      projectId: config.id,
      sourceUrl: config.source.url,
      adapter: config.crawl.adapter,
      samplePages: report.pages.map((p) => ({
        path: p.path,
        title: p.title,
        links: p.internalLinks.length,
        assets: p.assets.length,
      })),
    };
  }

  async crawl(
    config: ProjectConfig,
    options?: { resumeJobId?: string; configPath?: string },
  ): Promise<{ job: MigrationJob; report: CrawlReport }> {
    let job: MigrationJob;
    let alreadyCrawled: string[] = [];

    if (options?.resumeJobId) {
      const existing = this.jobStore.get(options.resumeJobId);
      if (!existing) throw new Error(`Cannot resume: job not found (${options.resumeJobId})`);
      job = this.jobStore.updateStatus(existing.id, 'running');
      alreadyCrawled = existing.checkpoint?.crawledUrls ?? [];
      this.jobStore.appendLog(job.id, 'info', 'crawl', `Resuming crawl with ${alreadyCrawled.length} already crawled URLs.`);
    } else {
      job = this.jobStore.create({
        projectId: config.id,
        stage: 'crawl',
        configPath: options?.configPath,
      });
      this.jobStore.updateStatus(job.id, 'running');
    }

    try {
      const adapter = createCrawlAdapter(config.crawl.adapter);
      const crawledUrls = [...alreadyCrawled];
      const report = await adapter.crawl({
        config,
        alreadyCrawledUrls: alreadyCrawled,
        onPageCrawled: (page) => {
          crawledUrls.push(page.url);
          this.jobStore.saveCheckpoint(job.id, {
            crawledUrls,
            pendingUrls: [],
            lastCompletedStage: 'crawl',
          });
        },
      });

      const archiveDir = config.destination.archiveDir ?? path.join(config.destination.outputDir, '.archive');
      fs.mkdirSync(archiveDir, { recursive: true });
      fs.writeFileSync(path.join(archiveDir, 'crawl-report.json'), JSON.stringify(report, null, 2), 'utf8');

      job = this.jobStore.updateStatus(job.id, 'completed', {
        summary: {
          pagesDiscovered: report.pagesDiscovered,
          pagesCrawled: report.pagesCrawled,
          pagesFailed: report.pagesFailed,
          assetsDiscovered: report.assetsDiscovered,
        },
      });
      this.jobStore.appendLog(job.id, 'info', 'crawl', `Crawl completed: ${report.pagesCrawled} pages extracted.`);
      return { job, report };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.jobStore.updateStatus(job.id, 'failed', { error: msg });
      this.jobStore.appendLog(job.id, 'error', 'crawl', `Crawl failed: ${msg}`);
      throw err;
    }
  }

  loadCrawlReport(config: ProjectConfig): CrawlReport {
    const archiveDir = config.destination.archiveDir ?? path.join(config.destination.outputDir, '.archive');
    const file = path.join(archiveDir, 'crawl-report.json');
    if (!fs.existsSync(file)) {
      throw new Error(`Crawl report not found at ${file}. Run crawl first.`);
    }
    return JSON.parse(fs.readFileSync(file, 'utf8')) as CrawlReport;
  }

  exportData(config: ProjectConfig, crawlReport?: CrawlReport): { exportDir: string; filesWritten: string[] } {
    const report = crawlReport ?? this.loadCrawlReport(config);
    const exportDir = config.destination.exportDir ?? path.join(config.destination.outputDir, 'exports');
    fs.mkdirSync(exportDir, { recursive: true });

    const filesWritten: string[] = [];
    const writeJson = (name: string, data: unknown) => {
      const filePath = path.join(exportDir, name);
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
      filesWritten.push(filePath);
    };

    writeJson('pages.json', report.pages);
    writeJson(
      'sitemap.json',
      report.pages.map((p) => ({ path: p.path, title: p.title, url: p.url })),
    );
    writeJson(
      'assets.json',
      report.pages.flatMap((p) => p.assets),
    );
    writeJson('summary.json', {
      projectId: config.id,
      exportedAt: new Date().toISOString(),
      pageCount: report.pages.length,
      assetCount: report.assetsDiscovered,
    });

    return { exportDir, filesWritten };
  }

  rebrand(
    config: ProjectConfig,
    options?: { dryRun?: boolean; crawlReport?: CrawlReport; approvedIds?: Set<string> },
  ): { pages: ExtractedPage[]; report: RebrandingReport } {
    const crawlReport = options?.crawlReport ?? this.loadCrawlReport(config);
    const archiveDir = config.destination.archiveDir ?? path.join(config.destination.outputDir, '.archive');
    const engine = new RebrandingEngine(config.rebranding);
    const result = engine.rebrandPages(config.id, crawlReport.pages, {
      dryRun: options?.dryRun ?? config.rebranding.dryRun,
      approvedIds: options?.approvedIds,
      rollbackDir: path.join(archiveDir, 'rollbacks'),
    });

    fs.mkdirSync(archiveDir, { recursive: true });
    fs.writeFileSync(path.join(archiveDir, 'rebrand-report.json'), JSON.stringify(result.report, null, 2), 'utf8');
    if (!result.report.dryRun) {
      fs.writeFileSync(path.join(archiveDir, 'rebranded-pages.json'), JSON.stringify(result.pages, null, 2), 'utf8');
    }

    return result;
  }

  buildDestination(config: ProjectConfig, pages?: ExtractedPage[]): { outputDir: string; filesWritten: string[] } {
    const archiveDir = config.destination.archiveDir ?? path.join(config.destination.outputDir, '.archive');
    const rebrandedFile = path.join(archiveDir, 'rebranded-pages.json');
    const targetPages =
      pages ??
      (fs.existsSync(rebrandedFile)
        ? (JSON.parse(fs.readFileSync(rebrandedFile, 'utf8')) as ExtractedPage[])
        : this.loadCrawlReport(config).pages);

    const outDir = path.join(config.destination.outputDir, 'site');
    fs.mkdirSync(outDir, { recursive: true });
    const filesWritten: string[] = [];

    for (const page of targetPages) {
      const cleanPath = page.path === '/' ? 'index.html' : page.path.replace(/^\/+/, '');
      const filePath = cleanPath.endsWith('.html')
        ? path.join(outDir, cleanPath)
        : path.join(outDir, cleanPath, 'index.html');
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, page.html, 'utf8');
      filesWritten.push(filePath);
    }

    // Write manifest
    const manifestPath = path.join(outDir, 'manifest.json');
    fs.writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          projectId: config.id,
          brand: config.rebranding.enabled ? config.rebranding.newBrand : config.name,
          domain: config.rebranding.enabled ? config.rebranding.newDomain : config.source.url,
          generatedAt: new Date().toISOString(),
          pages: targetPages.map((p) => ({ path: p.path, title: p.title })),
        },
        null,
        2,
      ),
      'utf8',
    );
    filesWritten.push(manifestPath);

    return { outputDir: outDir, filesWritten };
  }

  compare(config: ProjectConfig): ComparisonReport {
    const sourceReport = this.loadCrawlReport(config);
    const archiveDir = config.destination.archiveDir ?? path.join(config.destination.outputDir, '.archive');
    const rebrandedFile = path.join(archiveDir, 'rebranded-pages.json');
    const targetPages: ExtractedPage[] = fs.existsSync(rebrandedFile)
      ? (JSON.parse(fs.readFileSync(rebrandedFile, 'utf8')) as ExtractedPage[])
      : sourceReport.pages;

    const sourceByPath = new Map(sourceReport.pages.map((p) => [p.path, p]));
    const targetByPath = new Map(targetPages.map((p) => [p.path, p]));

    const missingPaths = [...sourceByPath.keys()].filter((p) => !targetByPath.has(p));
    const extraPaths = [...targetByPath.keys()].filter((p) => !sourceByPath.has(p));

    const oldBrandLower = config.rebranding.oldBrand.toLowerCase();
    const newBrandLower = config.rebranding.newBrand.toLowerCase();

    const pageComparisons = sourceReport.pages.map((src) => {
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
      sourceReport.pages.length === 0
        ? 100
        : Math.round(((sourceReport.pages.length - missingPaths.length) / sourceReport.pages.length) * 100);

    const report: ComparisonReport = {
      projectId: config.id,
      timestamp: new Date().toISOString(),
      sourcePageCount: sourceReport.pages.length,
      targetPageCount: targetPages.length,
      coveragePercent,
      missingPaths,
      extraPaths,
      pageComparisons,
    };

    fs.writeFileSync(path.join(archiveDir, 'comparison-report.json'), JSON.stringify(report, null, 2), 'utf8');
    return report;
  }

  runQA(config: ProjectConfig): QAReport {
    const comparison = this.compare(config);
    const archiveDir = config.destination.archiveDir ?? path.join(config.destination.outputDir, '.archive');
    const rebrandedFile = path.join(archiveDir, 'rebranded-pages.json');
    const targetPages: ExtractedPage[] = fs.existsSync(rebrandedFile)
      ? (JSON.parse(fs.readFileSync(rebrandedFile, 'utf8')) as ExtractedPage[])
      : this.loadCrawlReport(config).pages;

    const checks: QACheckResult[] = [];

    // 1. Page coverage check
    const minCoverage = config.qa?.minPageCoveragePercent ?? 90;
    checks.push({
      name: 'Page Coverage',
      passed: comparison.coveragePercent >= minCoverage,
      severity: 'error',
      details: `Coverage is ${comparison.coveragePercent}% (minimum required: ${minCoverage}%).`,
    });

    // 2. Zero old brand references check
    if (config.rebranding.enabled && config.qa?.requireZeroOldBrandRefs !== false) {
      const rebrandEngine = new RebrandingEngine(config.rebranding);
      const remaining = rebrandEngine.scanPagesForOldBrand(targetPages);
      checks.push({
        name: 'Zero Old Brand References',
        passed: remaining.length === 0,
        severity: 'error',
        details:
          remaining.length === 0
            ? `No remaining references to "${config.rebranding.oldBrand}" or "${config.rebranding.oldDomain}".`
            : `Found ${remaining.length} remaining old-brand references.`,
      });
    }

    // 3. Required pages check
    for (const reqPath of config.qa?.requiredPages ?? []) {
      const exists = targetPages.some((p) => p.path === reqPath);
      checks.push({
        name: `Required Page: ${reqPath}`,
        passed: exists,
        severity: 'error',
        details: exists ? `Page ${reqPath} is present.` : `Missing required page ${reqPath}.`,
      });
    }

    // 4. Built destination exists check
    const builtManifest = path.join(config.destination.outputDir, 'site', 'manifest.json');
    checks.push({
      name: 'Destination Build Output',
      passed: fs.existsSync(builtManifest),
      severity: 'error',
      details: fs.existsSync(builtManifest)
        ? `Built manifest found at ${builtManifest}.`
        : 'Destination site has not been built yet.',
    });

    const passedChecks = checks.filter((c) => c.passed).length;
    const failedChecks = checks.length - passedChecks;

    const report: QAReport = {
      projectId: config.id,
      timestamp: new Date().toISOString(),
      passed: failedChecks === 0,
      totalChecks: checks.length,
      passedChecks,
      failedChecks,
      checks,
    };

    fs.writeFileSync(path.join(archiveDir, 'qa-report.json'), JSON.stringify(report, null, 2), 'utf8');
    return report;
  }
}
