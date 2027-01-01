import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { rememberReturnTo } from '@/lib/returnTo';

export const dynamic = 'force-dynamic';

function getBaseUrl(req: NextRequest): string {
  const configuredUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configuredUrl) {
    try {
      return new URL(configuredUrl).origin;
    } catch {
    }
  }

  const forwardedHost = req.headers.get('x-forwarded-host');
  const hostHeader = req.headers.get('host');
  const host = forwardedHost || hostHeader || '';

  if (host) {
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    const forwardedProto = req.headers.get('x-forwarded-proto');
    const proto = forwardedProto || (isLocal ? 'http' : 'https');
    return `${proto}://${host}`;
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return 'https://algolamp.vercel.app';
}

function getCallbackUrl(req: NextRequest): string {
  if (process.env.GITHUB_REDIRECT_URI) {
    const configuredRedirect = process.env.GITHUB_REDIRECT_URI.trim();
    const isProd = process.env.NODE_ENV === 'production';
    if (!isProd || !configuredRedirect.includes('localhost')) {
      return configuredRedirect;
    }
  }
  return `${getBaseUrl(req)}/api/auth/github/callback`;
}

export async function GET(req: NextRequest) {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const baseUrl = getBaseUrl(req);

  if (!clientId) {
    return NextResponse.redirect(`${baseUrl}/login?error=github_not_configured`);
  }

  const state = crypto.randomBytes(24).toString('hex');
  const callbackUrl = getCallbackUrl(req);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl,
    scope: 'read:user user:email',
    state,
  });

  const response = NextResponse.redirect(
    `https://github.com/login/oauth/authorize?${params.toString()}`
  );

  response.cookies.set('codeforge_github_state', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 10 * 60,
    path: '/',
  });
  rememberReturnTo(req, response);

  return response;
}
