import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Account Deletion',
  description: 'Permanently delete your AlgoLamp account and associated practice data.',
  alternates: { canonical: '/account-deletion' },
};

export default function AccountDeletionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
