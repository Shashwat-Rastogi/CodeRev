import { NextRequest, NextResponse } from 'next/server';
import { getProblemDetail } from '@/lib/problemDetail';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const includeEditorial = searchParams.get('includeEditorial') === 'true';

  try {
    const problem = await getProblemDetail(id, includeEditorial);
    if (problem) return NextResponse.json(problem);
  } catch {
    return NextResponse.json({ error: 'Problem could not be loaded right now' }, { status: 503 });
  }

  return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
}
