import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { finishDefense, isMissingTable, isRightPrediction, JudgeUnavailableError, preparePrediction, runAttack, viewDefense } from '@/lib/defense';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { invalidRequestResponse, readJsonObject } from '@/lib/request';
import { explainInvalidInput } from '@/lib/stressTest';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_INPUT_LENGTH = 2_000;
const squash = (text: string) => text.replace(/\s+/g, '');

/** One move in a round: `attack` with an input, `predict` with an answer, `hint`, or `give-up`. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = await rateLimitResponseAsync(request, 'defense:move', 12, 60_000, 'Slow down a little, then try again.');
    if (limited) return limited;
    const { user } = await requireUser(request);
    if (!user) return NextResponse.json({ error: 'Sign in to defend your code.' }, { status: 401 });
    const { id } = await params;
    const { action, input, answer } = await readJsonObject(request);

    const defense = await prisma.defense.findFirst({
      where: { id, userId: user.id },
      include: { problem: { include: { testCases: true } } },
    });
    if (!defense) return NextResponse.json({ error: 'Round not found' }, { status: 404 });
    const { problem, ...round } = defense;
    if (round.status === 'PASSED' || round.status === 'FAILED') return NextResponse.json({ round: viewDefense(round), message: 'This round is over.' });
    if (round.expiresAt <= new Date()) {
      return NextResponse.json({ round: viewDefense(await finishDefense(prisma, round, problem, false)), message: 'Time is up.' });
    }

    if (action === 'give-up') {
      return NextResponse.json({ round: viewDefense(await finishDefense(prisma, round, problem, false)), message: 'Round ended.' });
    }
    if (action === 'hint') {
      return NextResponse.json({ round: viewDefense(await prisma.defense.update({ where: { id }, data: { hintUsed: true } })) });
    }

    /** Takes one try, and fails when another request has already used the last one. */
    const takeAttempt = async (status: string) => (await prisma.defense.updateMany({
      where: { id, status, attemptsLeft: { gt: 0 } },
      data: { attemptsLeft: { decrement: 1 } },
    })).count > 0;
    const returnAttempt = () => prisma.defense.updateMany({ where: { id, status: round.status }, data: { attemptsLeft: { increment: 1 } } });
    const settle = async (message: string, extra: object = {}) => {
      let current = await prisma.defense.findUniqueOrThrow({ where: { id } });
      if (current.attemptsLeft <= 0) current = await finishDefense(prisma, current, problem, false);
      return NextResponse.json({ round: viewDefense(current), message, ...extra });
    };

    if (action === 'attack' && round.status === 'ATTACK') {
      if (typeof input !== 'string' || !input.trim()) return NextResponse.json({ error: 'Type an input first.' }, { status: 400 });
      if (input.length > MAX_INPUT_LENGTH) return NextResponse.json({ error: 'A short input is enough. Keep it under 2,000 characters.' }, { status: 413 });
      const samples = problem.testCases.filter((test) => test.isSample).map((test) => test.input);
      if (samples.some((sample) => squash(sample) === squash(input))) {
        return NextResponse.json({ error: 'The examples do not count. Find an input of your own.' }, { status: 400 });
      }
      const invalid = explainInvalidInput(input, samples, problem.constraints);
      if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
      if (!(await takeAttempt('ATTACK'))) return settle('No tries left.');

      try {
        const attack = await runAttack(round, problem, input);
        const outputs = { ownOutput: attack.ownOutput, changedOutput: attack.changedOutput };
        if (attack.kind === 'own-code-crashed') {
          await returnAttempt();
          return settle('Your own code crashes on this input, so it does not count. Check whether the input is allowed.', { outputs });
        }
        if (attack.kind === 'same') return settle('Both versions give the same answer here.', { outputs });
        const prediction = await preparePrediction(round, problem, input.trim());
        await prisma.defense.updateMany({ where: { id, status: 'ATTACK' }, data: { status: 'PREDICT', breakingInput: input.trim(), ...prediction } });
        return settle('You broke it.', { outputs });
      } catch (error: unknown) {
        await returnAttempt();
        throw error;
      }
    }

    if (action === 'predict' && round.status === 'PREDICT') {
      if (typeof answer !== 'string' || !answer.trim() || answer.length > 500) return NextResponse.json({ error: 'Type your answer first.' }, { status: 400 });
      if (!(await takeAttempt('PREDICT'))) return settle('No tries left.');
      if (!isRightPrediction(answer, round, problem)) return settle('Not quite.');
      const finished = await finishDefense(prisma, round, problem, true);
      logger.info('defense.passed', { userId: user.id, problemId: problem.id, language: round.language, hintUsed: round.hintUsed });
      return NextResponse.json({ round: viewDefense(finished), message: 'Defended.' });
    }
    return NextResponse.json({ error: 'That move does not fit this step.' }, { status: 409 });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    if (isMissingTable(error)) return NextResponse.json({ error: 'Defend Your Code is not switched on yet.' }, { status: 503 });
    if (error instanceof JudgeUnavailableError) {
      return NextResponse.json({ error: 'The code judge is busy, so this try was not counted. Please try again in a minute.' }, { status: 503 });
    }
    logger.error('defense.move_failed', { error });
    return NextResponse.json({ error: 'That did not work. Please try again.' }, { status: 500 });
  }
}
