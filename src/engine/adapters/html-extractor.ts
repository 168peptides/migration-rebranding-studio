import crypto from 'node:crypto';
import * as cheerio from 'cheerio';
import type {
  ExtractedAsset,
  ExtractedPage,
  ExtractionRule,
  FieldMapping,
} from '../../core/types.js';

export function applyFieldTransform(value: unknown, transform?: FieldMapping['transform']): unknown {
  if (value === null || value === undefined) return value;
  const str = String(value);
  switch (transform) {
    case 'trim':
      return str.trim();
    case 'lowercase':
      return str.trim().toLowerCase();
    case 'uppercase':
      return str.trim().toUpperCase();
    case 'slug':
      return str
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    case 'number': {
      const cleaned = str.replace(/[^0-9.-]+/g, '');
      const num = Number(cleaned);
      return Number.isFinite(num) ? num : value;
    }
    case 'strip-html':
      return str.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    default:
      return value;
  }
}

export function extractPageFromHtml(params: {
  url: string;
  baseUrl: string;
  html: string;
  statusCode: number;
  depth: number;
  rules?: ExtractionRule[];
  fieldMappings?: FieldMapping[];
}): ExtractedPage {
  const { url, baseUrl, html, statusCode, depth, rules = [], fieldMappings = [] } = params;
  const $ = cheerio.load(html);
  const parsedBase = new URL(baseUrl);
  const parsedUrl = new URL(url, parsedBase);

  const title = $('title').first().text().trim() || $('h1').first().text().trim() || parsedUrl.pathname;
  const metaDescription = $('meta[name="description"]').attr('content')?.trim();
  const canonicalUrl = $('link[rel="canonical"]').attr('href')?.trim();
  const ogTitle = $('meta[property="og:title"]').attr('content')?.trim();
  const ogDescription = $('meta[property="og:description"]').attr('content')?.trim();
  const ogImage = $('meta[property="og:image"]').attr('content')?.trim();

  const headings: Array<{ level: number; text: string }> = [];
  $('h1, h2, h3, h4').each((_, el) => {
    const tag = el.tagName?.toLowerCase() ?? 'h1';
    const level = Number(tag.replace('h', '')) || 1;
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (text) headings.push({ level, text });
  });

  const navigationLinks: Array<{ text: string; href: string }> = [];
  $('header a[href], nav a[href]').each((_, el) => {
    const href = $(el).attr('href')?.trim();
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
      navigationLinks.push({ text: text || href, href });
    }
  });

  const internalSet = new Set<string>();
  const externalSet = new Set<string>();
  $('a[href]').each((_, el) => {
    const rawHref = $(el).attr('href')?.trim();
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
      return;
    }
    try {
      const resolved = new URL(rawHref, parsedUrl);
      resolved.hash = '';
      if (resolved.origin === parsedBase.origin) {
        internalSet.add(resolved.toString());
      } else {
        externalSet.add(resolved.toString());
      }
    } catch {
      // ignore malformed URLs
    }
  });

  const assets: ExtractedAsset[] = [];
  const seenAssets = new Set<string>();

  const pushAsset = (rawSrc: string | undefined, type: ExtractedAsset['type'], alt?: string) => {
    if (!rawSrc || rawSrc.startsWith('data:')) return;
    try {
      const resolved = new URL(rawSrc, parsedUrl).toString();
      if (seenAssets.has(resolved)) return;
      seenAssets.add(resolved);
      const lower = `${resolved} ${alt ?? ''}`.toLowerCase();
      const isLogoCandidate = type === 'logo' || lower.includes('logo') || lower.includes('brandmark');
      assets.push({
        id: crypto.createHash('sha256').update(resolved).digest('hex').slice(0, 12),
        sourceUrl: resolved,
        type: isLogoCandidate ? 'logo' : type,
        alt,
        isLogoCandidate,
      });
    } catch {
      // ignore invalid URLs
    }
  };

  $('img[src]').each((_, el) => {
    pushAsset($(el).attr('src'), 'image', $(el).attr('alt')?.trim());
  });
  $('link[rel*="icon"][href]').each((_, el) => {
    pushAsset($(el).attr('href'), 'icon');
  });
  $('link[rel="stylesheet"][href]').each((_, el) => {
    pushAsset($(el).attr('href'), 'stylesheet');
  });
  $('a[href$=".pdf"], a[href$=".docx"], a[href$=".csv"]').each((_, el) => {
    pushAsset($(el).attr('href'), 'document', $(el).text().trim());
  });

  const extractedFields: Record<string, unknown> = {};
  for (const rule of rules) {
    if (rule.multiple) {
      const values: string[] = [];
      $(rule.selector).each((_, el) => {
        const val = rule.attribute ? $(el).attr(rule.attribute) : $(el).text();
        if (val?.trim()) values.push(val.trim());
      });
      extractedFields[rule.name] = values;
    } else {
      const el = $(rule.selector).first();
      const val = rule.attribute ? el.attr(rule.attribute) : el.text();
      extractedFields[rule.name] = val?.trim() ?? null;
    }
  }

  for (const mapping of fieldMappings) {
    if (mapping.sourceField in extractedFields) {
      extractedFields[mapping.targetField] = applyFieldTransform(
        extractedFields[mapping.sourceField],
        mapping.transform,
      );
    }
  }

  // Clone and strip scripts/styles for clean text extraction
  const $text = cheerio.load(html);
  $text('script, style, noscript').remove();
  const textContent = $text('body').text().replace(/\s+/g, ' ').trim();
  const contentHash = crypto.createHash('sha256').update(textContent || html).digest('hex');

  return {
    id: crypto.createHash('sha256').update(parsedUrl.pathname).digest('hex').slice(0, 12),
    url: parsedUrl.toString(),
    path: parsedUrl.pathname || '/',
    depth,
    statusCode,
    title,
    metaDescription,
    canonicalUrl,
    ogTitle,
    ogDescription,
    ogImage,
    headings,
    navigationLinks,
    internalLinks: Array.from(internalSet),
    externalLinks: Array.from(externalSet),
    textContent,
    html,
    extractedFields,
    assets,
    contentHash,
    crawledAt: new Date().toISOString(),
  };
}
