import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadProjectConfig, saveProjectConfig } from '../src/core/config.js';
import { JobStore } from '../src/core/job-store.js';
import type { ProjectConfig } from '../src/core/types.js';
import { MigrationEngine } from '../src/engine/migration-engine.js';
import { RebrandingEngine } from '../src/engine/rebranding-engine.js';

function createSyntheticSite(
  rootDir: string,
  spec: {
    brand: string;
    domain: string;
    email: string;
    productTitle: string;
    thirdPartyNote: string;
    ambiguousWord?: string;
  },
) {
  fs.mkdirSync(path.join(rootDir, 'products'), { recursive: true });

  fs.writeFileSync(
    path.join(rootDir, 'index.html'),
    `<!DOCTYPE html>
<html lang="en">
<head>
  <title>${spec.brand} — Home</title>
  <meta name="description" content="Welcome to ${spec.brand} at https://${spec.domain}/" />
  <link rel="canonical" href="https://${spec.domain}/" />
  <meta property="og:title" content="${spec.brand}" />
</head>
<body>
  <header>
    <img src="/assets/old-logo.png" alt="${spec.brand} Logo" />
    <nav>
      <a href="/">Home</a>
      <a href="/products/flagship.html">Products</a>
      <a href="/about.html">About ${spec.brand}</a>
    </nav>
  </header>
  <main>
    <h1>Welcome to ${spec.brand}</h1>
    <p>Contact us at ${spec.email} or visit https://${spec.domain}/products/flagship.html.</p>
    <p>Third-party partner: ${spec.thirdPartyNote}.</p>
    ${spec.ambiguousWord ? `<p>Note about ${spec.ambiguousWord} quality standards.</p>` : ''}
  </main>
  <footer>&copy; 2026 ${spec.brand}</footer>
</body>
</html>`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(rootDir, 'products', 'flagship.html'),
    `<!DOCTYPE html>
<html lang="en">
<head>
  <title>${spec.productTitle} | ${spec.brand}</title>
  <meta name="description" content="${spec.productTitle} by ${spec.brand}" />
</head>
<body>
  <h1>${spec.productTitle}</h1>
  <p class="price">$49.00</p>
  <img src="/assets/product-1.jpg" alt="${spec.productTitle}" />
  <p>Crafted exclusively by ${spec.brand}. Visit https://${spec.domain}/</p>
</body>
</html>`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(rootDir, 'about.html'),
    `<!DOCTYPE html>
<html lang="en">
<head><title>About ${spec.brand}</title></head>
<body>
  <h1>About ${spec.brand}</h1>
  <p>${spec.brand} is dedicated to excellence. Reach ${spec.email}.</p>
</body>
</html>`,
    'utf8',
  );
}

describe('Migration & Rebranding Studio — Independent Engine Reusability Proof', () => {
  it('migrates and rebrands Synthetic Project 1 (Apex Roasters -> Meridian Coffee) with dry-run, rollback, and QA', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-alpha-'));
    const siteDir = path.join(tmp, 'source-site');
    createSyntheticSite(siteDir, {
      brand: 'Apex Roasters',
      domain: 'apexroasters.example',
      email: 'hello@apexroasters.example',
      productTitle: 'Ethiopian Single Origin',
      thirdPartyNote: 'FairTrade International',
      ambiguousWord: 'Apex',
    });

    const configPath = path.join(tmp, 'project.yaml');
    const config: ProjectConfig = {
      id: 'alpha-roasters',
      name: 'Alpha Roasters Migration',
      source: { url: 'https://apexroasters.example/', type: 'static-directory', localRoot: siteDir },
      crawl: { adapter: 'filesystem', maxPages: 20, maxDepth: 3, downloadAssets: true },
      extraction: {
        rules: [{ name: 'price', selector: '.price' }],
        fieldMappings: [{ sourceField: 'price', targetField: 'priceNumber', transform: 'number' }],
      },
      rebranding: {
        enabled: true,
        oldBrand: 'Apex Roasters',
        newBrand: 'Meridian Coffee',
        oldDomain: 'apexroasters.example',
        newDomain: 'meridiancoffee.example',
        emailReplacements: [{ from: 'hello@apexroasters.example', to: 'hello@meridiancoffee.example' }],
        theme: { primaryColor: '#1e3a8a', fontFamily: 'Inter, sans-serif' },
        logo: { strategy: 'cms-slot', placeholderText: 'Meridian Coffee', removeOldLogoPatterns: ['logo'] },
        protectedTerms: ['FairTrade International'],
        ambiguousTerms: ['Apex'],
      },
      destination: { outputDir: './output', exportDir: './exports', archiveDir: './archive' },
      qa: { requireZeroOldBrandRefs: true, minPageCoveragePercent: 100, requiredPages: ['/', '/about.html'] },
    };

    saveProjectConfig(configPath, config);
    const loaded = loadProjectConfig(configPath);
    const engine = new MigrationEngine(new JobStore(path.join(tmp, 'jobs')));

    // 1. Audit
    expect(engine.audit(loaded).valid).toBe(true);

    // 2. Inspect
    const inspectRes = await engine.inspect(loaded);
    expect(inspectRes.samplePages.length).toBe(3);

    // 3. Crawl
    const { job, report: crawlReport } = await engine.crawl(loaded, { configPath });
    expect(job.status).toBe('completed');
    expect(crawlReport.pagesCrawled).toBe(3);
    const productPage = crawlReport.pages.find((p) => p.path.includes('flagship'));
    expect(productPage?.extractedFields.priceNumber).toBe(49);

    // 4. Export
    const exported = engine.exportData(loaded, crawlReport);
    expect(exported.filesWritten.length).toBe(4);

    // 5. Dry-run rebranding preview
    const dryRun = engine.rebrand(loaded, { dryRun: true, crawlReport });
    expect(dryRun.report.dryRun).toBe(true);
    expect(dryRun.report.totalReplacements).toBeGreaterThan(0);
    expect(dryRun.report.ambiguousCount).toBeGreaterThan(0);

    // 6. Full rebranding + rollback verification
    const rebranded = engine.rebrand(loaded, { dryRun: false, crawlReport });
    expect(rebranded.report.passedValidation).toBe(true);
    expect(rebranded.report.remainingOldBrandMatches.length).toBe(0);
    expect(rebranded.report.removedLogoAssets.length).toBeGreaterThan(0);
    expect(rebranded.report.rollbackSnapshotPath).toBeTruthy();

    // Verify protected third-party term remained intact
    const home = rebranded.pages.find((p) => p.path === '/');
    expect(home?.html).toContain('FairTrade International');
    expect(home?.html).toContain('cms-logo-slot');
    expect(home?.html).toContain('--brand-primary: #1e3a8a');

    // Verify rollback restores original pages
    const restored = RebrandingEngine.restoreFromRollback(rebranded.report.rollbackSnapshotPath!);
    expect(restored.find((p) => p.path === '/')?.title).toContain('Apex Roasters');

    // 7. Build destination
    const built = engine.buildDestination(loaded, rebranded.pages);
    expect(built.filesWritten.length).toBe(4);

    // 8. Compare
    const comparison = engine.compare(loaded);
    expect(comparison.coveragePercent).toBe(100);
    expect(comparison.pageComparisons.every((p) => !p.oldBrandPresentInTarget)).toBe(true);

    // 9. QA
    const qa = engine.runQA(loaded);
    expect(qa.passed).toBe(true);
    expect(qa.failedChecks).toBe(0);

    // 10. Job retry capability
    const retried = engine.getJobStore().prepareRetry(job.id);
    expect(retried.attempt).toBe(2);
  });

  it('runs the exact same engine without code changes on Synthetic Project 2 (Nova Botanicals -> Solstice Apothecary)', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-beta-'));
    const siteDir = path.join(tmp, 'source-site');
    createSyntheticSite(siteDir, {
      brand: 'Nova Botanicals',
      domain: 'novabotanicals.example',
      email: 'care@novabotanicals.example',
      productTitle: 'Chamomile Calm Elixir',
      thirdPartyNote: 'USDA Organic Certifiers',
    });

    const configPath = path.join(tmp, 'project.yaml');
    const config: ProjectConfig = {
      id: 'beta-botanicals',
      name: 'Beta Botanicals Migration',
      source: { url: 'https://novabotanicals.example/', type: 'static-directory', localRoot: siteDir },
      crawl: { adapter: 'filesystem', maxPages: 20, maxDepth: 3, downloadAssets: true },
      rebranding: {
        enabled: true,
        oldBrand: 'Nova Botanicals',
        newBrand: 'Solstice Apothecary',
        oldDomain: 'novabotanicals.example',
        newDomain: 'solsticeapothecary.example',
        emailReplacements: [{ from: 'care@novabotanicals.example', to: 'care@solsticeapothecary.example' }],
        logo: { strategy: 'cms-slot', placeholderText: 'Solstice Apothecary', removeOldLogoPatterns: ['logo'] },
        protectedTerms: ['USDA Organic Certifiers'],
      },
      destination: { outputDir: './output', exportDir: './exports', archiveDir: './archive' },
      qa: { requireZeroOldBrandRefs: true, minPageCoveragePercent: 100 },
    };

    saveProjectConfig(configPath, config);
    const loaded = loadProjectConfig(configPath);
    const engine = new MigrationEngine(new JobStore(path.join(tmp, 'jobs')));

    const { report: crawlReport } = await engine.crawl(loaded, { configPath });
    expect(crawlReport.pagesCrawled).toBe(3);

    const { pages: rebrandedPages, report: rebrandReport } = engine.rebrand(loaded, { crawlReport });
    expect(rebrandReport.passedValidation).toBe(true);
    const betaHome = rebrandedPages.find((p) => p.path === '/');
    expect(betaHome?.html).toContain('Solstice Apothecary');
    expect(betaHome?.html).not.toContain('Nova Botanicals');
    expect(betaHome?.html).toContain('USDA Organic Certifiers');

    engine.buildDestination(loaded, rebrandedPages);
    const qa = engine.runQA(loaded);
    expect(qa.passed).toBe(true);
  });
});
