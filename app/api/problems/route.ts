import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { listProblems } from '@/lib/problemList';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const difficulty = searchParams.get('difficulty')?.toUpperCase();
  const topic = searchParams.get('topic') || undefined;
  const company = searchParams.get('company') || undefined;
  const search = searchParams.get('search')?.trim();
  const rawRequestedIds = (searchParams.get('ids') || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, 100);
  if (search && search.length > 160) {
    return NextResponse.json({ error: 'Search query exceeds the 160-character limit' }, { status: 413 });
  }
  if (topic && topic.length > 80) {
    return NextResponse.json({ error: 'Topic filter exceeds the 80-character limit' }, { status: 413 });
  }
  if (company && company.length > 80) {
    return NextResponse.json({ error: 'Company filter exceeds the 80-character limit' }, { status: 413 });
  }
  if (rawRequestedIds.some((id) => id.length > 64)) {
    return NextResponse.json({ error: 'Problem ID filter contains an oversized value' }, { status: 413 });
  }
  const requestedIds = rawRequestedIds;
  const solved = searchParams.get('solved');
  const session = getSessionFromRequest(request);
  const userId = session?.userId || null;
  const requestedPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const requestedLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
  const prioritizeVisualizers = searchParams.get('visualizedFirst') === 'true';
  const visualizedOnly = searchParams.get('visualized') === 'true';
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(100, requestedLimit)) : 20;

  return NextResponse.json(await listProblems({
    difficulty, topic, company, search, ids: requestedIds, solved, userId, page, limit, prioritizeVisualizers, visualizedOnly,
  }));
}
