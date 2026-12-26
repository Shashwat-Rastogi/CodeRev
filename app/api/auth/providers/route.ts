import { NextResponse } from 'next/server';
import { isEmailOtpEnabled } from '@/lib/features';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    google: Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()),
    github: Boolean(process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()),
    emailOtp: isEmailOtpEnabled(),
  });
}
