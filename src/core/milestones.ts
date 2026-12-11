import type { ProjectConfig, ProjectMilestone } from './types.js';

export function createInitialMilestones(config: ProjectConfig): ProjectMilestone[] {
  const now = new Date().toISOString();
  const reqRebrandApproval = config.approvals?.requireRebrandApproval !== false;
  const reqDeployApproval = config.approvals?.requireDeploymentApproval !== false;

  return [
    {
      id: 'M1-config',
      order: 1,
      title: 'Project Configuration & Validation',
      stage: 'audit',
      description: 'Validate source, destination, GitHub, authentication, rebranding, and QA settings.',
      deliverables: ['Validated project configuration', 'Secret reference audit', 'Scope confirmation'],
      status: 'pending',
      completionPercent: 0,
      dependencies: [],
      requiresApproval: false,
      logs: [],
      errors: [],
      blockers: [],
      validationResults: [],
      updatedAt: now,
    },
    {
      id: 'M2-discovery',
      order: 2,
      title: 'Website Discovery & Navigation Inspection',
      stage: 'inspect',
      description: 'Inspect source site structure, navigation menus, sitemaps, and sample pages.',
      deliverables: ['Navigation link inventory', 'Discovered URL sample', 'Status code audit'],
      status: 'pending',
      completionPercent: 0,
      dependencies: ['M1-config'],
      requiresApproval: false,
      logs: [],
      errors: [],
      blockers: [],
      validationResults: [],
      updatedAt: now,
    },
    {
      id: 'M3-extraction',
      order: 3,
      title: 'Content, Data, Document & Asset Extraction',
      stage: 'crawl',
      description: 'Crawl authorized pages, extract structured fields, metadata, documents, and media assets.',
      deliverables: ['Full CrawlReport', 'Extracted pages & structured fields', 'Asset & logo manifest'],
      status: 'pending',
      completionPercent: 0,
      dependencies: ['M2-discovery'],
      requiresApproval: false,
      logs: [],
      errors: [],
      blockers: [],
      validationResults: [],
      updatedAt: now,
    },
    {
      id: 'M4-export',
      order: 4,
      title: 'Normalized Data Export',
      stage: 'export',
      description: 'Generate portable JSON/CSV/Markdown exports of extracted pages, sitemap, and assets.',
      deliverables: ['pages.json', 'sitemap.json', 'assets.json', 'summary.json'],
      status: 'pending',
      completionPercent: 0,
      dependencies: ['M3-extraction'],
      requiresApproval: false,
      logs: [],
      errors: [],
      blockers: [],
      validationResults: [],
      updatedAt: now,
    },
    {
      id: 'M5-rebrand',
      order: 5,
      title: 'Rebranding Preview, Approval & Execution',
      stage: 'rebrand',
      description: 'Run dry-run preview, flag ambiguous terms, preserve protected references, replace brand/domain/logo/theme.',
      deliverables: ['Proposed replacement report', 'Rollback snapshot', 'Rebranded pages with 0 old-brand leaks'],
      status: 'pending',
      completionPercent: 0,
      dependencies: ['M4-export'],
      requiresApproval: reqRebrandApproval,
      logs: [],
      errors: [],
      blockers: [],
      validationResults: [],
      updatedAt: now,
    },
    {
      id: 'M6-build',
      order: 6,
      title: 'Data Transformation & Destination Generation',
      stage: 'build',
      description: 'Generate target destination files, manifest, and CMS-ready structured bundle.',
      deliverables: ['Built destination pages', 'Destination manifest.json', 'Theme & CMS slot wiring'],
      status: 'pending',
      completionPercent: 0,
      dependencies: ['M5-rebrand'],
      requiresApproval: false,
      logs: [],
      errors: [],
      blockers: [],
      validationResults: [],
      updatedAt: now,
    },
    {
      id: 'M7-qa',
      order: 7,
      title: 'Source-to-Target Comparison & Automated QA',
      stage: 'test',
      description: 'Compare source vs target coverage, verify zero old-brand leaks, and validate all QA rules.',
      deliverables: ['ComparisonReport', 'QAReport', 'Coverage & brand-leak audit'],
      status: 'pending',
      completionPercent: 0,
      dependencies: ['M6-build'],
      requiresApproval: false,
      logs: [],
      errors: [],
      blockers: [],
      validationResults: [],
      updatedAt: now,
    },
    {
      id: 'M8-deploy',
      order: 8,
      title: 'Deployment Readiness & Handoff Approval Gate',
      stage: 'compare',
      description: 'Final human approval gate verifying QA pass, GitHub target, and deployment environment readiness.',
      deliverables: ['Signed-off QA & Rebrand audit', 'Deployment readiness evidence'],
      status: 'pending',
      completionPercent: 0,
      dependencies: ['M7-qa'],
      requiresApproval: reqDeployApproval,
      logs: [],
      errors: [],
      blockers: [],
      validationResults: [],
      updatedAt: now,
    },
  ];
}

export function checkMilestonePrerequisites(
  milestones: ProjectMilestone[],
  targetId: string,
): { ready: boolean; unmet: string[] } {
  const target = milestones.find((m) => m.id === targetId);
  if (!target) return { ready: false, unmet: [`Unknown milestone: ${targetId}`] };
  const unmet: string[] = [];
  for (const depId of target.dependencies) {
    const dep = milestones.find((m) => m.id === depId);
    if (!dep || dep.status !== 'completed') {
      unmet.push(`${depId} (${dep?.status ?? 'missing'})`);
    }
  }
  return { ready: unmet.length === 0, unmet };
}

export function computeOverallCompletion(milestones: ProjectMilestone[]): number {
  if (!milestones.length) return 0;
  const total = milestones.reduce((sum, m) => sum + m.completionPercent, 0);
  return Math.round(total / milestones.length);
}
