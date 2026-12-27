import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCompanyDetail } from '@/lib/companyDetail';
import CompanyDetail from './CompanyDetail';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  // A database failure is not "missing": the page itself then shows the error screen.
  const detail = await getCompanyDetail(slug).catch(() => undefined);
  if (detail === null) {
    return { title: 'Company Not Found', alternates: { canonical: null }, robots: { index: false } };
  }

  const name = detail?.company.name || slug.charAt(0).toUpperCase() + slug.slice(1);
  return {
    title: `${name} Interview Questions`,
    description: `Practice ${name} coding interview questions in Python, C++, JavaScript, Java or Go, with the difficulty and topics of each one.`,
    alternates: { canonical: `/company/${slug.toLowerCase()}` },
  };
}

export default async function CompanyDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const detail = await getCompanyDetail(slug);
  if (!detail) notFound();
  return <CompanyDetail data={detail} />;
}
