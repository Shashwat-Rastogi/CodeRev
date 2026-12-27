import { NextRequest, NextResponse } from 'next/server';

const READ_ONLY = new Set(['GET', 'HEAD', 'OPTIONS']);

function isFromAnotherSite(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site !== 'same-origin' && site !== 'none';
  // Older browsers do not send Sec-Fetch-Site. Tools that are not browsers send neither header.
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.headers.get('host');
  } catch {
    return true;
  }
}

/** Blocks other websites from sending changes with a visitor's session, or signing them in to another account. */
export function proxy(request: NextRequest) {
  if (!READ_ONLY.has(request.method) && isFromAnotherSite(request)) {
    return NextResponse.json({ error: 'This request came from another website.' }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: '/api/:path*' };
