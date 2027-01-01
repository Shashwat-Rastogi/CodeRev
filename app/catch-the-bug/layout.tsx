import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Catch the Bug',
  description: 'The code looks right and passes the example, but it is wrong. Find the bad line and fix it.',
  alternates: { canonical: '/catch-the-bug' },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
