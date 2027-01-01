import './load-env';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { GET as getProviders } from '../app/api/auth/providers/route';
import { GET as getGoogleAuth } from '../app/api/auth/google/route';
import { GET as getGoogleCallback } from '../app/api/auth/google/callback/route';

async function run() {
  const saved = {
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
    APP_URL: process.env.APP_URL,
  };

  try {
    // 1. Unconfigured environment
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    process.env.APP_URL = 'https://coderev-ten.vercel.app';

    const unconfProvidersRes = await getProviders();
    assert.equal(unconfProvidersRes.status, 200);
    const unconfProviders = await unconfProvidersRes.json();
    assert.equal(unconfProviders.google, false);

    const unconfRedirect = await getGoogleAuth(new NextRequest('https://coderev-ten.vercel.app/api/auth/google'));
    assert.equal(unconfRedirect.status, 307);
    assert.equal(
      unconfRedirect.headers.get('location'),
      'https://coderev-ten.vercel.app/login?error=google_not_configured',
    );
    console.log('  ✓ Unconfigured Google OAuth reports false and redirects cleanly');

    // 2. Configured environment
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
    process.env.GOOGLE_REDIRECT_URI = 'https://coderev-ten.vercel.app/api/auth/google/callback';

    const confProvidersRes = await getProviders();
    const confProviders = await confProvidersRes.json();
    assert.equal(confProviders.google, true);

    const confRedirect = await getGoogleAuth(new NextRequest('https://coderev-ten.vercel.app/api/auth/google'));
    assert.equal(confRedirect.status, 307);
    const location = confRedirect.headers.get('location') || '';
    assert.ok(location.startsWith('https://accounts.google.com/o/oauth2/v2/auth?'));
    assert.ok(location.includes('redirect_uri=https%3A%2F%2Fcoderev-ten.vercel.app%2Fapi%2Fauth%2Fgoogle%2Fcallback'));
    const setCookie = confRedirect.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('codeforge_google_state='));
    assert.ok(setCookie.toLowerCase().includes('httponly'));
    console.log('  ✓ Configured Google OAuth redirects to Google with HttpOnly state cookie');

    // 3. Callback CSRF state validation
    const missingState = await getGoogleCallback(
      new NextRequest('https://coderev-ten.vercel.app/api/auth/google/callback?code=abc&state=xyz'),
    );
    assert.equal(
      missingState.headers.get('location'),
      'https://coderev-ten.vercel.app/login?error=google_state_missing',
    );

    const badState = await getGoogleCallback(
      new NextRequest('https://coderev-ten.vercel.app/api/auth/google/callback?code=abc&state=xyz', {
        headers: { Cookie: 'codeforge_google_state=different' },
      }),
    );
    assert.equal(
      badState.headers.get('location'),
      'https://coderev-ten.vercel.app/login?error=google_state_invalid',
    );
    console.log('  ✓ Callback CSRF state validation verified');

    // 4. The page someone left to sign in survives the trip, and only a page on this site does.
    const start = async (next: string) => (await getGoogleAuth(new NextRequest(`https://coderev-ten.vercel.app/api/auth/google?next=${encodeURIComponent(next)}`)))
      .cookies.get('algolamp_return_to')?.value;
    assert.equal(await start('/problems/two-sum'), '/problems/two-sum');
    for (const hostile of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example']) {
      assert.ok(!(await start(hostile)), hostile);
    }
    const cancelled = await getGoogleCallback(new NextRequest('https://coderev-ten.vercel.app/api/auth/google/callback', {
      headers: { cookie: 'algolamp_return_to=%2Fproblems%2Ftwo-sum' },
    }));
    assert.equal(cancelled.headers.get('location'), 'https://coderev-ten.vercel.app/login?error=google_no_code&next=%2Fproblems%2Ftwo-sum');
    console.log('  ✓ Return page after sign-in verified');
  } finally {
    process.env.GOOGLE_CLIENT_ID = saved.GOOGLE_CLIENT_ID;
    process.env.GOOGLE_CLIENT_SECRET = saved.GOOGLE_CLIENT_SECRET;
    process.env.GOOGLE_REDIRECT_URI = saved.GOOGLE_REDIRECT_URI;
    process.env.APP_URL = saved.APP_URL;
  }

  console.log('Google OAuth Config & Security Suite: ALL PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
