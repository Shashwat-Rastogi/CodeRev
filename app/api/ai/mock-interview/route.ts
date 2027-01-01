import { NextRequest, NextResponse } from 'next/server';
import { callFreeModelJSONWithMeta, callFreeModelTextWithMeta, MODELS, FreeModelMessage } from '@/lib/freemodel';
import { getProblemKnowledge, getProblemKnowledgeForTopic } from '@/lib/problemKnowledge';
import { getTeachingStyle, buildTeachingStylePrefix } from '@/lib/teachingStyles';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { formatInterviewProfile, getInterviewProfile } from '@/lib/interviewProfiles';
import { getActiveSession } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { dailyQuotaResponse } from '@/lib/quota';
import { prisma } from '@/lib/prisma';
import { EvaluationReport, readEvaluationReport } from '@/lib/mockInterview';
import { invalidRequestResponse, readJsonObject, requireShortText } from '@/lib/request';

export type { EvaluationReport };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_TRANSCRIPT_MESSAGES = 200;
/** Older turns are kept in the transcript but not sent to the model on every reply. */
const MODEL_CONTEXT_MESSAGES = 40;

export async function GET(request: NextRequest) {
  try {
    const session = await getActiveSession(request);
    if (!session?.userId) {
      return NextResponse.json({ error: 'Sign in to view mock interview sessions.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    if (sessionId) {
      const record = await prisma.mockInterviewSession.findUnique({ where: { id: sessionId } });
      if (!record || record.userId !== session.userId) {
        return NextResponse.json({ error: 'Interview session not found' }, { status: 404 });
      }
      return NextResponse.json({
        session: {
          ...record,
          messages: JSON.parse(record.messagesJson || '[]'),
          evaluation: record.evaluationJson ? JSON.parse(record.evaluationJson) : null,
        },
      });
    }

    const rawPage = Number(searchParams.get('page') || '1');
    const rawLimit = Number(searchParams.get('limit') || '10');
    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 50 ? rawLimit : 10;

    const [total, items] = await prisma.$transaction([
      prisma.mockInterviewSession.count({ where: { userId: session.userId } }),
      prisma.mockInterviewSession.findMany({
        where: { userId: session.userId },
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          company: true,
          topic: true,
          difficulty: true,
          problemId: true,
          problemTitle: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          completedAt: true,
          evaluationJson: true,
        },
      }),
    ]);

    return NextResponse.json({
      sessions: items.map((item) => ({
        ...item,
        evaluation: item.evaluationJson ? JSON.parse(item.evaluationJson) : null,
      })),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error: unknown) {
    console.error('Error in GET /api/ai/mock-interview:', error);
    return NextResponse.json({ error: 'Failed to fetch mock interview sessions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const limitResponse = await rateLimitResponseAsync(request, 'ai:mock-interview', 12, 60 * 1000);
    if (limitResponse) return limitResponse;
    const body = await readJsonObject(request);
    const {
      action = 'start',
      sessionId,
      company = 'Google',
      topic = 'Arrays & Hashing',
      difficulty = 'MEDIUM',
      language = 'cpp',
      problemId,
      problemSlug,
      problemTitle = 'DSA Problem',
      messages = [],
      code = '',
      personality: personalityId,
    } = body;

    requireShortText(body, { problemTitle: 300, problemId: 128, problemSlug: 256, language: 32, difficulty: 32 });
    if (!['start', 'message', 'evaluate'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 });
    }
    if (typeof company !== 'string' || typeof topic !== 'string' || company.length > 80 || topic.length > 120) {
      return NextResponse.json({ error: 'company and topic must be valid short strings' }, { status: 400 });
    }
    if (!Array.isArray(messages) || messages.length > MAX_TRANSCRIPT_MESSAGES) {
      return NextResponse.json({ error: `This interview has reached its ${MAX_TRANSCRIPT_MESSAGES}-message limit. End it to get your scorecard.` }, { status: 400 });
    }
    if (typeof code !== 'string' || code.length > 100_000) {
      return NextResponse.json({ error: 'code exceeds the 100KB limit' }, { status: 413 });
    }
    if (messages.some((message: unknown) => {
      if (!message || typeof message !== 'object') return true;
      const content = (message as { content?: unknown }).content;
      return typeof content !== 'string' || content.length > 10_000;
    })) {
      return NextResponse.json({ error: 'Each interview message must contain at most 10,000 characters' }, { status: 413 });
    }

    const session = await getActiveSession(request);
    if (!session?.userId) {
      return NextResponse.json({ error: 'Sign in to use mock interviews.' }, { status: 401 });
    }
    const quotaResponse = await dailyQuotaResponse(request, 'ai', 100);
    if (quotaResponse) return quotaResponse;

    const knowledge = problemId || problemSlug || problemTitle !== 'DSA Problem'
      ? await getProblemKnowledge({ problemId, problemSlug, problemTitle })
      : await getProblemKnowledgeForTopic(topic, company);

    const personality = getTeachingStyle(personalityId);
    const personalityPrefix = buildTeachingStylePrefix(personality);
    const interviewProfile = getInterviewProfile(company);

    const interviewerSystemPrompt = `${personalityPrefix}${personality.interviewSystemInstruction}

Technical Interview Context: Conducting interview for ${company}, topic ${topic}, canonical problem ${knowledge.title}.
Company interview blueprint:
${formatInterviewProfile(interviewProfile)}
Use this canonical question reference as the source of truth:
${knowledge.context}`;

    if (action === 'start') {
      const userInstruction = `Begin the interview using the ${company} blueprint. Introduce yourself in one sentence, state the exact problem "${knowledge.title}" with its key constraints, then ask the candidate to restate the requirements and call out any clarifying questions. Do not discuss the solution yet.`;

      const fallbackGreeting = `Hello, I'm your ${company} interviewer. Today we'll discuss **${knowledge.title}**. Please restate the requirements in your own words and tell me what clarifying questions you would ask before proposing an approach.`;

      const { text: message, isFallback } = await callFreeModelTextWithMeta({
        model: MODELS.COMPLEX,
        systemInstruction: interviewerSystemPrompt,
        userInstruction,
        temperature: 0.7,
        fallbackText: fallbackGreeting,
      });

      const created = await prisma.mockInterviewSession.create({
        data: {
          userId: session.userId,
          company,
          topic,
          difficulty: typeof difficulty === 'string' ? difficulty : 'MEDIUM',
          problemId: knowledge.problemId || null,
          problemTitle: knowledge.title,
          language: typeof language === 'string' ? language : 'cpp',
          code,
          messagesJson: JSON.stringify([{ role: 'assistant', content: message }]),
          status: 'IN_PROGRESS',
        },
      });

      return NextResponse.json({
        sessionId: created.id,
        status: created.status,
        message,
        isFallback,
        company,
        topic,
        problemId: knowledge.problemId,
        problemTitle: knowledge.title,
        interviewProfile,
      });
    }

    if (action === 'message') {
      let existingSession: { id: string; userId: string; status: string } | null = null;
      if (typeof sessionId === 'string' && sessionId) {
        existingSession = await prisma.mockInterviewSession.findUnique({
          where: { id: sessionId },
          select: { id: true, userId: true, status: true },
        });
        if (!existingSession || existingSession.userId !== session.userId) {
          return NextResponse.json({ error: 'Interview session not found' }, { status: 404 });
        }
        if (existingSession.status === 'COMPLETED') {
          return NextResponse.json({ error: 'This interview is already finished.' }, { status: 409 });
        }
      }

      const formattedMessages: FreeModelMessage[] = [
        { role: 'system', content: interviewerSystemPrompt },
      ];

      if (Array.isArray(messages)) {
        for (const m of messages.slice(-MODEL_CONTEXT_MESSAGES)) {
          if (m.role && m.content) {
            formattedMessages.push({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: m.content,
            });
          }
        }
      }

      if (code) {
        formattedMessages.push({
          role: 'user',
          content: `[Candidate's Current Workspace Code]:\n\`\`\`\n${code}\n\`\`\``,
        });
      }

      const turnNumber = Array.isArray(messages) ? Math.ceil(messages.length / 2) : 1;
      let fallbackText = `${interviewProfile.probes[0]} Then connect your answer to the invariant and time and space complexity.`;
      if (code && code.trim()) {
        fallbackText = `I see your implementation. Please trace it on one canonical sample and explain what each key variable contains after every important iteration.`;
      } else if (turnNumber >= 3) {
        fallbackText = `Before we move on, which edge case would most likely break this approach, and how would you test it?`;
      }

      const { text: message, isFallback } = await callFreeModelTextWithMeta({
        model: MODELS.COMPLEX,
        messages: formattedMessages,
        temperature: 0.7,
        fallbackText,
      });

      if (existingSession) {
        const updatedMessages = [...messages, { role: 'assistant', content: message }];
        await prisma.mockInterviewSession.update({
          where: { id: existingSession.id },
          data: {
            messagesJson: JSON.stringify(updatedMessages),
            code,
            language: typeof language === 'string' ? language : 'cpp',
          },
        });
      }

      return NextResponse.json({ message, isFallback, sessionId: existingSession?.id || null });
    }

    if (action === 'evaluate') {
      let existingSession: { id: string; userId: string; status: string; evaluationJson: string | null } | null = null;
      if (typeof sessionId === 'string' && sessionId) {
        existingSession = await prisma.mockInterviewSession.findUnique({
          where: { id: sessionId },
          select: { id: true, userId: true, status: true, evaluationJson: true },
        });
        if (!existingSession || existingSession.userId !== session.userId) {
          return NextResponse.json({ error: 'Interview session not found' }, { status: 404 });
        }
        if (existingSession.status === 'COMPLETED' && existingSession.evaluationJson) {
          const persisted = JSON.parse(existingSession.evaluationJson) as EvaluationReport;
          return NextResponse.json({
            ...persisted,
            isFallback: false,
            sessionId: existingSession.id,
            status: 'COMPLETED',
            idempotent: true,
          });
        }
      }

      const evalKnowledge = await getProblemKnowledge({ problemId, problemSlug, problemTitle });
      const evalSystemPrompt = `You are an Interview Evaluation Committee Chair at ${company}. Analyze the candidate's full interview transcript and code submission against the exact canonical problem below.
Use this company-specific evaluation blueprint:
${formatInterviewProfile(interviewProfile)}
Do not reward an answer that solves a different problem. Separate communication quality from algorithm correctness. Check whether the candidate clarified requirements, identified a valid invariant, justified complexity, considered edge cases, tested the code, and responded to probing.
Canonical reference:
${evalKnowledge.context}

Output MUST be a single raw JSON object matching schema:
{
  "score": number between 1 and 100,
  "technicalCommunication": "detailed assessment of candidate's verbal communication & clarifying questions",
  "problemSolvingScore": number between 1 and 100,
  "codeQualityScore": number between 1 and 100,
  "summary": "1-paragraph overall interview performance evaluation summary",
  "keyStrengths": ["array of candidate's top strengths"],
  "areasToImprove": ["array of concrete areas for candidate improvement"],
  "verdict": "Strong Hire" | "Hire" | "Lean Hire" | "No Hire"
}`;

      const transcriptText = messages
        .map((m: { role: string; content: string }) => `${m.role === 'user' ? 'Candidate' : 'Interviewer'}: ${m.content}`)
        .join('\n\n');

      const userInstruction = `Interview Transcript:\n${transcriptText}\n\nFinal Candidate Code:\n\`\`\`\n${code}\n\`\`\``;

      let report: EvaluationReport | null = null;
      for (let attempt = 1; attempt <= 2 && !report; attempt += 1) {
        const reply = await callFreeModelJSONWithMeta<unknown>({
          model: MODELS.COMPLEX,
          systemInstruction: evalSystemPrompt,
          userInstruction,
          temperature: 0.3,
          timeoutMs: 20_000,
          fallbackJson: null,
        });
        report = reply.isFallback ? null : readEvaluationReport(reply.data);
        if (!report) {
          const shape = reply.data && typeof reply.data === 'object'
            ? Object.entries(reply.data).map(([key, item]) => `${key}:${typeof item}`).join(',').slice(0, 300)
            : typeof reply.data;
          logger.warn('mock_interview.evaluation_unusable', { attempt, isFallback: reply.isFallback, shape });
        }
      }

      if (!report) {
        if (existingSession) {
          await prisma.mockInterviewSession.update({
            where: { id: existingSession.id },
            data: {
              messagesJson: JSON.stringify(messages),
              code,
              language: typeof language === 'string' ? language : 'cpp',
              status: 'EVALUATION_UNAVAILABLE',
            },
          });
        }
        return NextResponse.json(
          {
            error: 'AI interview evaluation is temporarily unavailable. Your answers and code are saved — please retry.',
            retryable: true,
            status: 'EVALUATION_UNAVAILABLE',
            sessionId: existingSession?.id || null,
          },
          { status: 503 },
        );
      }

      if (existingSession) {
        await prisma.mockInterviewSession.update({
          where: { id: existingSession.id },
          data: {
            messagesJson: JSON.stringify(messages),
            code,
            language: typeof language === 'string' ? language : 'cpp',
            status: 'COMPLETED',
            evaluationJson: JSON.stringify(report),
            completedAt: new Date(),
          },
        });
      }

      return NextResponse.json({
        ...report,
        isFallback: false,
        sessionId: existingSession?.id || null,
        status: 'COMPLETED',
      });
    }

    return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    console.error('Error in /api/ai/mock-interview:', error);
    return NextResponse.json(
      { error: 'Mock interview processing is temporarily unavailable. Please try again shortly.' },
      { status: 500 }
    );
  }
}
