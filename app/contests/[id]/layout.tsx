import type { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: 'Contest', alternates: { canonical: `/contests/${id}` } };
}

export default function ContestLayout({ children }: { children: React.ReactNode }) {
  return children;
}
