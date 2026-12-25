import './load-env';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { prisma } from '../lib/prisma';
import { hashPassword, hashVerificationCode, signToken } from '../lib/auth';
import { POST as sendCodeHandler } from '../app/api/auth/send-code/route';
import { POST as verifyCodeHandler } from '../app/api/auth/verify-code/route';
import { POST as resetPasswordHandler } from '../app/api/auth/reset-password/route';
import { GET as getDashboardStats } from '../app/api/dashboard/stats/route';
import { GET as getRevision } from '../app/api/revision/route';

function req(url: string, method: string, body?: object, cookie?: string) {
  return new NextRequest(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: `codeforge_session=${cookie}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function run() {
  const prevOtpFlag = process.env.NEXT_PUBLIC_ENABLE_EMAIL_OTP;
  process.env.NEXT_PUBLIC_ENABLE_EMAIL_OTP = 'true';
  const ts = Date.now();
  const email = `phase1-${ts}@coderev.test`;
  const user = await prisma.user.create({
    data: {
      email,
      name: 'Phase1 Auth User',
      passwordHash: hashPassword('Phase1Pass123!'),
    },
  });

  try {
    const unknownResetRes = await sendCodeHandler(
      req('http://localhost:3000/api/auth/send-code', 'POST', {
        email: `nonexistent-${ts}@coderev.test`,
        purpose: 'RESET_PASSWORD',
      }),
    );
    assert.equal(unknownResetRes.status, 200, 'RESET_PASSWORD must not leak whether email exists');

    const expiredRecord = await prisma.emailVerification.create({
      data: {
        email,
        code: hashVerificationCode('123456'),
        purpose: 'LOGIN',
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const expiredRes = await verifyCodeHandler(
      req('http://localhost:3000/api/auth/verify-code', 'POST', {
        email,
        code: '123456',
        purpose: 'LOGIN',
      }),
    );
    assert.equal(expiredRes.status, 400, 'Expired OTP must be rejected');
    await prisma.emailVerification.deleteMany({ where: { id: expiredRecord.id } });

    await prisma.emailVerification.create({
      data: {
        email,
        code: hashVerificationCode('654321'),
        purpose: 'LOGIN',
        expiresAt: new Date(Date.now() + 600_000),
      },
    });
    const wrongAttempt = await verifyCodeHandler(
      req('http://localhost:3000/api/auth/verify-code', 'POST', {
        email,
        code: '000000',
        purpose: 'LOGIN',
      }),
    );
    assert.equal(wrongAttempt.status, 400);
    const replayAfterWrong = await verifyCodeHandler(
      req('http://localhost:3000/api/auth/verify-code', 'POST', {
        email,
        code: '654321',
        purpose: 'LOGIN',
      }),
    );
    assert.equal(replayAfterWrong.status, 400, 'Invalidated OTP must not succeed after wrong attempt');

    await prisma.emailVerification.create({
      data: {
        email,
        code: hashVerificationCode('112233'),
        purpose: 'RESET_PASSWORD',
        expiresAt: new Date(Date.now() + 600_000),
      },
    });
    const oldToken = signToken({ id: user.id, email: user.email, name: user.name, role: 'USER', tokenVersion: 0 });
    const resetRes = await resetPasswordHandler(
      req('http://localhost:3000/api/auth/reset-password', 'POST', {
        email,
        code: '112233',
        newPassword: 'NewStrongPassword123!',
      }),
    );
    assert.equal(resetRes.status, 200);

    const replayReset = await resetPasswordHandler(
      req('http://localhost:3000/api/auth/reset-password', 'POST', {
        email,
        code: '112233',
        newPassword: 'AnotherPassword123!',
      }),
    );
    assert.equal(replayReset.status, 400, 'Reset OTP must be single-use');

    const dashWithOldToken = await getDashboardStats(req('http://localhost:3000/api/dashboard/stats', 'GET', undefined, oldToken));
    const dashJson = await dashWithOldToken.json();
    assert.equal(dashJson.user?.name, 'Guest', 'Revoked tokenVersion must not read user dashboard');

    const revWithOldToken = await getRevision(req('http://localhost:3000/api/revision', 'GET', undefined, oldToken));
    const revJson = await revWithOldToken.json();
    assert.deepEqual(revJson.cards, [], 'Revoked tokenVersion must not read user revision cards');

    console.log('Phase 1 auth & OTP verification: ALL PASSED');
  } finally {
    process.env.NEXT_PUBLIC_ENABLE_EMAIL_OTP = prevOtpFlag;
    await prisma.emailVerification.deleteMany({ where: { email } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: user.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
