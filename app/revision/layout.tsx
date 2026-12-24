import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Spaced Repetition Revision',
  description:
    'Review key DSA patterns, complexities, and past failure notes using adaptive spaced-repetition flashcards.',
};

export default function RevisionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
