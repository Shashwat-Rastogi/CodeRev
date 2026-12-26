import { ExecutionVerdict, isInfrastructureFailureVerdict } from '@/lib/types';
import { PrismaClient } from '@prisma/client';
import { analyzeSubmissionDiagnosis, EvidenceDiagnosis } from '@/lib/intelligence';

export interface FailureSnapshot {
  input: string;
  expectedOutput: string;
  actualOutput: string;
  error?: string;
}

export type MistakeCategory = 'Edge Case' | 'Complexity' | 'Wrong Pattern' | 'Implementation';

export type DiagnosisConfidence = 'CONFIRMED' | 'LIKELY' | 'INSUFFICIENT_EVIDENCE';

export interface RevisionLearning {
  failureType: ExecutionVerdict;
  mistakeCategory: MistakeCategory;
  confidence: DiagnosisConfidence;
  pattern: string;
  keyTakeaway: string;
  error: string | null;
  stuckPoint: string;
  evidence: string;
}

export interface RevisionDeckLearningResult {
  failureCount: number;
  failureType: ExecutionVerdict;
  mistakeCategory: MistakeCategory;
  confidence: DiagnosisConfidence;
  pattern: string;
  stuckPoint: string;
  evidence: string;
  relevantConcept?: string;
  suspectedLocation?: string | null;
  suggestedCorrection?: string;
  explanation?: string;
  diagnosis?: EvidenceDiagnosis;
}

function compact(value: string | undefined, max = 500): string | null {
  if (!value) return null;
  const normalized = value.trim();
  return normalized ? normalized.slice(0, max) : null;
}

function firstLine(value: string | undefined): string | null {
  const normalized = compact(value, 180);
  return normalized?.split('\n').find(Boolean) || null;
}

function inferStuckPoint(verdict: ExecutionVerdict, failedTestCase: FailureSnapshot | null): string {
  const errorLine = firstLine(failedTestCase?.error);
  const actual = compact(failedTestCase?.actualOutput, 240);
  const expected = compact(failedTestCase?.expectedOutput, 240);

  if (verdict === 'Compilation Error') {
    return errorLine
      ? `Compiler stopped at: ${errorLine}`
      : 'The submitted code did not compile, so the first revision step is checking syntax, imports, and the required entry point.';
  }

  if (verdict === 'Runtime Error') {
    return errorLine
      ? `Runtime failed with: ${errorLine}`
      : 'The code crashed while running a concrete input, usually from an unchecked boundary state or invalid operation.';
  }

  if (verdict === 'TLE' || verdict === 'Time Limit Exceeded') {
    return 'The approach did not finish in time, so revisit the repeated work and the tightest invariant for the pattern.';
  }

  if (verdict === 'MLE' || verdict === 'Memory Limit Exceeded') {
    return 'The approach used too much memory, so revisit duplicated structures and whether the state can be compressed.';
  }

  if (!actual) {
    return 'The code produced no output for a case that expected a value.';
  }

  if (expected && actual.toLowerCase() !== expected.toLowerCase() && actual.trim().toLowerCase() === expected.trim().toLowerCase()) {
    return 'The value was right after normalization, so the likely weak spot is output formatting.';
  }

  const actualNumber = actual.match(/^-?\d+(?:\.\d+)?$/)?.[0];
  const expectedNumber = expected?.match(/^-?\d+(?:\.\d+)?$/)?.[0];
  if (actualNumber && expectedNumber) {
    const diff = Number(actualNumber) - Number(expectedNumber);
    if (Number.isFinite(diff) && Math.abs(diff) === 1) {
      return 'The answer was off by one on the failing case, so re-check loop bounds and inclusive/exclusive decisions.';
    }
  }

  return 'The first failing case disagreed with the expected output, so re-check the invariant against that exact input before changing the whole solution.';
}

export function classifyMistakeCategory(
  verdict: ExecutionVerdict,
  failedTestCase: FailureSnapshot | null,
  passedCount = 0,
): MistakeCategory {
  if (verdict === 'TLE' || verdict === 'Time Limit Exceeded' || verdict === 'MLE' || verdict === 'Memory Limit Exceeded') {
    return 'Complexity';
  }
  if (verdict === 'Compilation Error') {
    return 'Implementation';
  }
  if (verdict === 'Runtime Error') {
    const err = (failedTestCase?.error || '').toLowerCase();
    if (/index|range|null|undefined|empty|zero|division|overflow|bound/.test(err) || passedCount > 0) {
      return 'Edge Case';
    }
    return 'Implementation';
  }
  if (passedCount > 0) {
    return 'Edge Case';
  }
  const actual = compact(failedTestCase?.actualOutput, 120) || '';
  const expected = compact(failedTestCase?.expectedOutput, 120) || '';
  if (!actual || (expected && actual.toLowerCase() !== expected.toLowerCase() && actual.trim().toLowerCase() === expected.trim().toLowerCase())) {
    return 'Implementation';
  }
  return 'Wrong Pattern';
}

export function classifyDiagnosisConfidence(
  verdict: ExecutionVerdict,
  failedTestCase: FailureSnapshot | null,
  passedCount = 0,
): DiagnosisConfidence {
  if (
    verdict === 'Compilation Error' ||
    verdict === 'TLE' ||
    verdict === 'Time Limit Exceeded' ||
    verdict === 'MLE' ||
    verdict === 'Memory Limit Exceeded' ||
    (verdict === 'Runtime Error' && Boolean(compact(failedTestCase?.error)))
  ) {
    return 'CONFIRMED';
  }
  if (passedCount > 0 || Boolean(compact(failedTestCase?.expectedOutput))) {
    return 'LIKELY';
  }
  return 'INSUFFICIENT_EVIDENCE';
}

export function buildRevisionLearning(
  verdict: ExecutionVerdict,
  topicTags: string,
  failedTestCase: FailureSnapshot | null,
  passedCount = 0,
): RevisionLearning {
  let parsedTopics: string[] = [];
  try {
    parsedTopics = JSON.parse(topicTags || '[]');
  } catch {
    parsedTopics = [];
  }

  const keyTakeawayByVerdict: Partial<Record<ExecutionVerdict, string>> = {
    'Compilation Error': 'Read the compiler error first. Check syntax, imports, types, and the required function signature before changing the algorithm.',
    'Runtime Error': 'Trace the failing input and guard empty, null, and boundary states before indexing, dereferencing, or dividing.',
    TLE: 'Re-check the complexity of the approach. Look for repeated work that can be replaced by a hash map, two pointers, sorting, or a tighter invariant.',
    'Time Limit Exceeded': 'Re-check the complexity of the approach. Look for repeated work that can be replaced by a hash map, two pointers, sorting, or a tighter invariant.',
    'Wrong Answer': 'Compare expected and actual output on the first failing case, then re-check the invariant, output format, and edge cases.',
    MLE: 'Re-check the memory footprint and whether the full input or duplicated structures can be streamed, reused, or compressed.',
    'Memory Limit Exceeded': 'Re-check the memory footprint and whether the full input or duplicated structures can be streamed, reused, or compressed.',
  };

  const stuckPoint = inferStuckPoint(verdict, failedTestCase);
  const mistakeCategory = classifyMistakeCategory(verdict, failedTestCase, passedCount);
  const confidence = classifyDiagnosisConfidence(verdict, failedTestCase, passedCount);
  const evidenceParts = [
    failedTestCase?.input ? `Input: ${compact(failedTestCase.input, 120)}` : null,
    failedTestCase?.expectedOutput ? `Expected: ${compact(failedTestCase.expectedOutput, 120)}` : null,
    failedTestCase?.actualOutput ? `Actual: ${compact(failedTestCase.actualOutput, 120)}` : null,
    failedTestCase?.error ? `Error: ${compact(failedTestCase.error, 160)}` : null,
  ].filter(Boolean);

  return {
    failureType: verdict,
    mistakeCategory,
    confidence,
    pattern: parsedTopics[0] || 'General DSA',
    keyTakeaway: `[${mistakeCategory}] ${keyTakeawayByVerdict[verdict] || 'Use the failing test case to isolate the broken assumption, then re-solve the problem from its core invariant.'} Latest stuck point: ${stuckPoint}`,
    error: compact(failedTestCase?.error),
    stuckPoint,
    evidence: evidenceParts.join(' | ') || 'No failing test output captured.',
  };
}

export function snapshotForRevision(failedTestCase: FailureSnapshot | null) {
  return {
    lastError: compact(failedTestCase?.error),
    lastFailedInput: compact(failedTestCase?.input, 1000),
    lastExpectedOutput: compact(failedTestCase?.expectedOutput, 1000),
    lastActualOutput: compact(failedTestCase?.actualOutput, 1000),
  };
}

export async function learnFromFailedAttempt({
  prisma,
  userId,
  problem,
  verdict,
  failedTestCase,
  passedCount = 0,
  totalCount,
  code,
}: {
  prisma: PrismaClient;
  userId: string;
  problem: { id: string; topicTags: string };
  verdict: ExecutionVerdict;
  failedTestCase: FailureSnapshot | null;
  passedCount?: number;
  totalCount?: number;
  code?: string;
}): Promise<RevisionDeckLearningResult | null> {
  if (verdict === 'Accepted' || isInfrastructureFailureVerdict(verdict) || !failedTestCase) return null;

  const revision = buildRevisionLearning(verdict, problem.topicTags, failedTestCase, passedCount);
  let parsedTopics: string[] = [];
  try {
    parsedTopics = JSON.parse(problem.topicTags || '[]');
  } catch {
    parsedTopics = [];
  }

  const diagnosis = typeof code === 'string'
    ? analyzeSubmissionDiagnosis({
        verdict,
        code,
        topicTags: parsedTopics,
        passedCount,
        totalCount,
        failedTestCase,
      })
    : undefined;

  const categoryFromDiagnosis: Record<string, MistakeCategory> = {
    EDGE_CASE: 'Edge Case',
    COMPLEXITY: 'Complexity',
    WRONG_PATTERN: 'Wrong Pattern',
    IMPLEMENTATION: 'Implementation',
  };

  const finalCategory = (diagnosis && categoryFromDiagnosis[diagnosis.primaryCategory]) || revision.mistakeCategory;
  const finalConfidence: DiagnosisConfidence = diagnosis
    ? diagnosis.confidence === 'HIGH'
      ? 'CONFIRMED'
      : diagnosis.confidence === 'MEDIUM'
      ? 'LIKELY'
      : 'INSUFFICIENT_EVIDENCE'
    : revision.confidence;
  const finalStuckPoint = diagnosis?.explanation || revision.stuckPoint;
  const finalEvidence = diagnosis?.evidence || revision.evidence;
  const finalTakeaway = diagnosis
    ? `[${finalCategory}] ${diagnosis.suggestedCorrection} (Concept: ${diagnosis.relevantConcept}).`
    : revision.keyTakeaway;

  const snapshot = snapshotForRevision(failedTestCase);
  const learnedCard = await prisma.revisionCard.upsert({
    where: {
      userId_problemId: {
        userId,
        problemId: problem.id,
      },
    },
    create: {
      userId,
      problemId: problem.id,
      pattern: revision.pattern,
      keyTakeaway: finalTakeaway,
      interval: 1,
      repetitions: 0,
      dueDate: new Date(),
      failureCount: 1,
      lastFailureType: `${finalCategory}: ${revision.failureType}`,
      ...snapshot,
      learnedAt: new Date(),
    },
    update: {
      pattern: revision.pattern,
      keyTakeaway: finalTakeaway,
      interval: 1,
      repetitions: 0,
      dueDate: new Date(),
      failureCount: { increment: 1 },
      lastFailureType: `${finalCategory}: ${revision.failureType}`,
      ...snapshot,
      learnedAt: new Date(),
    },
  });

  return {
    failureCount: learnedCard.failureCount,
    failureType: revision.failureType,
    mistakeCategory: finalCategory,
    confidence: finalConfidence,
    pattern: revision.pattern,
    stuckPoint: finalStuckPoint,
    evidence: finalEvidence,
    relevantConcept: diagnosis?.relevantConcept,
    suspectedLocation: diagnosis?.suspectedLocation ?? null,
    suggestedCorrection: diagnosis?.suggestedCorrection,
    explanation: diagnosis?.explanation,
    diagnosis,
  };
}

export async function advanceRevisionOnAccepted({
  prisma,
  userId,
  problemId,
}: {
  prisma: PrismaClient;
  userId: string;
  problemId: string;
}): Promise<void> {
  const existing = await prisma.revisionCard.findUnique({
    where: {
      userId_problemId: {
        userId,
        problemId,
      },
    },
  });
  if (!existing) return;

  const nextInterval = Math.min(30, Math.max(1, existing.interval) * 2);
  const dueDate = new Date(Date.now() + nextInterval * 24 * 60 * 60 * 1000);
  await prisma.revisionCard.update({
    where: { id: existing.id },
    data: {
      interval: nextInterval,
      repetitions: { increment: 1 },
      dueDate,
      lastError: null,
      lastFailureType: null,
    },
  });
}
