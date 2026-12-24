import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Leaderboard',
  description:
    'Track top competitive programmers, contest ratings, solved problem counts, and head-to-head profiles.',
};

export default function LeaderboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
