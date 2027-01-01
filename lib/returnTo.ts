import type { NextRequest, NextResponse } from 'next/server';
import { safeLocalPath } from '@/lib/safePath';

/** Remembers the page someone left to sign in while they are away at Google or GitHub. */
const RETURN_TO_COOKIE = 'algolamp_return_to';
const HOME = '/dashboard';

export function rememberReturnTo(request: NextRequest, response: NextResponse): void {
  const path = safeLocalPath(new URL(request.url).searchParams.get('next'), HOME);
  if (path === HOME || path.length > 500) {
    response.cookies.delete(RETURN_TO_COOKIE);
    return;
  }
  response.cookies.set(RETURN_TO_COOKIE, path, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 10 * 60,
    path: '/',
  });
}

/** The remembered page, checked again because a cookie can be edited. */
export function takeReturnTo(request: NextRequest): string {
  return safeLocalPath(request.cookies.get(RETURN_TO_COOKIE)?.value, HOME);
}

export function forgetReturnTo(response: NextResponse): void {
  response.cookies.delete(RETURN_TO_COOKIE);
}

/** Keeps the page in the address when sign-in fails, so trying again still returns there. */
export function returnToSuffix(request: NextRequest): string {
  const path = takeReturnTo(request);
  return path === HOME ? '' : `&next=${encodeURIComponent(path)}`;
}
