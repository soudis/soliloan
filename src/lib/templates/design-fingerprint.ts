import { createHash } from 'node:crypto';

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Fingerprint of a template design that ignores key order, which Postgres `jsonb` does not keep.
 * The seed uses it to tell a global system template nobody edited from one an admin changed.
 */
export function designFingerprint(design: unknown): string {
  return createHash('sha256').update(canonicalJson(design)).digest('hex');
}
