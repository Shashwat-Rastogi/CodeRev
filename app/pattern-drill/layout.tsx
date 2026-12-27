import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pattern Drill',
  description:
    'Learn to recognise which technique a coding problem needs. Read the statement with no title, tags or difficulty, and name the pattern.',
  alternates: { canonical: '/pattern-drill' },
};

export default function PatternDrillLayout({ children }: { children: React.ReactNode }) {
  return children;
}
