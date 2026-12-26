import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { finalizeContestRatings } from '@/lib/contestRatings';
import { getContestStandings } from '@/lib/contestStandings';
import { getRatingTier, RatingTier } from '@/lib/rating';
import { avatarFor } from '@/lib/avatar';

export const dynamic = 'force-dynamic';

export interface ScoreboardParticipant {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  rating: number;
  ratingTier: RatingTier;
  totalScore: number;
  penaltyTime: number; // in minutes
  problemScores: Record<string, { points: number; timeMinutes: number; attempts: number }>;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: contestId } = await params;

    const contest = await prisma.contest.findUnique({
      where: { id: contestId },
      select: { id: true, isRated: true, startTime: true, endTime: true, status: true },
    });
    if (!contest) {
      return NextResponse.json({ error: 'Contest not found' }, { status: 404 });
    }

    await finalizeContestRatings(contest);

    const standings = await getContestStandings(prisma, contest);
    const latestRatings = await prisma.userRating.findMany({
      where: { userId: { in: standings.map((standing) => standing.userId) } },
      orderBy: { timestamp: 'desc' },
      distinct: ['userId'],
      select: { userId: true, rating: true },
    });
    const ratings = new Map(latestRatings.map((entry) => [entry.userId, entry.rating]));

    const leaderboard: ScoreboardParticipant[] = standings.map((standing, index) => {
      const rating = standing.newRating || ratings.get(standing.userId) || 0;
      return {
        rank: index + 1,
        userId: standing.userId,
        name: standing.name,
        avatar: avatarFor(standing.name),
        rating,
        ratingTier: getRatingTier(rating),
        totalScore: standing.score,
        penaltyTime: standing.penaltyMinutes,
        problemScores: standing.problemScores,
      };
    });

    return NextResponse.json({ leaderboard });
  } catch (error: unknown) {
    console.error('Error fetching contest leaderboard:', error);
    return NextResponse.json(
      { error: 'Failed to fetch contest leaderboard' },
      { status: 500 }
    );
  }
}
