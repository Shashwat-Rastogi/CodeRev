import { safeLocalPath } from '@/lib/safePath';

/** Adds the page to come back to after signing in. Pages that are themselves about signing in are left out. */
export function withReturn(href: string, from: string | null | undefined): string {
  const path = safeLocalPath(from, '/');
  if (path === '/' || /^\/(login|register|mobile)(\/|\?|$)/.test(path)) return href;
  return `${href}?next=${encodeURIComponent(path)}`;
}
