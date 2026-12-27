/**
 * Regression checks for attacks the app has to survive. Needs a seeded database.
 *
 *   npm run test:security
 */
import './load-env';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { POST as commentator } from '../app/api/ai/commentator/route';
import { POST as linkAccount } from '../app/api/auth/link/route';
import { POST as login } from '../app/api/auth/login/route';
import { POST as resetPassword } from '../app/api/auth/reset-password/route';
import { POST as sendCode } from '../app/api/auth/send-code/route';
import { POST as verifyCode } from '../app/api/auth/verify-code/route';
import { GET as compareProfiles } from '../app/api/leaderboard/[id]/route';
import { GET as readRoom, POST as updateRoom } from '../app/api/rooms/[code]/route';
import { POST as createRoom } from '../app/api/rooms/create/route';
import { hashPassword, hashVerificationCode, signToken, verifyPassword, verifyToken } from '../lib/auth';
import { prepareProgram } from '../lib/judge/harness';
import { maskSource } from '../lib/judge/source';
import { createPendingLink, linkOAuthIdentity, PENDING_LINK_COOKIE, readPendingLink } from '../lib/oauthAccount';
import { normalizeOutput } from '../lib/output';
import { prisma } from '../lib/prisma';
import { isEmailAddress } from '../lib/request';
import { safeLocalPath } from '../lib/safePath';
import { proxy } from '../proxy';

process.env.NEXT_PUBLIC_ENABLE_EMAIL_OTP = 'true';
const stamp = Date.now();
const ORIGIN = 'http://localhost:3000';

function request(path: string, options: { body?: unknown; token?: string; headers?: Record<string, string>; method?: string } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
    headers: {
      'content-type': 'application/json',
      // A fresh address each time, like an attacker with many machines.
      'x-forwarded-for': `203.0.113.${Math.floor(Math.random() * 250)}-${Math.random()}`,
      ...(options.token ? { cookie: `codeforge_session=${options.token}` } : {}),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

/** Submitted code and program output are untrusted, and one slow pattern stalls every other visitor. */
function hostileTextStaysFast() {
  const size = 100_000;
  const fill = (unit: string) => unit.repeat(Math.ceil(size / unit.length)).slice(0, size);
  const run = (language: string, code: string, input = 'x = 1') => () => prepareProgram(language, code, input, 'two-sum');
  const attacks: Record<string, () => unknown> = {
    'repeated throws clauses': run('java', `int f(int a) ${'throws a '.repeat(5_000)}!`),
    'pattern hidden in a Go import': run('go', `import "(a+)+"\nfunc f(a int) int {}\nvar ${'a'.repeat(5_000)}!`),
    'very long identifier': run('cpp', `${fill('a')}()()()`),
    'many calls': run('cpp', fill('a() ')),
    'blank padding': run('cpp', `a()${' '.repeat(size)}b()`),
    'unclosed comments': run('cpp', fill('/*')),
    'escaped quotes': run('python', fill('"\\')),
    'nested definitions': run('python', `${'def f(\n'.repeat(12_000)}${')'.repeat(12_000)}`),
    'Python blank lines': run('python', `def f(a):${'\n'.repeat(size)}`),
    'many parameters': run('javascript', `/** ${fill('@param {} ')} */ const f = function(${fill('a,')}){}`),
    'Go import block': run('go', `func f(a int) int {}\nimport (${fill('a')})`),
    'Java blank lines': run('java', `int f(int a){}${'\n'.repeat(size)}`),
    'quoted custom input': run('python', 'def f(a):\n pass', `['${"\\'".repeat(24_000)}`),
    'blank program output': () => normalizeOutput(`a${' '.repeat(65_000)}b`),
    'blank output lines': () => normalizeOutput(`a${'\n'.repeat(65_000)}b`),
    'endless email address': () => assert.equal(isEmailAddress(`a@${'.'.repeat(1_000_000)}@`), false),
  };
  for (const [name, attack] of Object.entries(attacks)) {
    const startedAt = performance.now();
    attack();
    const elapsed = performance.now() - startedAt;
    assert.ok(elapsed < 1_000, `${name} took ${Math.round(elapsed)} ms`);
  }
  assert.equal(maskSource('a /* ( */ "b)" // c\nd', 'c-like'), 'a                  \nd');
  assert.equal(maskSource('x = """a\nb""" # "\ny = \'(\'', 'python'), `x = ${' '.repeat(4)}\n${' '.repeat(8)}\ny = ${' '.repeat(3)}`);
  assert.equal(normalizeOutput('a  \nb \n'), 'a\nb');
  assert.equal(normalizeOutput('[ 1 , 2 ]'), '[1,2]');
}

function redirectsStayOnSite() {
  for (const path of ['//evil.com', '/\\evil.com', '/\t/evil.com', '/.//evil.com', 'https://evil.com', 'javascript:alert(1)', '', null]) {
    assert.equal(safeLocalPath(path, '/dashboard'), '/dashboard', `${path} must not be followed`);
  }
  assert.equal(safeLocalPath('/problems/two-sum?tab=1#code', '/dashboard'), '/problems/two-sum?tab=1#code');
}

function otherWebsitesCannotWrite() {
  const status = (headers: Record<string, string>, method = 'POST') =>
    proxy(request('/api/auth/login', { method, headers: { host: 'localhost:3000', ...headers } })).status;
  assert.equal(status({ 'sec-fetch-site': 'cross-site' }), 403);
  assert.equal(status({ 'sec-fetch-site': 'same-site' }), 403);
  assert.equal(status({ origin: 'https://evil.com' }), 403);
  assert.equal(status({ origin: 'null' }), 403);
  assert.equal(status({ 'sec-fetch-site': 'same-origin', origin: ORIGIN }), 200);
  assert.equal(status({ origin: ORIGIN }), 200);
  assert.equal(status({}), 200);
  assert.equal(status({ 'sec-fetch-site': 'cross-site' }, 'GET'), 200, 'returning from Google or GitHub still works');
}

async function codesAllowOneGuess(email: string) {
  const store = (purpose: string, code: string, extra = {}) => prisma.emailVerification.create({
    data: { email, purpose, code: hashVerificationCode(code), expiresAt: new Date(Date.now() + 60_000), ...extra },
  });

  await store('LOGIN', '123456');
  const guesses = ['000000', '000001', '000002', '000003', '000004'];
  await Promise.all(guesses.map((code) => verifyCode(request('/api/auth/verify-code', { body: { email, code, purpose: 'LOGIN' } }))));
  const late = await verifyCode(request('/api/auth/verify-code', { body: { email, code: '123456', purpose: 'LOGIN' } }));
  assert.equal(late.status, 400, 'a wrong guess uses the code up');

  await store('RESET_PASSWORD', '123456');
  const resets = await Promise.all(Array.from({ length: 5 }, () =>
    resetPassword(request('/api/auth/reset-password', { body: { email, code: '123456', newPassword: 'Replacement123!' } }))));
  assert.equal(resets.filter((response) => response.status === 200).length, 1, 'a reset code works once');

  // Somebody else asked for a code first, with a password only they know.
  const fresh = `security-signup-${stamp}@coderev.test`;
  await prisma.emailVerification.create({
    data: { email: fresh, purpose: 'SIGNUP', code: hashVerificationCode('654321'), name: 'Attacker', passwordHash: hashPassword('AttackerPass1!'), expiresAt: new Date(Date.now() + 60_000) },
  });
  const signup = await verifyCode(request('/api/auth/verify-code', { body: { email: fresh, code: '654321', purpose: 'SIGNUP', name: 'Owner', password: 'OwnerPass123!' } }));
  assert.equal(signup.status, 200);
  const created = await prisma.user.findUniqueOrThrow({ where: { email: fresh } });
  assert.equal(created.name, 'Owner');
  assert.ok(verifyPassword('OwnerPass123!', created.passwordHash) && !verifyPassword('AttackerPass1!', created.passwordHash));
}

async function inboxCannotBeFlooded() {
  const email = `security-inbox-${stamp}@coderev.test`;
  let last = 0;
  for (let attempt = 0; attempt < 9; attempt += 1) {
    last = (await sendCode(request('/api/auth/send-code', { body: { email, purpose: 'SIGNUP' } }))).status;
    await prisma.emailVerification.deleteMany({ where: { email } });
  }
  assert.equal(last, 429);
}

async function loginHidesWhichEmailsExist(email: string) {
  const time = async (address: string) => {
    const startedAt = performance.now();
    assert.equal((await login(request('/api/auth/login', { body: { email: address, password: 'WrongPass123!' } }))).status, 401);
    return performance.now() - startedAt;
  };
  await time(`nobody-warmup-${stamp}@coderev.test`);
  const known = await time(email);
  const unknown = await time(`nobody-${stamp}@coderev.test`);
  assert.ok(unknown > known / 3, `unknown account answered in ${unknown} ms, known in ${known} ms`);
}

async function firstOAuthLinkNeedsThePassword() {
  const link = (cookie: string, body: unknown) =>
    linkAccount(request('/api/auth/link', { body, headers: { cookie: `${PENDING_LINK_COOKIE}=${cookie}` } }));
  const register = (name: string) => prisma.user.create({
    data: { email: `security-${name}-${stamp}@coderev.test`, name, passwordHash: hashPassword('OriginalPass1!') },
  });
  const reload = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

  const owner = await register('owner');
  const google = { provider: 'google', providerId: `google-owner-${stamp}` } as const;
  assert.equal(await linkOAuthIdentity(owner, google), null, 'the provider alone does not open a password account');
  assert.deepEqual(await reload(owner.id), owner);

  const pending = createPendingLink(owner, google);
  const [payload, signature] = pending.split('.');
  const forged = Buffer.from(JSON.stringify({ ...readPendingLink(pending), accountId: 'someone-else' })).toString('base64url');
  assert.equal(readPendingLink(`${forged}.${signature}`), null);
  assert.equal(readPendingLink(signToken(owner)), null, 'a session is not a pending link');
  assert.equal(verifyToken(`oauth-link.${payload}.${signature}`), null, 'a pending link is not a session');

  assert.equal((await link('', { password: 'OriginalPass1!' })).status, 400);
  assert.equal((await link(pending, { password: 'WrongPass123!' })).status, 401);
  assert.equal((await link(pending, {})).status, 401);
  assert.deepEqual(await reload(owner.id), owner);
  assert.equal((await link(pending, { password: 'OriginalPass1!' })).status, 200);
  const linked = await reload(owner.id);
  assert.equal(linked.googleId, google.providerId);
  assert.equal(linked.passwordHash, owner.passwordHash, 'the owner keeps the password');
  assert.equal(linked.tokenVersion, owner.tokenVersion, 'the owner stays signed in elsewhere');
  assert.equal((await link(pending, { newPassword: 'ReplayedPass1!' })).status, 400, 'a pending link works once');

  const second = await linkOAuthIdentity(linked, { provider: 'github', providerId: `github-owner-${stamp}` });
  assert.equal(second?.passwordHash, owner.passwordHash, 'a second provider needs no password');

  // Somebody else opened the account with this address, so its real owner does not know the password.
  const planted = await register('planted');
  const rescue = createPendingLink(planted, { provider: 'github', providerId: `github-planted-${stamp}` });
  assert.equal((await link(rescue, { newPassword: 'short' })).status, 400);
  assert.equal((await link(rescue, { newPassword: 'RealOwnerPass1!' })).status, 200);
  const rescued = await reload(planted.id);
  assert.ok(verifyPassword('RealOwnerPass1!', rescued.passwordHash));
  assert.equal(rescued.tokenVersion, planted.tokenVersion + 1, 'the stranger is signed out');
}

async function strangersCannotSpendAiCredit(userIds: string[]) {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.FREEMODEL_API_KEY;
  let calls = 0;
  process.env.FREEMODEL_API_KEY = 'security-test-key';
  globalThis.fetch = (async () => { calls += 1; return Response.json({ choices: [{ message: { content: '{}' } }] }); }) as typeof fetch;
  try {
    const line = await commentator(request('/api/ai/commentator', { body: { roomCode: 'ARENA-1', eventType: 'TICK' } }));
    assert.equal(line.status, 200);
    const comparison = await compareProfiles(request(`/api/leaderboard/${userIds[0]}?compare=${userIds[1]}`), { params: Promise.resolve({ id: userIds[0] }) });
    assert.ok((await comparison.json()).comparison.summary);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.FREEMODEL_API_KEY = originalKey ?? '';
  }
}

async function battleProblemsStaySecretUntilStart(user: { id: string; email: string; name: string; role: string; tokenVersion: number }) {
  const token = signToken(user);
  const created = await (await createRoom(request('/api/rooms/create', { token, body: { mode: 'SQUAD', problemCount: 2 } }))).json();
  const context = { params: Promise.resolve({ code: created.roomCode as string }) };
  try {
    assert.equal(created.room.problemIds, '[]');
    const waiting = await (await readRoom(request(`/api/rooms/${created.roomCode}`, { token }), context)).json();
    assert.equal(waiting.problems.length, 0);
    assert.equal(waiting.room.problemIds, '[]');
    await updateRoom(request(`/api/rooms/${created.roomCode}`, { token, body: { action: 'START_BATTLE' } }), context);
    const started = await (await readRoom(request(`/api/rooms/${created.roomCode}`, { token }), context)).json();
    assert.equal(started.problems.length, 2);
  } finally {
    await prisma.customRoom.deleteMany({ where: { code: created.roomCode } });
  }
}

async function main() {
  hostileTextStaysFast();
  redirectsStayOnSite();
  otherWebsitesCannotWrite();
  try {
    const [user, other] = await Promise.all(['a', 'b'].map((name) => prisma.user.create({
      data: { email: `security-${name}-${stamp}@coderev.test`, name: `Security ${name}`, passwordHash: hashPassword('SecurityPass123!') },
    })));
    await battleProblemsStaySecretUntilStart(user);
    await strangersCannotSpendAiCredit([user.id, other.id]);
    await loginHidesWhichEmailsExist(user.email);
    await firstOAuthLinkNeedsThePassword();
    await inboxCannotBeFlooded();
    await codesAllowOneGuess(user.email);
  } finally {
    const mine = { startsWith: 'security-', endsWith: `-${stamp}@coderev.test` };
    const users = await prisma.user.findMany({ where: { email: mine }, select: { id: true } });
    await prisma.userProgress.deleteMany({ where: { userId: { in: users.map((user) => user.id) } } });
    await prisma.emailVerification.deleteMany({ where: { email: mine } });
    await prisma.user.deleteMany({ where: { email: mine } });
    await prisma.$disconnect();
  }
  console.log('Security verification passed.');
}

main().catch((error) => {
  console.error('Security verification failed:', error);
  process.exit(1);
});
