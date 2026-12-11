import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import type { ProjectConfig } from './types.js';

export interface ConfigValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function loadProjectConfig(configPath: string): ProjectConfig {
  const resolved = path.resolve(configPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Project configuration file not found: ${resolved}`);
  }
  const raw = fs.readFileSync(resolved, 'utf8');
  const parsed =
    resolved.endsWith('.json') ? (JSON.parse(raw) as ProjectConfig) : (YAML.parse(raw) as ProjectConfig);

  const validation = validateProjectConfig(parsed);
  if (!validation.valid) {
    throw new Error(`Invalid project configuration (${resolved}):\n- ${validation.errors.join('\n- ')}`);
  }

  // Resolve relative destination paths against the config file directory
  const baseDir = path.dirname(resolved);
  parsed.destination.outputDir = path.resolve(baseDir, parsed.destination.outputDir);
  if (parsed.destination.exportDir) {
    parsed.destination.exportDir = path.resolve(baseDir, parsed.destination.exportDir);
  }
  if (parsed.destination.archiveDir) {
    parsed.destination.archiveDir = path.resolve(baseDir, parsed.destination.archiveDir);
  }
  if (parsed.source.localRoot) {
    parsed.source.localRoot = path.resolve(baseDir, parsed.source.localRoot);
  }

  return parsed;
}

export function validateProjectConfig(config: Partial<ProjectConfig> | null | undefined): ConfigValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Configuration must be a valid YAML/JSON object.'], warnings };
  }

  if (!config.id || typeof config.id !== 'string' || !/^[a-z0-9-]+$/.test(config.id)) {
    errors.push('`id` is required and must be lowercase alphanumeric with hyphens (e.g. "my-project").');
  }
  if (!config.name || typeof config.name !== 'string') {
    errors.push('`name` is required.');
  }
  if (!config.source?.url) {
    errors.push('`source.url` is required.');
  }
  if (!config.crawl?.adapter) {
    errors.push('`crawl.adapter` is required (http | firecrawl | playwright | filesystem).');
  }
  if (typeof config.crawl?.maxPages !== 'number' || config.crawl.maxPages < 1) {
    errors.push('`crawl.maxPages` must be a positive integer.');
  }
  if (typeof config.crawl?.maxDepth !== 'number' || config.crawl.maxDepth < 0) {
    errors.push('`crawl.maxDepth` must be a non-negative integer.');
  }
  if (!config.destination?.outputDir) {
    errors.push('`destination.outputDir` is required.');
  }
  if (config.rebranding?.enabled) {
    if (!config.rebranding.oldBrand) errors.push('`rebranding.oldBrand` is required when rebranding is enabled.');
    if (!config.rebranding.newBrand) errors.push('`rebranding.newBrand` is required when rebranding is enabled.');
    if (!config.rebranding.oldDomain) errors.push('`rebranding.oldDomain` is required when rebranding is enabled.');
    if (!config.rebranding.newDomain) errors.push('`rebranding.newDomain` is required when rebranding is enabled.');
  } else {
    warnings.push('Rebranding is disabled for this project.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function saveProjectConfig(configPath: string, config: ProjectConfig): void {
  const resolved = path.resolve(configPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const content = resolved.endsWith('.json') ? JSON.stringify(config, null, 2) : YAML.stringify(config);
  fs.writeFileSync(resolved, content, 'utf8');
}

export function createDefaultProjectConfig(params: {
  id: string;
  name: string;
  sourceUrl: string;
  oldBrand: string;
  newBrand: string;
  oldDomain: string;
  newDomain: string;
  adapter?: ProjectConfig['crawl']['adapter'];
}): ProjectConfig {
  return {
    id: params.id,
    name: params.name,
    description: `Migration and rebranding project for ${params.name}`,
    source: {
      url: params.sourceUrl,
      type: 'website',
      auth: { mode: 'none' },
    },
    crawl: {
      adapter: params.adapter ?? 'http',
      maxPages: 100,
      maxDepth: 3,
      followSitemap: true,
      downloadAssets: true,
      rateLimitMs: 150,
      timeoutMs: 15000,
    },
    rebranding: {
      enabled: true,
      dryRun: false,
      oldBrand: params.oldBrand,
      newBrand: params.newBrand,
      oldDomain: params.oldDomain,
      newDomain: params.newDomain,
      logo: {
        strategy: 'cms-slot',
        placeholderText: params.newBrand,
        removeOldLogoPatterns: ['logo'],
      },
      protectedTerms: [],
      protectedUrls: [],
    },
    destination: {
      outputDir: './output',
      exportDir: './exports',
      archiveDir: './archive',
    },
    qa: {
      requireZeroOldBrandRefs: true,
      requireZeroBrokenInternalLinks: true,
      minPageCoveragePercent: 90,
    },
  };
}
