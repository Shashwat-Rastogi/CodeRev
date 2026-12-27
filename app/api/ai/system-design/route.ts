import { NextRequest, NextResponse } from 'next/server';
import { callFreeModelJSONWithMeta, MODELS } from '@/lib/freemodel';
import { getTeachingStyle, buildTeachingStylePrefix } from '@/lib/teachingStyles';
import { rateLimitResponseAsync } from '@/lib/rateLimit';
import { requireUser } from '@/lib/auth';
import { dailyQuotaResponse } from '@/lib/quota';
import { invalidRequestResponse, readJsonObject, requireShortText } from '@/lib/request';

export const dynamic = 'force-dynamic';

export interface SystemDesignEvalResponse {
  score: number;
  scalabilityAnalysis: string;
  bottleneckBreakdown: string[];
  recommendations: string[];
  tradeoffs: string[];
}

export async function POST(request: NextRequest) {
  try {
    const limitResponse = await rateLimitResponseAsync(request, 'ai:system-design', 10, 60 * 1000);
    if (limitResponse) return limitResponse;
    const auth = await requireUser(request);
    if (auth.error || !auth.user) {
      return auth.error || NextResponse.json({ error: 'Sign in to evaluate system design proposals.' }, { status: 401 });
    }
    const quotaResponse = await dailyQuotaResponse(request, 'ai', 100);
    if (quotaResponse) return quotaResponse;
    const body = await readJsonObject(request);
    const {
      architectureDoc = '',
      company = 'Uber',
      topic = 'Distributed Rate Limiter / Ride Matching',
      personality: personalityId,
    } = body;

    requireShortText(body, { company: 80, topic: 200 });
    if (typeof architectureDoc !== 'string' || !architectureDoc.trim() || typeof company !== 'string' || typeof topic !== 'string') {
      return NextResponse.json({ error: 'architectureDoc is required' }, { status: 400 });
    }
    if (architectureDoc.length > 50_000) {
      return NextResponse.json({ error: 'architectureDoc exceeds the 50KB limit' }, { status: 413 });
    }

    const personality = getTeachingStyle(personalityId);
    const personalityPrefix = buildTeachingStylePrefix(personality);

    const systemInstruction = `${personalityPrefix}You are a Principal Infrastructure & Distributed Systems Architect reviewing a System Design Proposal for ${company} (${topic}).
Evaluate the architecture document for scalability, fault-tolerance, data model, caching, load balancing, and storage choices.
Output MUST be a single raw JSON object matching schema:
{
  "score": number between 1 and 100,
  "scalabilityAnalysis": "Detailed analysis of system scalability under high QPS & multi-region growth",
  "bottleneckBreakdown": ["array of identified single points of failure, bottleneck components or database locks"],
  "recommendations": ["array of actionable engineering recommendations for optimization"],
  "tradeoffs": ["array of explicit architectural tradeoffs e.g. Consistency vs Availability (CAP Theorem)"]
}`;

    const userInstruction = `Target Company: ${company}
System Design Topic: ${topic}

Candidate Architecture Proposal Document:
${architectureDoc}`;

    const { data: evalResult, isFallback } = await callFreeModelJSONWithMeta<SystemDesignEvalResponse | null>({
      model: MODELS.COMPLEX,
      systemInstruction,
      userInstruction,
      temperature: 0.3,
      fallbackJson: null,
    });

    // A canned score would look like a real assessment of this design, so report the outage instead.
    if (isFallback || typeof evalResult?.score !== 'number') {
      return NextResponse.json(
        { error: 'The design reviewer is temporarily unavailable. Your proposal is still here, please try again shortly.', retryable: true },
        { status: 503 },
      );
    }

    return NextResponse.json({ ...evalResult, isFallback });
  } catch (error: unknown) {
    const invalid = invalidRequestResponse(error);
    if (invalid) return invalid;
    console.error('Error in /api/ai/system-design:', error);
    return NextResponse.json(
      { error: 'System design evaluation is temporarily unavailable. Please try again shortly.' },
      { status: 500 }
    );
  }
}
