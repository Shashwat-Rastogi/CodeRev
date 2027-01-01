import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { askForPassword, linkOAuthIdentity, type OAuthIdentity } from '@/lib/oauthAccount';
import { forgetReturnTo, returnToSuffix, takeReturnTo } from '@/lib/returnTo';
import { hashPassword, setSessionCookie, signToken } from '@/lib/auth';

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
  const requestUrl = new URL(req.url);
  const code = requestUrl.searchParams.get('code');
  const state = requestUrl.searchParams.get('state');
  const savedState = req.cookies.get('codeforge_github_state')?.value;

  const baseUrl = getBaseUrl(req);
  const failure = (reason: string) =>
    NextResponse.redirect(`${baseUrl}/login?error=${encodeURIComponent(reason)}${returnToSuffix(req)}`);

  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return failure('github_not_configured');
  }

  if (!code) {
    return failure('github_no_code');
  }

  if (!savedState || !state) {
    return failure('github_state_missing');
  }

  try {
    if (
      state.length !== savedState.length ||
      !crypto.timingSafeEqual(Buffer.from(state), Buffer.from(savedState))
    ) {
      return failure('github_state_invalid');
    }
  } catch {
    return failure('github_state_invalid');
  }

  const callbackUrl = getCallbackUrl(req);

  try {
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: callbackUrl,
      }),
    });

    if (!tokenResponse.ok) {
      return failure('github_token_exchange_failed');
    }

    const tokens = (await tokenResponse.json()) as { access_token?: string; error?: string };
    if (!tokens.access_token) {
      return failure('github_missing_access_token');
    }

    const apiHeaders = {
      Authorization: `Bearer ${tokens.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'AlgoLamp',
    };

    const [profileResponse, emailsResponse] = await Promise.all([
      fetch('https://api.github.com/user', {
        headers: apiHeaders,
        signal: AbortSignal.timeout(10_000),
      }),
      fetch('https://api.github.com/user/emails', {
        headers: apiHeaders,
        signal: AbortSignal.timeout(10_000),
      }),
    ]);

    if (!profileResponse.ok) {
      return failure('github_profile_failed');
    }

    const profile = (await profileResponse.json()) as {
      id?: number;
      login?: string;
      name?: string | null;
      email?: string | null;
    };

    if (!profile.id) {
      return failure('github_missing_profile');
    }

    let verifiedEmail = '';
    if (emailsResponse.ok) {
      const emails = (await emailsResponse.json()) as Array<{
        email?: string;
        primary?: boolean;
        verified?: boolean;
      }>;
      const primaryVerified = emails.find((item) => item.primary && item.verified && item.email);
      const anyVerified = emails.find((item) => item.verified && item.email);
      verifiedEmail = (primaryVerified?.email || anyVerified?.email || '').trim().toLowerCase();
    }

    if (!verifiedEmail) {
      return failure('github_email_not_verified');
    }

    const githubId = String(profile.id);
    const displayName = (profile.name || profile.login || verifiedEmail.split('@')[0]).slice(0, 80);

    let user = await prisma.user.findUnique({ where: { githubId } });

    if (!user) {
      const existing = await prisma.user.findUnique({ where: { email: verifiedEmail } });
      if (existing) {
        const identity: OAuthIdentity = { provider: 'github', providerId: githubId };
        user = await linkOAuthIdentity(existing, identity);
        if (!user) return askForPassword(baseUrl, existing, identity, takeReturnTo(req));
      } else {
        user = await prisma.$transaction(async (tx) => {
          const created = await tx.user.create({
            data: {
              email: verifiedEmail,
              name: displayName,
              githubId,
              passwordHash: hashPassword(crypto.randomUUID()),
              role: 'USER',
            },
          });
          await tx.userProgress.create({ data: { userId: created.id } });
          return created;
        });
      }
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    const response = NextResponse.redirect(`${baseUrl}${takeReturnTo(req)}`);
    response.cookies.delete('codeforge_github_state');
    forgetReturnTo(response);
    return setSessionCookie(response, token);
  } catch (error: unknown) {
    console.error('GitHub OAuth callback failed:', error);
    return failure('github_login_failed');
  }
}
