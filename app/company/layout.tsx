import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: 'Company Prep', template: '%s | AlgoLamp' },
  description:
    'Practice company-specific coding interview questions and system design challenges tagged by frequency and difficulty.',
  alternates: {
    canonical: '/company',
  },
};

export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
