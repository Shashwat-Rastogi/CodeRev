import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getActiveSession, requireUser } from '@/lib/auth';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { advanceBot, BOT_USER_ID, parseProblemIds, scoreBattle, visibleRoom } from '@/lib/battle';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const limitResponse = await rateLimitResponseAsync(req, 'room:read', 40, 60 * 1000, 'Battle room polling is temporarily rate limited. Please try again shortly.');
    if (limitResponse) return limitResponse;

    const session = await getActiveSession(req);
    if (!session?.userId) {
      return NextResponse.json({ error: 'Sign in to view a battle room.' }, { status: 401 });
    }
    const { code: rawCode } = await params;
    const code = rawCode.trim().toUpperCase();

    const loadRoom = () => prisma.customRoom.findUnique({
      where: { code },
      include: {
        participants: {
          orderBy: [{ score: 'desc' }, { solved: 'desc' }, { joinedAt: 'asc' }],
        },
      },
    });
    let room = await loadRoom();

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (!room.participants.some((participant) => participant.userId === session.userId)) {
      return NextResponse.json({ error: 'Join this battle room before viewing its contents.' }, { status: 403 });
    }

    if (room.status === 'IN_PROGRESS' && room.participants.some((participant) => participant.userId === BOT_USER_ID)) {
      if (await advanceBot(prisma, room)) room = (await loadRoom()) ?? room;
    }

    if (room.status === 'IN_PROGRESS' && room.startedAt) {
      const deadline = room.startedAt.getTime() + room.durationSeconds * 1000;
      if (Date.now() >= deadline) {
        await prisma.customRoom.updateMany({
          where: { id: room.id, status: 'IN_PROGRESS' },
          data: { status: 'FINISHED', endedAt: new Date() },
        });
        room.status = 'FINISHED';
        room.endedAt = new Date();
      }
    }

    const problemIds = parseProblemIds(visibleRoom(room));
    const problems = await prisma.problem.findMany({
      where: { id: { in: problemIds } },
      select: {
        id: true,
        title: true,
        slug: true,
        difficulty: true,
        statement: true,
        constraints: true,
        inputFormat: true,
        outputFormat: true,
        topicTags: true,
        testCases: {
          where: { isSample: true },
          select: { id: true, input: true, expectedOutput: true, isSample: true },
        },
        codeTemplates: true,
      },
    });

    const { solvedIds } = room.startedAt
      ? await scoreBattle(prisma, room, session.userId)
      : { solvedIds: [] };
    problems.sort((a, b) => problemIds.indexOf(a.id) - problemIds.indexOf(b.id));

    return NextResponse.json({
      room: visibleRoom(room),
      problems,
      solvedProblemIds: solvedIds,
    });
  } catch (error: unknown) {
    console.error('Error fetching custom room:', error);
    return NextResponse.json({ error: 'Failed to fetch battle room' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const limitResponse = await rateLimitResponseAsync(req, 'room:mutate', 60, 60 * 1000, 'Too many battle room updates. Please try again shortly.');
    if (limitResponse) return limitResponse;

    const { code: rawCode } = await params;
    const code = rawCode.trim().toUpperCase();
    const body = await readJsonObject(req);
    const { action, progress = 'CODING', problemId } = body;
    const auth = await requireUser(req);
    if (auth.error || !auth.user) {
      return auth.error || NextResponse.json({ error: 'Sign in to use battle rooms.' }, { status: 401 });
    }
    const userId = auth.user.id;

    const room = await prisma.customRoom.findUnique({
      where: { code },
      include: { participants: true },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const currentParticipant = room.participants.find((participant) => participant.userId === userId);
    const hostParticipant = [...room.participants].sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())[0];
    const isHost = currentParticipant?.userId === hostParticipant?.userId;

    if (action === 'START_BATTLE') {
      if (!currentParticipant) {
        return NextResponse.json({ error: 'Join the room before starting the battle.' }, { status: 403 });
      }
      if (!isHost) {
        return NextResponse.json({ error: 'Only the room host can start the battle.' }, { status: 403 });
      }
      if (room.status !== 'WAITING') {
        return NextResponse.json({ error: 'This battle has already started.' }, { status: 409 });
      }
      if (room.mode === 'DUEL' && room.participants.length < 2) {
        return NextResponse.json({ error: 'A duel starts when both coders are in the room.' }, { status: 400 });
      }
      const updated = await prisma.customRoom.update({
        where: { id: room.id },
        data: { status: 'IN_PROGRESS', startedAt: new Date(), endedAt: null, winnerId: null },
        include: { participants: { orderBy: { score: 'desc' } } },
      });
      return NextResponse.json({ success: true, room: updated, deadline: updated.startedAt ? updated.startedAt.getTime() + updated.durationSeconds * 1000 : null });
    }

    if (action === 'LEAVE_ROOM') {
      const participant = await prisma.roomParticipant.findUnique({
        where: { roomId_userId: { roomId: room.id, userId } },
      });

      if (participant) {
        await prisma.roomParticipant.delete({
          where: { id: participant.id },
        });
      }

      const remaining = room.participants.filter((p) => p.userId !== userId && p.userId !== BOT_USER_ID);
      if (remaining.length === 0) {
        // Delete room if no participants left
        await prisma.customRoom.delete({ where: { id: room.id } });
      } else if (isHost) {
        // Reassign host
        const nextHost = [...remaining].sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())[0];
        await prisma.customRoom.update({
          where: { id: room.id },
          data: { hostName: nextHost.userName },
        });
      }

      return NextResponse.json({ success: true, left: true });
    }

    if (action === 'CLOSE_ROOM') {
      if (!currentParticipant) {
        return NextResponse.json({ error: 'Join the room before closing the room.' }, { status: 403 });
      }
      if (!isHost) {
        return NextResponse.json({ error: 'Only the room host can close the room.' }, { status: 403 });
      }
      if (room.status === 'WAITING') {
        await prisma.customRoom.delete({ where: { id: room.id } });
        return NextResponse.json({ success: true, closed: true, deleted: true });
      } else {
        const updated = await prisma.customRoom.update({
          where: { id: room.id },
          data: { status: 'FINISHED', endedAt: new Date() },
          include: { participants: true },
        });
        return NextResponse.json({ success: true, closed: true, room: updated });
      }
    }

    if (action === 'UPDATE_PROGRESS') {
      if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });
      const allowed = ['WAITING', 'CODING', 'SUBMITTED', 'SOLVED'];
      const nextProgress = allowed.includes(progress) ? progress : 'CODING';
      const participant = await prisma.roomParticipant.findUnique({ where: { roomId_userId: { roomId: room.id, userId } } });
      if (!participant) return NextResponse.json({ error: 'Join the room before updating progress.' }, { status: 403 });
      const updated = await prisma.roomParticipant.update({
        where: { id: participant.id },
        data: { progress: nextProgress },
      });
      return NextResponse.json({ success: true, participant: updated });
    }

    if (action === 'SCORE_POINTS') {
      if (!userId) {
        return NextResponse.json({ error: 'userId required' }, { status: 400 });
      }

      const participant = await prisma.roomParticipant.findUnique({ where: { roomId_userId: { roomId: room.id, userId } } });

      if (!participant) {
        return NextResponse.json({ error: 'Join the room before submitting a battle result.' }, { status: 403 });
      } else {
        if (typeof problemId !== 'string') {
          return NextResponse.json({ error: 'problemId is required when recording a battle result.' }, { status: 400 });
        }
        const roomProblemIds = parseProblemIds(room);
        if (!roomProblemIds.includes(problemId)) {
          return NextResponse.json({ error: 'That problem is not part of this battle room.' }, { status: 400 });
        }
        if (room.status !== 'IN_PROGRESS') {
          return NextResponse.json({ success: false, finished: true, room }, { status: 409 });
        }
        if (room.startedAt && Date.now() >= room.startedAt.getTime() + room.durationSeconds * 1000) {
          const finishedRoom = await prisma.customRoom.update({
            where: { id: room.id },
            data: { status: 'FINISHED', endedAt: new Date() },
            include: { participants: true },
          });
          return NextResponse.json({ success: false, finished: true, room: finishedRoom }, { status: 409 });
        }
        const result = await scoreBattle(prisma, room, userId);
        if (!result.solvedIds.includes(problemId)) {
          return NextResponse.json({ error: 'Submit an accepted solution before recording battle points.' }, { status: 403 });
        }
        if (result.solvedIds.length <= participant.solved) {
          return NextResponse.json({ error: 'This solution has already been counted.' }, { status: 409 });
        }
        await prisma.$transaction(async (tx) => {
          const acceptedAt = new Date();
          if (room.mode === 'DUEL') {
            // Only one player can end a duel, even when both submit at the same moment.
            const won = await tx.customRoom.updateMany({
              where: { id: room.id, status: 'IN_PROGRESS' },
              data: { status: 'FINISHED', endedAt: acceptedAt, winnerId: userId },
            });
            if (won.count === 0) return;
          }
          await tx.roomParticipant.update({
            where: { id: participant.id },
            data: {
              score: result.score,
              solved: result.solvedIds.length,
              progress: result.solvedIds.length === result.total ? 'SOLVED' : 'CODING',
              acceptedAt,
            },
          });
        });
      }

      const updatedRoom = await prisma.customRoom.findUnique({
        where: { id: room.id },
        include: {
          participants: {
            orderBy: [{ score: 'desc' }, { solved: 'desc' }],
          },
        },
      });

      return NextResponse.json({ success: true, room: updatedRoom, finished: updatedRoom?.status === 'FINISHED', winnerId: updatedRoom?.winnerId || null });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    console.error('Error updating battle room:', error);
    return NextResponse.json({ error: 'Failed to update battle room' }, { status: 500 });
  }
}
