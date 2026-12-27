import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { visibleRoom } from '@/lib/battle';
import { requireUser } from '@/lib/auth';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const limitResponse = await rateLimitResponseAsync(req, 'room:join', 20, 60 * 1000, 'Too many room join requests. Please try again shortly.');
    if (limitResponse) return limitResponse;

    const auth = await requireUser(req);
    if (auth.error || !auth.user) {
      return auth.error || NextResponse.json({ error: 'Sign in to join a battle room.' }, { status: 401 });
    }
    const payload = { userId: auth.user.id, name: auth.user.name };

    const body = await readJsonObject(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'A room code is required' }, { status: 400 });
    }
    const { roomCode } = body as { roomCode?: unknown };

    if (typeof roomCode !== 'string' || !roomCode.trim() || roomCode.length > 32) {
      return NextResponse.json({ error: 'Room code is required' }, { status: 400 });
    }

    const cleanCode = roomCode.trim().toUpperCase();

    const room = await prisma.customRoom.findUnique({
      where: { code: cleanCode },
      include: { participants: true },
    });

    if (!room) {
      return NextResponse.json({ error: 'Battle room not found. Check the code and try again.' }, { status: 404 });
    }

    const userId = payload.userId;
    const finalUserName = payload.name;

    // Check if user is already in the room
    const alreadyParticipant = room.participants.find(p => p.userId === userId);
    if (alreadyParticipant) {
      return NextResponse.json({ success: true, roomCode: room.code, room: visibleRoom(room) });
    }

    if (room.status === 'FINISHED') {
      return NextResponse.json({ error: 'This battle has already finished.' }, { status: 409 });
    }
    if (room.mode === 'DUEL' && room.participants.length >= 2) {
      return NextResponse.json({ error: 'This duel already has two coders.' }, { status: 409 });
    }

    // Enforce 10 player max limit
    if (room.participants.length >= 10) {
      return NextResponse.json(
        { error: 'Room is full! Maximum limit of 10 friends has been reached.' },
        { status: 400 }
      );
    }

    // Add user as participant
    await prisma.roomParticipant.create({
      data: {
        roomId: room.id,
        userId,
        userName: finalUserName,
        score: 0,
        solved: 0,
      },
    });

    const updatedRoom = await prisma.customRoom.findUnique({
      where: { id: room.id },
      include: { participants: true },
    });

    return NextResponse.json({
      success: true,
      roomCode: room.code,
      participantUserId: userId,
      room: updatedRoom && visibleRoom(updatedRoom),
    });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    console.error('Error joining custom room:', error);
    return NextResponse.json({ error: 'Failed to join battle room' }, { status: 500 });
  }
}
