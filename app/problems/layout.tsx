import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: 'Problems', template: '%s | AlgoLamp' },
  description:
    'Browse curated data structures and algorithms problems, filter by difficulty and topic, and run code in 5 languages.',
  alternates: {
    canonical: '/problems',
  },
};

export default function ProblemsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
