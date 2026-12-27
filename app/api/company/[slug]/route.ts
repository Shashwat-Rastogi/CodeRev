import { NextRequest, NextResponse } from 'next/server';
import { getCompanyDetail } from '@/lib/companyDetail';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const data = await getCompanyDetail(slug);

    if (!data) return NextResponse.json({ error: 'Company not found or has no mapped problems' }, { status: 404 });
    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error('Error in /api/company/[slug]:', error);
    return NextResponse.json(
      { error: 'Failed to fetch company detail' },
      { status: 500 }
    );
  }
}
