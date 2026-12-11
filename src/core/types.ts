export type SourceType =
  | 'website'
  | 'spa'
  | 'admin-dashboard'
  | 'static-directory'
  | 'wordpress'
  | 'shopify'
  | 'synthetic';

export type AdapterType = 'http' | 'firecrawl' | 'playwright' | 'filesystem' | 'synthetic';
export type JobStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
export type JobStage =
  | 'audit'
  | 'inspect'
  | 'crawl'
  | 'extract'
  | 'export'
  | 'rebrand'
  | 'build'
  | 'compare'
  | 'test';

export type MilestoneStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'awaiting_approval'
  | 'completed'
  | 'failed'
  | 'blocked';

export interface AuthConfig {
  mode: 'none' | 'bearer' | 'basic' | 'cookie-jar' | 'chrome-profile' | 'playwright-storage';
  credentialRef?: string;
  chromeProfile?: string;
  storageStatePath?: string;
  loginUrl?: string;
}

export interface CrawlConfig {
  adapter: AdapterType;
  maxPages: number;
  maxDepth: number;
  includePatterns?: string[];
  excludePatterns?: string[];
  followSitemap?: boolean;
  downloadAssets?: boolean;
  extractDocuments?: boolean;
  assetTypes?: Array<'image' | 'icon' | 'logo' | 'font' | 'document' | 'stylesheet' | 'script'>;
  contentTypes?: string[];
  dataEntities?: string[];
  rateLimitMs?: number;
  timeoutMs?: number;
  userAgent?: string;
}

export interface ExtractionRule {
  name: string;
  selector: string;
  attribute?: string;
  multiple?: boolean;
  required?: boolean;
}

export interface FieldMapping {
  sourceField: string;
  targetField: string;
  transform?: 'trim' | 'lowercase' | 'uppercase' | 'slug' | 'number' | 'strip-html';
}

export interface RebrandingConfig {
  enabled: boolean;
  dryRun?: boolean;
  oldBrand: string;
  newBrand: string;
  oldBrandVariants?: string[];
  oldCompanyName?: string;
  newCompanyName?: string;
  oldDomain: string;
  newDomain: string;
  emailReplacements?: Array<{ from: string; to: string }>;
  theme?: {
    primaryColor?: string;
    secondaryColor?: string;
    accentColor?: string;
    fontFamily?: string;
    headingFont?: string;
  };
  logo?: {
    strategy: 'placeholder' | 'replace' | 'cms-slot';
    placeholderText?: string;
    replacementPath?: string;
    faviconStrategy?: 'placeholder' | 'replace' | 'remove';
    removeOldLogoPatterns?: string[];
  };
  seo?: {
    updateCanonicalUrls?: boolean;
    rewriteInternalLinks?: boolean;
    updateOpenGraph?: boolean;
    titleSuffix?: string;
    robotsPolicy?: string;
  };
  protectedTerms?: string[];
  protectedPaths?: string[];
  protectedUrls?: string[];
  ambiguousTerms?: string[];
  customReplacements?: Array<{
    from: string;
    to: string;
    caseSensitive?: boolean;
    wholeWord?: boolean;
  }>;
}

export interface DestinationConfig {
  outputDir: string;
  exportDir?: string;
  archiveDir?: string;
  targetUrl?: string;
  platform?: 'cloudflare-workers' | 'cloudflare-pages' | 'nextjs' | 'static-html' | 'custom';
  cms?: {
    enabled: boolean;
    type: 'custom-cms' | 'headless' | 'none';
    adminUrl?: string;
  };
  database?: {
    provider: 'cloudflare-d1' | 'sqlite' | 'postgres' | 'none';
    databaseName?: string;
    bindingName?: string;
  };
  github?: {
    organization?: string;
    repo: string;
    branch: string;
    createPullRequest?: boolean;
  };
  deployment?: {
    provider: 'cloudflare-workers' | 'cloudflare-pages' | 'static' | 'custom';
    accountId?: string;
    workerName?: string;
    environment?: 'development' | 'staging' | 'production';
    devUrl?: string;
    browserRunnerUrl?: string;
  };
}

export interface ApprovalRulesConfig {
  requireRebrandApproval?: boolean;
  requireDeploymentApproval?: boolean;
  requireZeroOldBrandRefs?: boolean;
  requireQAPassBeforeDeploy?: boolean;
}

export interface QAConfig {
  requireZeroOldBrandRefs?: boolean;
  requireZeroBrokenInternalLinks?: boolean;
  minPageCoveragePercent?: number;
  requiredPages?: string[];
}

export interface ProjectConfig {
  id: string;
  name: string;
  description?: string;
  profileId?: string;
  source: {
    url: string;
    type: SourceType;
    platform?: string;
    discoveryScope?: 'full-site' | 'marketing-only' | 'catalog-only' | 'admin-dashboard' | 'custom';
    localRoot?: string;
    syntheticSiteId?: string;
    auth?: AuthConfig;
  };
  crawl: CrawlConfig;
  extraction?: {
    rules?: ExtractionRule[];
    fieldMappings?: FieldMapping[];
  };
  rebranding: RebrandingConfig;
  destination: DestinationConfig;
  approvals?: ApprovalRulesConfig;
  qa?: QAConfig;
}

export interface ProjectProfile {
  id: string;
  name: string;
  description: string;
  template: Partial<ProjectConfig>;
  createdAt: string;
}

export interface ExtractedAsset {
  id: string;
  sourceUrl: string;
  localPath?: string;
  type: 'image' | 'icon' | 'logo' | 'font' | 'document' | 'stylesheet' | 'script' | 'other';
  alt?: string;
  mimeType?: string;
  sizeBytes?: number;
  sha256?: string;
  isLogoCandidate?: boolean;
}

export interface ExtractedPage {
  id: string;
  url: string;
  path: string;
  depth: number;
  statusCode: number;
  title: string;
  metaDescription?: string;
  canonicalUrl?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  headings: Array<{ level: number; text: string }>;
  navigationLinks: Array<{ text: string; href: string }>;
  internalLinks: string[];
  externalLinks: string[];
  textContent: string;
  html: string;
  extractedFields: Record<string, unknown>;
  assets: ExtractedAsset[];
  contentHash: string;
  crawledAt: string;
}

export interface CrawlReport {
  projectId: string;
  sourceUrl: string;
  adapter: AdapterType;
  startedAt: string;
  completedAt: string;
  pagesDiscovered: number;
  pagesCrawled: number;
  pagesFailed: number;
  duplicatesSkipped: number;
  assetsDiscovered: number;
  errors: Array<{ url: string; message: string }>;
  pages: ExtractedPage[];
}

export interface ProposedReplacement {
  id: string;
  fileOrPage: string;
  field: string;
  original: string;
  replacement: string;
  rule: string;
  risk: 'low' | 'medium' | 'high';
  ambiguous: boolean;
  reason?: string;
  approved?: boolean;
}

export interface RebrandingReport {
  projectId: string;
  dryRun: boolean;
  timestamp: string;
  oldBrand: string;
  newBrand: string;
  oldDomain: string;
  newDomain: string;
  totalReplacements: number;
  lowRiskCount: number;
  ambiguousCount: number;
  skippedProtectedCount: number;
  removedLogoAssets: string[];
  proposedReplacements: ProposedReplacement[];
  remainingOldBrandMatches: Array<{ location: string; snippet: string }>;
  rollbackSnapshotPath?: string;
  passedValidation: boolean;
}

export interface DestinationBuildArtifact {
  projectId: string;
  generatedAt: string;
  brand: string;
  domain: string;
  pageCount: number;
  files: Array<{
    path: string;
    title: string;
    sizeBytes: number;
    htmlPreview: string;
  }>;
  manifest: Record<string, unknown>;
}

export interface ComparisonReport {
  projectId: string;
  timestamp: string;
  sourcePageCount: number;
  targetPageCount: number;
  coveragePercent: number;
  missingPaths: string[];
  extraPaths: string[];
  pageComparisons: Array<{
    path: string;
    sourceTitle: string;
    targetTitle: string;
    titleChanged: boolean;
    oldBrandPresentInTarget: boolean;
    newBrandPresentInTarget: boolean;
    sourceWordCount: number;
    targetWordCount: number;
  }>;
}

export interface QACheckResult {
  name: string;
  passed: boolean;
  severity: 'error' | 'warning' | 'info';
  details: string;
}

export interface QAReport {
  projectId: string;
  timestamp: string;
  passed: boolean;
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  checks: QACheckResult[];
}

export interface AuditLogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  stage: JobStage | 'system';
  message: string;
  metadata?: Record<string, unknown>;
}

export interface MigrationJob {
  id: string;
  projectId: string;
  configPath?: string;
  stage: JobStage;
  status: JobStatus;
  progress?: number;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  attempt: number;
  maxAttempts: number;
  checkpoint?: {
    crawledUrls: string[];
    pendingUrls: string[];
    lastCompletedStage?: JobStage;
  };
  summary?: Record<string, unknown>;
  error?: string;
  logs: AuditLogEntry[];
}

export interface ProjectMilestone {
  id: string;
  order: number;
  title: string;
  stage: JobStage;
  description: string;
  deliverables: string[];
  status: MilestoneStatus;
  completionPercent: number;
  dependencies: string[];
  requiresApproval: boolean;
  approvedBy?: string;
  approvedAt?: string;
  logs: string[];
  errors: string[];
  blockers: string[];
  validationResults: Array<{ check: string; passed: boolean; details: string }>;
  evidence?: Record<string, unknown>;
  updatedAt: string;
}

export interface StudioAuditEvent {
  id: string;
  projectId?: string;
  actor: string;
  action: string;
  details?: Record<string, unknown>;
  createdAt: string;
}
