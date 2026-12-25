import assert from 'node:assert/strict';
import { validateStartupEnv } from '../lib/env';

const missingAll = validateStartupEnv({
  env: { NODE_ENV: 'development' },
  strict: false,
});
assert.equal(missingAll.valid, false);
assert.ok(missingAll.errors.some((e) => e.includes('DATABASE_URL')));

assert.throws(
  () =>
    validateStartupEnv({
      env: {
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/coderev',
        JWT_SECRET: 'replace-with-a-long-random-secret',
      },
      strict: true,
    }),
  /Startup environment validation failed/,
);

const validProd = validateStartupEnv({
  env: {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@ep-cool.us-east-1.aws.neon.tech/coderev?sslmode=require',
    JWT_SECRET: 'a-very-long-random-production-secret-at-least-32-chars',
    APP_URL: 'https://coderev.example.com',
    RESEND_API_KEY: 're_live_123456',
    RESEND_FROM_EMAIL: 'CodeRev <auth@coderev.example.com>',
    UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'upstash-token',
    JUDGE0_API_URL: 'https://judge0-ce.p.rapidapi.com/submissions?wait=true',
    GEMINI_API_KEY: 'AIzaSyTestKey',
  },
  strict: true,
});
assert.equal(validProd.valid, true);
assert.equal(validProd.errors.length, 0);
assert.equal(validProd.warnings.length, 0);

const buildPhaseSkipped = validateStartupEnv({
  env: {
    NODE_ENV: 'production',
    NEXT_PHASE: 'phase-production-build',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/coderev',
  },
});
assert.equal(buildPhaseSkipped.valid, true);

const validProdWithoutOtp = validateStartupEnv({
  env: {
    NODE_ENV: 'production',
    NEXT_PUBLIC_ENABLE_EMAIL_OTP: 'false',
    DATABASE_URL: 'postgresql://user:pass@ep-cool.us-east-1.aws.neon.tech/coderev?sslmode=require',
    JWT_SECRET: 'a-very-long-random-production-secret-at-least-32-chars',
    APP_URL: 'https://coderev-ten.vercel.app',
    UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'upstash-token',
    JUDGE0_API_URL: 'https://api.onlinecompiler.io/api/judge0/submissions?wait=true',
    GEMINI_API_KEY: 'AIzaSyTestKey',
  },
  strict: true,
});
assert.equal(validProdWithoutOtp.valid, true);

console.log('Startup env validation tests passed.');
