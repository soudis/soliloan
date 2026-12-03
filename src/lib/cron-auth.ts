import { timingSafeEqual } from 'node:crypto';

/** True when the Authorization header is `Bearer <secret>`, compared in constant time. */
export function bearerMatches(header: string | null, secret: string): boolean {
  const expected = `Bearer ${secret}`;
  const provided = header ?? '';
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
