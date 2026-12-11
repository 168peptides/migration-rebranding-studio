import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ExtractedPage,
  ProposedReplacement,
  RebrandingConfig,
  RebrandingReport,
} from '../core/types.js';

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeDomain(domain: string): string {
  return domain.replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();
}

export interface RebrandingExecutionOptions {
  dryRun?: boolean;
  approvedIds?: Set<string>;
  rollbackDir?: string;
}

export class RebrandingEngine {
  private readonly config: RebrandingConfig;

  constructor(config: RebrandingConfig) {
    this.config = config;
  }

  private isProtected(text: string): boolean {
    const protectedTerms = this.config.protectedTerms ?? [];
    const protectedUrls = this.config.protectedUrls ?? [];
    const lower = text.toLowerCase();
    return (
      protectedTerms.some((t) => lower.includes(t.toLowerCase())) ||
      protectedUrls.some((u) => lower.includes(u.toLowerCase()))
    );
  }

  private buildReplacementRules(): Array<{
    name: string;
    pattern: RegExp;
    replacement: string;
    risk: 'low' | 'medium' | 'high';
  }> {
    const rules: Array<{
      name: string;
      pattern: RegExp;
      replacement: string;
      risk: 'low' | 'medium' | 'high';
    }> = [];

    const oldDomainHost = normalizeDomain(this.config.oldDomain);
    const newDomainHost = normalizeDomain(this.config.newDomain);
    const newOrigin = this.config.newDomain.startsWith('http')
      ? this.config.newDomain.replace(/\/+$/, '')
      : `https://${newDomainHost}`;

    // 1. Full URL replacements (https://old-domain -> https://new-domain)
    rules.push({
      name: 'domain-url',
      pattern: new RegExp(`https?://(?:www\\.)?${escapeRegex(oldDomainHost)}`, 'gi'),
      replacement: newOrigin,
      risk: 'low',
    });

    // 2. Bare domain replacements
    rules.push({
      name: 'domain-bare',
      pattern: new RegExp(`\\b(?:www\\.)?${escapeRegex(oldDomainHost)}\\b`, 'gi'),
      replacement: newDomainHost,
      risk: 'low',
    });

    // 3. Explicit email replacements
    for (const emailRule of this.config.emailReplacements ?? []) {
      rules.push({
        name: `email:${emailRule.from}`,
        pattern: new RegExp(escapeRegex(emailRule.from), 'gi'),
        replacement: emailRule.to,
        risk: 'low',
      });
    }

    // 4. Company name replacement
    if (this.config.oldCompanyName && this.config.newCompanyName) {
      rules.push({
        name: 'company-name',
        pattern: new RegExp(escapeRegex(this.config.oldCompanyName), 'gi'),
        replacement: this.config.newCompanyName,
        risk: 'low',
      });
    }

    // 5. Primary brand name + variants
    const brandVariants = [this.config.oldBrand, ...(this.config.oldBrandVariants ?? [])]
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);

    for (const variant of brandVariants) {
      rules.push({
        name: `brand:${variant}`,
        pattern: new RegExp(escapeRegex(variant), 'gi'),
        replacement: this.config.newBrand,
        risk: 'low',
      });
    }

    // 6. Custom replacements
    for (const custom of this.config.customReplacements ?? []) {
      const flags = custom.caseSensitive ? 'g' : 'gi';
      const body = custom.wholeWord ? `\\b${escapeRegex(custom.from)}\\b` : escapeRegex(custom.from);
      rules.push({
        name: `custom:${custom.from}`,
        pattern: new RegExp(body, flags),
        replacement: custom.to,
        risk: 'medium',
      });
    }

    return rules;
  }

  transformText(
    input: string,
    context: { location: string; field: string },
    proposed: ProposedReplacement[],
    options: RebrandingExecutionOptions,
  ): { output: string; skippedProtected: number } {
    if (!input) return { output: input, skippedProtected: 0 };

    // Protect tokens / credentials / explicit protected URLs
    if (
      this.isProtected(input) &&
      (context.field === 'externalLink' || context.field === 'credential')
    ) {
      return { output: input, skippedProtected: 1 };
    }

    let output = input;
    let skippedProtected = 0;

    // Detect ambiguous terms before replacing
    for (const term of this.config.ambiguousTerms ?? []) {
      const re = new RegExp(`\\b${escapeRegex(term)}\\b`, 'gi');
      if (re.test(output)) {
        const id = crypto
          .createHash('sha256')
          .update(`${context.location}:${context.field}:ambiguous:${term}`)
          .digest('hex')
          .slice(0, 12);
        proposed.push({
          id,
          fileOrPage: context.location,
          field: context.field,
          original: term,
          replacement: this.config.newBrand,
          rule: `ambiguous:${term}`,
          risk: 'high',
          ambiguous: true,
          reason: `Ambiguous term "${term}" requires manual approval before replacement.`,
          approved: options.approvedIds?.has(id) ?? false,
        });
        if (!options.dryRun && options.approvedIds?.has(id)) {
          output = output.replace(re, this.config.newBrand);
        }
      }
    }

    // Protect segments matching protectedTerms using placeholders
    const placeholders: Array<{ key: string; value: string }> = [];
    for (const term of [...(this.config.protectedTerms ?? []), ...(this.config.protectedUrls ?? [])]) {
      const re = new RegExp(escapeRegex(term), 'gi');
      output = output.replace(re, (match) => {
        const key = `__PROTECTED_${placeholders.length}__`;
        placeholders.push({ key, value: match });
        skippedProtected += 1;
        return key;
      });
    }

    const rules = this.buildReplacementRules();
    for (const rule of rules) {
      const matches = output.match(rule.pattern);
      if (!matches || matches.length === 0) continue;

      const id = crypto
        .createHash('sha256')
        .update(`${context.location}:${context.field}:${rule.name}`)
        .digest('hex')
        .slice(0, 12);

      proposed.push({
        id,
        fileOrPage: context.location,
        field: context.field,
        original: matches[0],
        replacement: rule.replacement,
        rule: rule.name,
        risk: rule.risk,
        ambiguous: false,
        approved: true,
      });

      if (!options.dryRun) {
        output = output.replace(rule.pattern, rule.replacement);
      }
    }

    // Restore protected segments
    for (const ph of placeholders) {
      output = output.split(ph.key).join(ph.value);
    }

    return { output, skippedProtected };
  }

  rebrandPages(
    projectId: string,
    pages: ExtractedPage[],
    options: RebrandingExecutionOptions = {},
  ): { pages: ExtractedPage[]; report: RebrandingReport } {
    const dryRun = options.dryRun ?? this.config.dryRun ?? false;
    const proposed: ProposedReplacement[] = [];
    const removedLogoAssets: string[] = [];
    let skippedProtectedCount = 0;

    // Save rollback snapshot before mutating
    let rollbackSnapshotPath: string | undefined;
    if (!dryRun && options.rollbackDir) {
      fs.mkdirSync(options.rollbackDir, { recursive: true });
      rollbackSnapshotPath = path.join(options.rollbackDir, `rollback-${projectId}-${Date.now()}.json`);
      fs.writeFileSync(rollbackSnapshotPath, JSON.stringify(pages, null, 2), 'utf8');
    }

    const logoPatterns = (this.config.logo?.removeOldLogoPatterns ?? ['logo']).map((p) => p.toLowerCase());

    const rebrandedPages: ExtractedPage[] = pages.map((page) => {
      const clone: ExtractedPage = JSON.parse(JSON.stringify(page)) as ExtractedPage;
      const loc = clone.path;

      const apply = (val: string | undefined, field: string): string | undefined => {
        if (val === undefined) return undefined;
        const res = this.transformText(val, { location: loc, field }, proposed, { ...options, dryRun });
        skippedProtectedCount += res.skippedProtected;
        return res.output;
      };

      clone.url = apply(clone.url, 'url') ?? clone.url;
      clone.title = apply(clone.title, 'title') ?? clone.title;
      clone.metaDescription = apply(clone.metaDescription, 'metaDescription');
      clone.canonicalUrl = apply(clone.canonicalUrl, 'canonicalUrl');
      clone.ogTitle = apply(clone.ogTitle, 'ogTitle');
      clone.ogDescription = apply(clone.ogDescription, 'ogDescription');
      clone.ogImage = apply(clone.ogImage, 'ogImage');
      clone.textContent = apply(clone.textContent, 'textContent') ?? clone.textContent;
      clone.html = apply(clone.html, 'html') ?? clone.html;

      clone.headings = clone.headings.map((h, i) => ({
        level: h.level,
        text: apply(h.text, `heading[${i}]`) ?? h.text,
      }));
      clone.navigationLinks = clone.navigationLinks.map((n, i) => ({
        text: apply(n.text, `nav[${i}].text`) ?? n.text,
        href: apply(n.href, `nav[${i}].href`) ?? n.href,
      }));
      clone.internalLinks = clone.internalLinks.map((l, i) => apply(l, `internalLink[${i}]`) ?? l);

      // Handle old logo assets
      clone.assets = clone.assets.filter((asset) => {
        const lower = `${asset.sourceUrl} ${asset.alt ?? ''}`.toLowerCase();
        const isOldLogo = asset.isLogoCandidate || logoPatterns.some((pat) => lower.includes(pat));
        if (isOldLogo && this.config.logo?.strategy !== 'replace') {
          removedLogoAssets.push(asset.sourceUrl);
          return false;
        }
        return true;
      });

      // Replace old logo <img> tags in HTML with CMS-managed slot or placeholder
      if (!dryRun && this.config.logo) {
        const placeholderText = this.config.logo.placeholderText ?? this.config.newBrand;
        clone.html = clone.html.replace(
          /<img\b[^>]*?(?:logo|brandmark)[^>]*?>/gi,
          `<span class="cms-logo-slot" data-cms-slot="site-logo">${placeholderText}</span>`,
        );
      }

      // Inject theme variables if configured
      if (!dryRun && this.config.theme) {
        const vars: string[] = [];
        if (this.config.theme.primaryColor) vars.push(`--brand-primary: ${this.config.theme.primaryColor};`);
        if (this.config.theme.secondaryColor) vars.push(`--brand-secondary: ${this.config.theme.secondaryColor};`);
        if (this.config.theme.accentColor) vars.push(`--brand-accent: ${this.config.theme.accentColor};`);
        if (this.config.theme.fontFamily) vars.push(`--brand-font: ${this.config.theme.fontFamily};`);
        if (vars.length > 0 && clone.html.includes('</head>')) {
          clone.html = clone.html.replace(
            '</head>',
            `<style data-rebrand-theme>:root { ${vars.join(' ')} }</style></head>`,
          );
        }
      }

      return clone;
    });

    // Post-rebrand validation scan
    const remainingOldBrandMatches = this.scanPagesForOldBrand(rebrandedPages);
    const passedValidation = dryRun ? true : remainingOldBrandMatches.length === 0;

    const report: RebrandingReport = {
      projectId,
      dryRun,
      timestamp: new Date().toISOString(),
      oldBrand: this.config.oldBrand,
      newBrand: this.config.newBrand,
      oldDomain: this.config.oldDomain,
      newDomain: this.config.newDomain,
      totalReplacements: proposed.filter((p) => !p.ambiguous).length,
      lowRiskCount: proposed.filter((p) => p.risk === 'low').length,
      ambiguousCount: proposed.filter((p) => p.ambiguous).length,
      skippedProtectedCount,
      removedLogoAssets: Array.from(new Set(removedLogoAssets)),
      proposedReplacements: proposed,
      remainingOldBrandMatches,
      rollbackSnapshotPath,
      passedValidation,
    };

    return { pages: rebrandedPages, report };
  }

  scanPagesForOldBrand(pages: ExtractedPage[]): Array<{ location: string; snippet: string }> {
    const terms = [
      this.config.oldBrand,
      ...(this.config.oldBrandVariants ?? []),
      normalizeDomain(this.config.oldDomain),
    ].filter(Boolean);

    const matches: Array<{ location: string; snippet: string }> = [];
    for (const page of pages) {
      const haystacks: Array<[string, string]> = [
        [`${page.path}#title`, page.title],
        [`${page.path}#html`, page.html],
        [`${page.path}#text`, page.textContent],
      ];
      for (const [loc, text] of haystacks) {
        for (const term of terms) {
          const re = new RegExp(escapeRegex(term), 'i');
          const m = re.exec(text);
          if (m) {
            const start = Math.max(0, m.index - 30);
            const end = Math.min(text.length, m.index + term.length + 30);
            matches.push({ location: loc, snippet: text.slice(start, end) });
          }
        }
      }
    }
    return matches;
  }

  static restoreFromRollback(rollbackSnapshotPath: string): ExtractedPage[] {
    if (!fs.existsSync(rollbackSnapshotPath)) {
      throw new Error(`Rollback snapshot not found: ${rollbackSnapshotPath}`);
    }
    return JSON.parse(fs.readFileSync(rollbackSnapshotPath, 'utf8')) as ExtractedPage[];
  }
}
