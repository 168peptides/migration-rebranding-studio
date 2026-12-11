#!/usr/bin/env node
import path from 'node:path';
import { createDefaultProjectConfig, loadProjectConfig, saveProjectConfig } from '../core/config.js';
import { MigrationEngine } from '../engine/migration-engine.js';

function parseArgs(argv: string[]): { command: string; flags: Record<string, string | boolean> } {
  const [command = 'help', ...rest] = argv;
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    }
  }
  return { command, flags };
}

function requireConfigPath(flags: Record<string, string | boolean>): string {
  const cfg = flags.config;
  if (!cfg || typeof cfg !== 'string') {
    throw new Error('Missing required flag: --config <path-to-project.yaml>');
  }
  return cfg;
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  const engine = new MigrationEngine();

  switch (command) {
    case 'new': {
      const id = String(flags.id ?? 'example-project');
      const name = String(flags.name ?? 'Example Migration Project');
      const sourceUrl = String(flags.source ?? 'https://example-source.com/');
      const oldBrand = String(flags['old-brand'] ?? 'Old Brand');
      const newBrand = String(flags['new-brand'] ?? 'New Brand');
      const oldDomain = String(flags['old-domain'] ?? 'example-source.com');
      const newDomain = String(flags['new-domain'] ?? 'example-target.com');
      const outPath = String(flags.out ?? path.resolve(process.cwd(), `projects/${id}/project.yaml`));

      const config = createDefaultProjectConfig({
        id,
        name,
        sourceUrl,
        oldBrand,
        newBrand,
        oldDomain,
        newDomain,
      });
      saveProjectConfig(outPath, config);
      console.log(JSON.stringify({ ok: true, created: outPath, projectId: id }, null, 2));
      break;
    }

    case 'audit': {
      const cfgPath = requireConfigPath(flags);
      const config = loadProjectConfig(cfgPath);
      const result = engine.audit(config);
      console.log(JSON.stringify(result, null, 2));
      if (!result.valid) process.exit(1);
      break;
    }

    case 'inspect': {
      const cfgPath = requireConfigPath(flags);
      const config = loadProjectConfig(cfgPath);
      const result = await engine.inspect(config);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'crawl': {
      const cfgPath = requireConfigPath(flags);
      const config = loadProjectConfig(cfgPath);
      const resumeJobId = typeof flags.resume === 'string' ? flags.resume : undefined;
      const { job, report } = await engine.crawl(config, { resumeJobId, configPath: cfgPath });
      console.log(
        JSON.stringify(
          {
            jobId: job.id,
            status: job.status,
            pagesDiscovered: report.pagesDiscovered,
            pagesCrawled: report.pagesCrawled,
            pagesFailed: report.pagesFailed,
            assetsDiscovered: report.assetsDiscovered,
          },
          null,
          2,
        ),
      );
      break;
    }

    case 'export': {
      const cfgPath = requireConfigPath(flags);
      const config = loadProjectConfig(cfgPath);
      const result = engine.exportData(config);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'rebrand': {
      const cfgPath = requireConfigPath(flags);
      const config = loadProjectConfig(cfgPath);
      const dryRun = Boolean(flags['dry-run']);
      const { report } = engine.rebrand(config, { dryRun });
      console.log(JSON.stringify(report, null, 2));
      if (!report.passedValidation) process.exit(1);
      break;
    }

    case 'build': {
      const cfgPath = requireConfigPath(flags);
      const config = loadProjectConfig(cfgPath);
      const result = engine.buildDestination(config);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'compare': {
      const cfgPath = requireConfigPath(flags);
      const config = loadProjectConfig(cfgPath);
      const result = engine.compare(config);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'test': {
      const cfgPath = requireConfigPath(flags);
      const config = loadProjectConfig(cfgPath);
      const result = engine.runQA(config);
      console.log(JSON.stringify(result, null, 2));
      if (!result.passed) process.exit(1);
      break;
    }

    case 'jobs': {
      const projectId = typeof flags.project === 'string' ? flags.project : undefined;
      const jobs = engine.getJobStore().list(projectId);
      console.log(JSON.stringify(jobs, null, 2));
      break;
    }

    default: {
      console.log(`Migration & Rebranding Studio CLI

Commands:
  new      --id <id> --name <name> --source <url> --old-brand <old> --new-brand <new> --old-domain <old> --new-domain <new>
  audit    --config <path>
  inspect  --config <path>
  crawl    --config <path> [--resume <jobId>]
  export   --config <path>
  rebrand  --config <path> [--dry-run]
  build    --config <path>
  compare  --config <path>
  test     --config <path>
  jobs     [--project <id>]`);
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
