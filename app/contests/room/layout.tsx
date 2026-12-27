import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Battle Room',
  alternates: { canonical: null },
  robots: { index: false, follow: true },
};

export default function BattleRoomLayout({ children }: { children: React.ReactNode }) {
  return children;
}
