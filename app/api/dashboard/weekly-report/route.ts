import { NextRequest, NextResponse } from 'next/server';
import { callFreeModelJSON, MODELS } from '@/lib/freemodel';
import { prisma } from '@/lib/prisma';
import { activeStreak, UNJUDGED_STATUSES } from '@/lib/progress';
import { getActiveSession } from '@/lib/auth';
import { checkDailyQuota } from '@/lib/quota';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { buildWeeklyReport, type TopicWeek, type WeekActivity, type WeeklyReportResponse } from '@/lib/weeklyReport';

export const dynamic = 'force-dynamic';

function parseTags(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

const isTextList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string');

export async function GET(req: NextRequest) {
  try {
    const limitResponse = await rateLimitResponseAsync(
      req,
      'dashboard:weekly-report',
      8,
      60 * 1000,
      'Weekly report refresh rate limit reached. Please try again shortly.',
    );
    if (limitResponse) return limitResponse;

    const session = await getActiveSession(req);
    if (!session?.userId) {
      return NextResponse.json({ error: 'Sign in to see your weekly insights.' }, { status: 401 });
    }

    const userId = session.userId;
    const now = new Date();
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const [user, progress, latestRating, submissions, dueCards] = await prisma.$transaction([
      prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
      prisma.userProgress.findUnique({ where: { userId } }),
      prisma.userRating.findFirst({ where: { userId }, orderBy: { timestamp: 'desc' }, select: { rating: true } }),
      prisma.submission.findMany({
        where: { userId, createdAt: { gte: weekStart }, status: { notIn: UNJUDGED_STATUSES } },
        select: { status: true, problemId: true, problem: { select: { topicTags: true } } },
      }),
      prisma.revisionCard.count({ where: { userId, dueDate: { lte: now } } }),
    ]);

    const topics = new Map<string, TopicWeek>();
    for (const submission of submissions) {
      const topic = parseTags(submission.problem.topicTags)[0] ?? 'General';
      const entry = topics.get(topic) ?? { topic, attempts: 0, accepted: 0 };
      entry.attempts += 1;
      if (submission.status === 'Accepted') entry.accepted += 1;
      topics.set(topic, entry);
    }
    const accepted = submissions.filter((submission) => submission.status === 'Accepted');
    const week: WeekActivity = {
      userName: user?.name || 'Coder',
      submissions: submissions.length,
      accepted: accepted.length,
      solvedProblems: new Set(accepted.map((submission) => submission.problemId)).size,
      streak: activeStreak(progress),
      dueCards,
      topics: [...topics.values()],
    };
    const report = buildWeeklyReport(week);
    // There is nothing for the coach to interpret in an empty week.
    if (week.submissions === 0 || !(await checkDailyQuota(req, 'ai-weekly', 30)).allowed) return NextResponse.json(report);

    const systemInstruction = `You are a coding practice coach. Write short weekly feedback using ONLY the numbers supplied.
Never mention a topic, habit, speed or result that is not in the data, and never predict a rating change.

Return ONLY valid JSON matching this schema:
{
  "summary": "1-2 sentence summary of this week",
  "strengths": ["1-3 things the data shows going well"],
  "focusAreas": ["1-3 topics from the data that need work"],
  "recommendations": ["2-3 concrete next steps"]
}`;

    const coached = await callFreeModelJSON<Partial<WeeklyReportResponse>>({
      model: MODELS.FAST,
      systemInstruction,
      userInstruction: JSON.stringify({ ...week, rating: latestRating?.rating ?? 'unrated' }),
      temperature: 0.4,
      timeoutMs: 5000,
      fallbackJson: report,
    });

    return NextResponse.json({
      summary: typeof coached.summary === 'string' && coached.summary ? coached.summary : report.summary,
      strengths: isTextList(coached.strengths) ? coached.strengths : report.strengths,
      focusAreas: isTextList(coached.focusAreas) ? coached.focusAreas : report.focusAreas,
      recommendations: isTextList(coached.recommendations) ? coached.recommendations : report.recommendations,
    } satisfies WeeklyReportResponse);
  } catch (error: unknown) {
    console.error('Error in /api/dashboard/weekly-report:', error);
    return NextResponse.json(
      { error: 'Failed to generate weekly report' },
      { status: 500 }
    );
  }
}
