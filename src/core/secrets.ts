import fs from 'node:fs';
import path from 'node:path';

export interface SecretStatus {
  found: boolean;
  source: 'env' | 'local-file' | 'none';
  pathChecked?: string;
}

const SENSITIVE_KEYS = ['password', 'token', 'secret', 'apikey', 'api_key', 'cookie', 'authorization'];

export function maskSecret(value: string): string {
  if (!value) return '***';
  if (value.length <= 6) return '***';
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}

export function redactObject<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') return input;
  if (Array.isArray(input)) return input.map((item) => redactObject(item)) as T;
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      if (SENSITIVE_KEYS.some((s) => lower.includes(s)) && typeof v === 'string') {
        out[k] = maskSecret(v);
      } else {
        out[k] = redactObject(v);
      }
    }
    return out as T;
  }
  return input;
}

function getByPath(obj: Record<string, unknown>, dotPath: string): string | undefined {
  const parts = dotPath.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' && !current.startsWith('REPLACE_WITH_') ? current : undefined;
}

export function resolveSecret(
  ref: string,
  secretsFilePath = path.resolve(process.cwd(), '.cursor/secrets/secrets.local.json'),
): { value?: string; status: SecretStatus } {
  // 1. Check environment variable directly (e.g. FIRECRAWL_API_KEY)
  const envKey = ref.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  if (process.env[envKey]) {
    return { value: process.env[envKey], status: { found: true, source: 'env' } };
  }

  // 2. Check local secrets JSON file (never logged)
  if (fs.existsSync(secretsFilePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(secretsFilePath, 'utf8')) as Record<string, unknown>;
      const val = getByPath(raw, ref);
      if (val) {
        return {
          value: val,
          status: { found: true, source: 'local-file', pathChecked: secretsFilePath },
        };
      }
    } catch {
      return { status: { found: false, source: 'none', pathChecked: secretsFilePath } };
    }
  }

  return { status: { found: false, source: 'none', pathChecked: secretsFilePath } };
}
