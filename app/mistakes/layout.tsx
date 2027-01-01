import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'My Mistakes',
  description: 'See the coding mistakes you keep repeating and practise the ones that cost you most.',
  alternates: { canonical: '/mistakes' },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
