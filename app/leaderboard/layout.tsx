import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: 'Leaderboard', template: '%s | AlgoLume' },
  description:
    'Track top competitive programmers, contest ratings, solved problem counts, and head-to-head profiles.',
  alternates: { canonical: '/leaderboard' },
};

export default function LeaderboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
