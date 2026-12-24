import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contests & Battle Rooms',
  description:
    'Compete in timed rated programming contests or challenge peers in live coding battle rooms.',
};

export default function ContestsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
