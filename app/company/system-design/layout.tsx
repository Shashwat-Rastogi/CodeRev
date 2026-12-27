import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'System Design Practice',
  description:
    'Practice system design interview questions and get structured feedback on your architecture.',
  alternates: { canonical: '/company/system-design' },
};

export default function SystemDesignLayout({ children }: { children: React.ReactNode }) {
  return children;
}
