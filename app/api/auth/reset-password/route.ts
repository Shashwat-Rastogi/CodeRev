import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, setSessionCookie, signToken, verifyVerificationCode } from '@/lib/auth';
import { checkRateLimitAsync } from '@/lib/rateLimit';
import { isEmailOtpEnabled } from '@/lib/features';
import { invalidRequestResponse, isEmailAddress, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isEmailOtpEnabled()) {
    return NextResponse.json(
      { error: 'Email password reset is currently disabled. Please sign in with GitHub or Google.' },
      { status: 403 },
    );
  }
  try {
    const requestLimit = await checkRateLimitAsync(req, 'auth:reset-password', 8, 15 * 60 * 1000);
    if (!requestLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many password reset attempts. Please try again later.', retryAfter: requestLimit.retryAfter },
        { status: 429, headers: { 'Retry-After': String(requestLimit.retryAfter) } },
      );
    }
    const body = await readJsonObject(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'A valid password reset request is required' }, { status: 400 });
    }
    const { email, code, newPassword } = body;

    if (typeof email !== 'string' || typeof code !== 'string' || typeof newPassword !== 'string') {
      return NextResponse.json(
        { error: 'Email, verification code, and new password are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();

    if (!isEmailAddress(cleanEmail)) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }

    if (!/^\d{6}$/.test(cleanCode)) {
      return NextResponse.json({ error: 'Please enter a valid 6-digit verification code' }, { status: 400 });
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json(
        { error: 'New password must be between 8 and 128 characters long' },
        { status: 400 }
      );
    }

    // Verify the active reset OTP against its HMAC digest. Legacy plaintext
    // records remain compatible until they naturally expire.
    const verification = await prisma.emailVerification.findFirst({
      where: {
        email: cleanEmail,
        purpose: 'RESET_PASSWORD',
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Take the code out of the database before checking it. Only one request can remove the
    // row, so each code allows exactly one guess even when many arrive at the same moment.
    const taken = verification
      ? await prisma.emailVerification.deleteMany({ where: { id: verification.id } })
      : { count: 0 };
    const codeMatches = verification && taken.count === 1 && (
      verifyVerificationCode(cleanCode, verification.code) ||
      // Legacy records created before hashed OTP storage are short plaintext codes.
      (verification.code.length === 6 && verification.code === cleanCode)
    );

    if (!verification || !codeMatches) {
      return NextResponse.json(
        { error: 'Invalid or expired password reset code. Please request a new code.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!user) {
      return NextResponse.json({ error: 'No account found with this email address' }, { status: 404 });
    }

    const passwordHash = hashPassword(newPassword);
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });

    await prisma.emailVerification.deleteMany({ where: { email: cleanEmail, purpose: 'RESET_PASSWORD' } });

    const token = signToken({
      id: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      role: updatedUser.role,
      tokenVersion: updatedUser.tokenVersion,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Password reset successfully',
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
      },
    });

    return setSessionCookie(response, token);
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    console.error('Error in /api/auth/reset-password:', error);
    return NextResponse.json(
      { error: 'Password reset is temporarily unavailable. Please try again shortly.' },
      { status: 500 }
    );
  }
}
