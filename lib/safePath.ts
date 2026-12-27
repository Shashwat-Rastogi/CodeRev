const BASE = 'http://local.invalid';

/**
 * Returns `path` only when it stays on this site. It is parsed the way browsers do, because
 * they also read `/\evil.com` and a slash, tab, slash as the start of another site's address.
 */
export function safeLocalPath(path: string | null | undefined, fallback: string): string {
  if (!path?.startsWith('/')) return fallback;
  try {
    const url = new URL(path, BASE);
    const local = `${url.pathname}${url.search}${url.hash}`;
    return url.origin === BASE && !local.startsWith('//') ? local : fallback;
  } catch {
    return fallback;
  }
}
