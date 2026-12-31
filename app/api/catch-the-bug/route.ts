import { NextRequest, NextResponse } from 'next/server';
import { applyFix, BUG_KINDS, BugKind, bugLine, BUGS, findBug, isBugLanguage, publicBug } from '@/lib/bugHunt';
import { logger } from '@/lib/logger';
import { outputsEquivalent } from '@/lib/output';
import { executeCode } from '@/lib/piston';
import { dailyQuotaResponse } from '@/lib/quota';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';
import { isInfrastructureFailureVerdict } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ROUND_LENGTH = 5;

/** One round of buggy programs, starting with the kind asked for. */
export async function GET(request: NextRequest) {
  const limited = await rateLimitResponseAsync(request, 'catch-the-bug:read', 60, 60_000);
  if (limited) return limited;
  const kind = new URL(request.url).searchParams.get('kind') as BugKind | null;
  const wanted = kind && BUG_KINDS.includes(kind) ? kind : null;
  const round = BUGS
    .map((bug) => ({ bug, order: (bug.kind === wanted ? -1 : 0) + Math.random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, ROUND_LENGTH);
  return NextResponse.json({ bugs: round.map(({ bug }) => publicBug(bug)) }, { headers: { 'Cache-Control': 'no-store' } });
}

/** `line` checks a guess, `fix` runs a repaired line, and `reveal` gives the answer. */
export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimitResponseAsync(request, 'catch-the-bug:check', 20, 60_000, 'Slow down a little, then try again.');
    if (limited) return limited;
    const { id, language, line, fix, reveal } = await readJsonObject(request);
    const bug = findBug(id);
    if (!bug || !isBugLanguage(language)) return NextResponse.json({ error: 'Unknown bug or language' }, { status: 400 });
    const answer = { line: bugLine(bug, language), right: bug.versions[language].right, why: bug.why };

    if (reveal === true) return NextResponse.json({ answer });
    if (Number.isInteger(line)) return NextResponse.json({ correct: line === answer.line });
    if (typeof fix !== 'string' || !fix.trim() || fix.length > 500) {
      return NextResponse.json({ error: 'Type a fix of at most 500 characters.' }, { status: 400 });
    }

    const quota = await dailyQuotaResponse(request, 'catch-the-bug', 60, 'You have checked a lot of fixes today. Come back tomorrow.');
    if (quota) return quota;
    const code = applyFix(bug, language, fix);
    for (const test of [...bug.tests, bug.example]) {
      const result = await executeCode(language, code, test.input, bug.id);
      if (result.infrastructureError || isInfrastructureFailureVerdict(result.verdict)) {
        return NextResponse.json({ error: 'The code judge is busy. Please try again in a minute.' }, { status: 503 });
      }
      if (result.verdict !== 'Accepted' || !outputsEquivalent(result.stdout, test.output, { slug: bug.id, statement: '' })) {
        const got = result.verdict === 'Accepted' ? result.stdout.trim() : result.stderr.trim().slice(-600) || result.verdict;
        return NextResponse.json({ fixed: false, failure: { input: test.input, expected: test.output, got } });
      }
    }
    return NextResponse.json({ fixed: true, answer });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    logger.error('catch_the_bug.failed', { error });
    return NextResponse.json({ error: 'That did not work. Please try again.' }, { status: 500 });
  }
}
