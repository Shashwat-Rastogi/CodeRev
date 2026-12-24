import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In',
  description:
    'Sign in to CodeRev with your password, email verification code, or Google account.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
