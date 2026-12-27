import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Profile',
  // Profiles show a real person's name and activity, so they stay out of search results.
  alternates: { canonical: null },
  robots: { index: false, follow: true },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
