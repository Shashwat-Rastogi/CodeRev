import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Account Deletion',
  description: 'Permanently delete your CodeRev account and associated practice data.',
};

export default function AccountDeletionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
