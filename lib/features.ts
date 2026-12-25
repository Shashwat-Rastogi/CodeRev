export function isEmailOtpEnabled(): boolean {
  const flag = process.env.NEXT_PUBLIC_ENABLE_EMAIL_OTP?.trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}
