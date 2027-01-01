import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { rateLimitResponseAsync } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BATCH_SIZE = 100;

/** Downloads every submission the signed-in user has made, code included, as one JSON file. */
export async function GET(request: NextRequest) {
  const limited = await rateLimitResponseAsync(request, 'submissions:export', 5, 10 * 60 * 1000, 'You can export 5 times every 10 minutes. Please try again shortly.');
  if (limited) return limited;
  const auth = await requireUser(request);
  if (auth.error || !auth.user) return auth.error!;
  const userId = auth.user.id;

  const encoder = new TextEncoder();
  let cursor: string | undefined;
  let written = 0;
  // Streamed in batches, because a long history can outgrow a buffered serverless response.
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(`{"exportedAt":${JSON.stringify(new Date().toISOString())},"submissions":[`));
    },
    async pull(controller) {
      try {
        // Test inputs are left out: hidden tests stay hidden.
        const batch = await prisma.submission.findMany({
          where: { userId },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: BATCH_SIZE,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
          select: {
            id: true, language: true, status: true, executionTime: true, memory: true, createdAt: true, code: true,
            problem: { select: { title: true, slug: true, difficulty: true } },
          },
        });
        for (const { id, ...submission } of batch) {
          controller.enqueue(encoder.encode(`${written > 0 ? ',' : ''}\n${JSON.stringify(submission)}`));
          written += 1;
          cursor = id;
        }
        if (batch.length < BATCH_SIZE) {
          controller.enqueue(encoder.encode('\n]}\n'));
          controller.close();
        }
      } catch (error: unknown) {
        logger.error('submissions.export_failed', { userId, error });
        // Fails the download instead of leaving a file that looks complete.
        controller.error(error);
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="algolume-submissions.json"',
      'Cache-Control': 'no-store',
    },
  });
}
