import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: 'Contests & Battle Rooms', template: '%s | AlgoLume' },
  description:
    'Compete in timed rated programming contests or challenge peers in live coding battle rooms.',
  alternates: { canonical: '/contests' },
};

export default function ContestsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
