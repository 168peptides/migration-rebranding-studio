import type { ProjectConfig, ProjectProfile } from '../core/types.js';

export interface SyntheticSiteFixture {
  id: string;
  name: string;
  baseUrl: string;
  pages: Array<{ path: string; html: string }>;
}

export const SYNTHETIC_SITES: Record<string, SyntheticSiteFixture> = {
  'apex-roasters': {
    id: 'apex-roasters',
    name: 'Apex Roasters (Synthetic E-Commerce Site)',
    baseUrl: 'https://apexroasters.example',
    pages: [
      {
        path: '/',
        html: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Apex Roasters — Specialty Coffee Roastery</title>
  <meta name="description" content="Small-batch specialty coffee roasted daily by Apex Roasters at https://apexroasters.example/." />
  <link rel="canonical" href="https://apexroasters.example/" />
  <meta property="og:title" content="Apex Roasters" />
  <meta property="og:description" content="Direct-trade beans from Apex Roasters." />
</head>
<body>
  <header>
    <img src="/assets/apex-logo.png" alt="Apex Roasters Logo" />
    <nav>
      <a href="/">Home</a>
      <a href="/products/ethiopian-yirgacheffe">Catalog</a>
      <a href="/wholesale">Wholesale</a>
      <a href="/about">About Apex Roasters</a>
    </nav>
  </header>
  <main>
    <h1>Welcome to Apex Roasters</h1>
    <p>Order direct-trade coffee at https://apexroasters.example/ or contact hello@apexroasters.example.</p>
    <p>Certified partner of FairTrade International and Rainforest Alliance.</p>
    <p>Our Apex roast curve balances clarity and sweetness.</p>
  </main>
  <footer>&copy; 2026 Apex Roasters LLC. All rights reserved.</footer>
</body>
</html>`,
      },
      {
        path: '/products/ethiopian-yirgacheffe',
        html: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Ethiopian Yirgacheffe | Apex Roasters</title>
  <meta name="description" content="Floral citrus single-origin coffee roasted by Apex Roasters." />
  <link rel="canonical" href="https://apexroasters.example/products/ethiopian-yirgacheffe" />
</head>
<body>
  <header><img src="/assets/apex-logo.png" alt="Apex Roasters Logo" /><nav><a href="/">Home</a><a href="/about">About</a></nav></header>
  <main>
    <h1>Ethiopian Yirgacheffe</h1>
    <p class="price">$24.00</p>
    <p class="sku">SKU-ETH-250</p>
    <img src="/assets/ethiopia-bag.jpg" alt="Ethiopian Yirgacheffe 250g bag" />
    <a href="/docs/roast-spec-sheet.pdf">Download Roast Specification (PDF)</a>
    <p>Roasted fresh weekly by Apex Roasters. Visit https://apexroasters.example/ for subscriptions.</p>
  </main>
  <footer>&copy; 2026 Apex Roasters LLC</footer>
</body>
</html>`,
      },
      {
        path: '/wholesale',
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Wholesale Program | Apex Roasters</title></head>
<body>
  <main>
    <h1>Wholesale Coffee Partner Program</h1>
    <p>Partner with Apex Roasters LLC for cafe equipment and bulk beans. Reach hello@apexroasters.example.</p>
    <a href="/docs/wholesale-catalog.pdf">Wholesale Price Sheet PDF</a>
  </main>
</body>
</html>`,
      },
      {
        path: '/about',
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>About Apex Roasters</title></head>
<body>
  <main>
    <h1>About Apex Roasters</h1>
    <p>Founded in Portland, Apex Roasters works directly with FairTrade International cooperatives.</p>
  </main>
</body>
</html>`,
      },
    ],
  },
  'nova-botanicals': {
    id: 'nova-botanicals',
    name: 'Nova Botanicals (Synthetic Wellness & Catalog Site)',
    baseUrl: 'https://novabotanicals.example',
    pages: [
      {
        path: '/',
        html: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Nova Botanicals — Organic Herbal Extracts</title>
  <meta name="description" content="Explore organic herbal formulations from Nova Botanicals at https://novabotanicals.example/." />
  <link rel="canonical" href="https://novabotanicals.example/" />
  <meta property="og:title" content="Nova Botanicals" />
</head>
<body>
  <header>
    <img src="/assets/nova-brandmark.svg" alt="Nova Botanicals Logo" />
    <nav>
      <a href="/">Home</a>
      <a href="/catalog/chamomile-elixir">Elixirs</a>
      <a href="/lab-testing">Lab Testing</a>
      <a href="/contact">Contact</a>
    </nav>
  </header>
  <main>
    <h1>Pure Botanical Formulations by Nova Botanicals</h1>
    <p>All ingredients audited by USDA Organic Certifiers. Visit https://novabotanicals.example/catalog/chamomile-elixir.</p>
    <p>Questions? Email care@novabotanicals.example.</p>
  </main>
  <footer>&copy; 2026 Nova Botanicals Inc.</footer>
</body>
</html>`,
      },
      {
        path: '/catalog/chamomile-elixir',
        html: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Chamomile Calm Elixir | Nova Botanicals</title>
  <link rel="canonical" href="https://novabotanicals.example/catalog/chamomile-elixir" />
</head>
<body>
  <main>
    <h1>Chamomile Calm Elixir</h1>
    <p class="price">$38.50</p>
    <p class="sku">NB-CHM-60</p>
    <img src="/assets/chamomile-dropper.png" alt="Chamomile Calm Elixir bottle" />
    <a href="/docs/batch-coa-2026.pdf">View Lab COA PDF</a>
    <p>Formulated by Nova Botanicals Inc. Certified by USDA Organic Certifiers.</p>
  </main>
</body>
</html>`,
      },
      {
        path: '/lab-testing',
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Independent Lab Testing | Nova Botanicals</title></head>
<body>
  <main>
    <h1>Third-Party Purity Verification</h1>
    <p>Nova Botanicals publishes full analytical documentation for every botanical batch.</p>
    <a href="/docs/testing-protocol.pdf">Testing Protocol PDF</a>
  </main>
</body>
</html>`,
      },
      {
        path: '/contact',
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Contact Nova Botanicals</title></head>
<body>
  <main>
    <h1>Contact Nova Botanicals</h1>
    <p>Support team: care@novabotanicals.example | https://novabotanicals.example/</p>
  </main>
</body>
</html>`,
      },
    ],
  },
};

export function createSyntheticDemoProject(variant: 'alpha' | 'beta'): ProjectConfig {
  if (variant === 'alpha') {
    return {
      id: 'demo-apex-to-meridian',
      name: 'Demo 1: Apex Roasters -> Meridian Coffee',
      description: 'Synthetic end-to-end demonstration project verifying reusable migration & rebranding without engine code changes.',
      profileId: 'ecommerce-rebrand',
      source: {
        url: 'https://apexroasters.example/',
        type: 'synthetic',
        platform: 'Static E-Commerce (Synthetic)',
        discoveryScope: 'full-site',
        syntheticSiteId: 'apex-roasters',
        auth: { mode: 'none' },
      },
      crawl: {
        adapter: 'synthetic',
        maxPages: 50,
        maxDepth: 3,
        followSitemap: true,
        downloadAssets: true,
        extractDocuments: true,
        assetTypes: ['image', 'icon', 'logo', 'document'],
        contentTypes: ['pages', 'products', 'documents'],
        dataEntities: ['Product', 'Category', 'Page', 'MediaAsset'],
      },
      extraction: {
        rules: [
          { name: 'price', selector: '.price' },
          { name: 'sku', selector: '.sku' },
        ],
        fieldMappings: [{ sourceField: 'price', targetField: 'priceNumeric', transform: 'number' }],
      },
      rebranding: {
        enabled: true,
        dryRun: false,
        oldBrand: 'Apex Roasters',
        newBrand: 'Meridian Coffee',
        oldBrandVariants: ['Apex Roasters LLC'],
        oldCompanyName: 'Apex Roasters LLC',
        newCompanyName: 'Meridian Coffee Co.',
        oldDomain: 'apexroasters.example',
        newDomain: 'meridiancoffee.example',
        emailReplacements: [{ from: 'hello@apexroasters.example', to: 'hello@meridiancoffee.example' }],
        theme: {
          primaryColor: '#1e3a8a',
          secondaryColor: '#0f172a',
          accentColor: '#f59e0b',
          fontFamily: 'Inter, system-ui, sans-serif',
        },
        logo: {
          strategy: 'cms-slot',
          placeholderText: 'Meridian Coffee',
          faviconStrategy: 'placeholder',
          removeOldLogoPatterns: ['logo', 'brandmark'],
        },
        seo: {
          updateCanonicalUrls: true,
          rewriteInternalLinks: true,
          updateOpenGraph: true,
        },
        protectedTerms: ['FairTrade International', 'Rainforest Alliance'],
        ambiguousTerms: ['Apex'],
      },
      destination: {
        outputDir: './output/demo-apex-to-meridian',
        exportDir: './exports/demo-apex-to-meridian',
        archiveDir: './archive/demo-apex-to-meridian',
        targetUrl: 'https://meridiancoffee.example/',
        platform: 'cloudflare-workers',
        cms: { enabled: true, type: 'custom-cms', adminUrl: 'https://meridiancoffee.example/admin' },
        database: { provider: 'cloudflare-d1', databaseName: 'meridian-coffee-dev', bindingName: 'DB' },
        github: { organization: 'example-org', repo: 'meridian-coffee-web', branch: 'main', createPullRequest: true },
        deployment: {
          provider: 'cloudflare-workers',
          workerName: 'meridian-coffee-dev',
          environment: 'development',
        },
      },
      approvals: {
        requireRebrandApproval: true,
        requireDeploymentApproval: true,
        requireZeroOldBrandRefs: true,
        requireQAPassBeforeDeploy: true,
      },
      qa: {
        requireZeroOldBrandRefs: true,
        requireZeroBrokenInternalLinks: true,
        minPageCoveragePercent: 100,
        requiredPages: ['/', '/about'],
      },
    };
  }

  return {
    id: 'demo-nova-to-solstice',
    name: 'Demo 2: Nova Botanicals -> Solstice Apothecary',
    description: 'Second completely unrelated synthetic project proving zero core engine changes across brands, domains, and schemas.',
    profileId: 'catalog-compliance',
    source: {
      url: 'https://novabotanicals.example/',
      type: 'synthetic',
      platform: 'Catalog & Lab Docs (Synthetic)',
      discoveryScope: 'full-site',
      syntheticSiteId: 'nova-botanicals',
      auth: { mode: 'none' },
    },
    crawl: {
      adapter: 'synthetic',
      maxPages: 50,
      maxDepth: 3,
      followSitemap: true,
      downloadAssets: true,
      extractDocuments: true,
      assetTypes: ['image', 'logo', 'document'],
      contentTypes: ['pages', 'products', 'coa-documents'],
      dataEntities: ['Product', 'LabDocument', 'Page', 'MediaAsset'],
    },
    extraction: {
      rules: [
        { name: 'price', selector: '.price' },
        { name: 'sku', selector: '.sku' },
      ],
      fieldMappings: [{ sourceField: 'price', targetField: 'priceNumeric', transform: 'number' }],
    },
    rebranding: {
      enabled: true,
      dryRun: false,
      oldBrand: 'Nova Botanicals',
      newBrand: 'Solstice Apothecary',
      oldBrandVariants: ['Nova Botanicals Inc.'],
      oldCompanyName: 'Nova Botanicals Inc.',
      newCompanyName: 'Solstice Apothecary LLC',
      oldDomain: 'novabotanicals.example',
      newDomain: 'solsticeapothecary.example',
      emailReplacements: [{ from: 'care@novabotanicals.example', to: 'care@solsticeapothecary.example' }],
      theme: {
        primaryColor: '#065f46',
        secondaryColor: '#064e3b',
        accentColor: '#34d399',
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      },
      logo: {
        strategy: 'cms-slot',
        placeholderText: 'Solstice Apothecary',
        faviconStrategy: 'placeholder',
        removeOldLogoPatterns: ['logo', 'brandmark'],
      },
      seo: {
        updateCanonicalUrls: true,
        rewriteInternalLinks: true,
        updateOpenGraph: true,
      },
      protectedTerms: ['USDA Organic Certifiers'],
      ambiguousTerms: [],
    },
    destination: {
      outputDir: './output/demo-nova-to-solstice',
      exportDir: './exports/demo-nova-to-solstice',
      archiveDir: './archive/demo-nova-to-solstice',
      targetUrl: 'https://solsticeapothecary.example/',
      platform: 'cloudflare-workers',
      cms: { enabled: true, type: 'custom-cms', adminUrl: 'https://solsticeapothecary.example/admin' },
      database: { provider: 'cloudflare-d1', databaseName: 'solstice-apothecary-dev', bindingName: 'DB' },
      github: { organization: 'example-org', repo: 'solstice-apothecary-web', branch: 'main', createPullRequest: true },
      deployment: {
        provider: 'cloudflare-workers',
        workerName: 'solstice-apothecary-dev',
        environment: 'development',
      },
    },
    approvals: {
      requireRebrandApproval: true,
      requireDeploymentApproval: true,
      requireZeroOldBrandRefs: true,
      requireQAPassBeforeDeploy: true,
    },
    qa: {
      requireZeroOldBrandRefs: true,
      requireZeroBrokenInternalLinks: true,
      minPageCoveragePercent: 100,
      requiredPages: ['/', '/lab-testing'],
    },
  };
}

export const DEFAULT_REUSABLE_PROFILES: ProjectProfile[] = [
  {
    id: 'ecommerce-rebrand',
    name: 'E-Commerce Storefront + CMS Rebrand',
    description: 'Full catalog, product variants, assets, documents, CMS slot logo, and zero-leak QA gate.',
    createdAt: '2026-12-10T00:00:00.000Z',
    template: {
      crawl: {
        adapter: 'http',
        maxPages: 150,
        maxDepth: 4,
        followSitemap: true,
        downloadAssets: true,
        extractDocuments: true,
        contentTypes: ['pages', 'products', 'categories', 'documents'],
        dataEntities: ['Product', 'ProductVariant', 'Category', 'Page', 'MediaAsset'],
      },
      destination: {
        outputDir: './output',
        platform: 'cloudflare-workers',
        cms: { enabled: true, type: 'custom-cms' },
        database: { provider: 'cloudflare-d1' },
      },
      approvals: {
        requireRebrandApproval: true,
        requireDeploymentApproval: true,
        requireZeroOldBrandRefs: true,
        requireQAPassBeforeDeploy: true,
      },
    },
  },
  {
    id: 'authenticated-admin-discovery',
    name: 'Authenticated Admin Dashboard Discovery (Playwright Runner)',
    description: 'Uses dedicated Node.js Playwright browser runner with Chrome profile / storageState for authenticated SaaS dashboards.',
    createdAt: '2026-12-10T00:00:00.000Z',
    template: {
      source: {
        url: 'https://admin.example.com/',
        type: 'admin-dashboard',
        discoveryScope: 'admin-dashboard',
        auth: { mode: 'chrome-profile', chromeProfile: 'Profile 1' },
      },
      crawl: {
        adapter: 'playwright',
        maxPages: 80,
        maxDepth: 4,
        followSitemap: false,
        downloadAssets: true,
        extractDocuments: true,
      },
    },
  },
  {
    id: 'marketing-site-migration',
    name: 'Public Marketing Website Migration',
    description: 'Fast HTTP + sitemap crawl for static or CMS marketing sites with SEO/canonical preservation.',
    createdAt: '2026-12-10T00:00:00.000Z',
    template: {
      crawl: {
        adapter: 'http',
        maxPages: 100,
        maxDepth: 3,
        followSitemap: true,
        downloadAssets: true,
      },
      rebranding: {
        enabled: true,
        oldBrand: '',
        newBrand: '',
        oldDomain: '',
        newDomain: '',
        seo: { updateCanonicalUrls: true, rewriteInternalLinks: true, updateOpenGraph: true },
      },
    },
  },
];
