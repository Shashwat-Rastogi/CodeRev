import { NextResponse } from 'next/server';
import { getCompanyDirectory } from '@/lib/companyDirectory';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ companies: await getCompanyDirectory() });
}
