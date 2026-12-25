import { ExecutionVerdict } from './types';

export type DiagnosisCategory =
  | 'EDGE_CASE'
  | 'COMPLEXITY'
  | 'WRONG_PATTERN'
  | 'IMPLEMENTATION';

export type NonDiagnosableCondition =
  | 'COMPILATION_ERROR'
  | 'RUNTIME_ERROR'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'EXECUTION_PROVIDER_FAILURE';

export type IntelligenceConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface DiagnosisInput {
  verdict: ExecutionVerdict | string;
  code: string;
  topicTags?: string[];
  passedCount?: number;
  totalCount?: number;
  failedTestCase?: {
    input?: string;
    expectedOutput?: string;
    actualOutput?: string;
    error?: string;
  } | null;
}

export interface EvidenceDiagnosis {
  primaryCategory: DiagnosisCategory | NonDiagnosableCondition;
  mistakeCategory: DiagnosisCategory;
  confidence: IntelligenceConfidence;
  explanation: string;
  evidence: string;
  suspectedLocation: string | null;
  relevantConcept: string;
  suggestedCorrection: string;
}

function hasNestedLoops(code: string): boolean {
  const lines = code.split('\n');
  let loopDepth = 0;
  let maxDepth = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (/^(for|while)\b/.test(line) || /\b(for|while)\s*\(/.test(line)) {
      loopDepth += 1;
      maxDepth = Math.max(maxDepth, loopDepth);
    } else if (line === '}' && loopDepth > 0) {
      loopDepth -= 1;
    }
  }
  return maxDepth >= 2;
}

function findSuspectedLine(code: string, pattern: RegExp): string | null {
  const lines = code.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (pattern.test(lines[i])) {
      return `Line ${i + 1}: ${lines[i].trim().slice(0, 80)}`;
    }
  }
  return null;
}

export function analyzeSubmissionDiagnosis(input: DiagnosisInput): EvidenceDiagnosis {
  const verdict = String(input.verdict || '');
  const code = (input.code || '').trim();
  const fc = input.failedTestCase;
  const passedCount = input.passedCount ?? 0;
  const topic = input.topicTags?.[0] || 'General DSA';

  const evidenceParts = [
    fc?.input ? `Input: ${fc.input.trim().slice(0, 100)}` : null,
    fc?.expectedOutput ? `Expected: ${fc.expectedOutput.trim().slice(0, 100)}` : null,
    fc?.actualOutput ? `Actual: ${fc.actualOutput.trim().slice(0, 100)}` : null,
    fc?.error ? `Error: ${fc.error.trim().slice(0, 140)}` : null,
  ].filter(Boolean);
  const evidence = evidenceParts.join(' | ') || 'No failing test output captured.';

  if (verdict === 'Execution Provider Unavailable' || verdict === 'INTERNAL_ERROR') {
    return {
      primaryCategory: 'EXECUTION_PROVIDER_FAILURE',
      mistakeCategory: 'IMPLEMENTATION',
      confidence: 'HIGH',
      explanation: 'The code execution sandbox could not complete this run. This is an infrastructure failure, not a user code mistake.',
      evidence,
      suspectedLocation: null,
      relevantConcept: topic,
      suggestedCorrection: 'Retry running your submission in a moment.',
    };
  }

  if (verdict === 'Compilation Error' || verdict === 'COMPILATION_ERROR') {
    return {
      primaryCategory: 'IMPLEMENTATION',
      mistakeCategory: 'IMPLEMENTATION',
      confidence: 'HIGH',
      explanation: 'The program failed to compile due to syntax, type, or missing header/import issues.',
      evidence,
      suspectedLocation: findSuspectedLine(code, /(;|class\s+Solution|def\s+|func\s+)/),
      relevantConcept: `${topic} syntax & signature`,
      suggestedCorrection: 'Fix the compiler error reported in the output before testing algorithmic logic.',
    };
  }

  if (verdict === 'TLE' || verdict === 'Time Limit Exceeded' || verdict === 'TIME_LIMIT_EXCEEDED' || verdict === 'MLE' || verdict === 'Memory Limit Exceeded' || verdict === 'MEMORY_LIMIT_EXCEEDED') {
    const nestedLine = findSuspectedLine(code, /\b(for|while)\b/);
    return {
      primaryCategory: 'COMPLEXITY',
      mistakeCategory: 'COMPLEXITY',
      confidence: 'HIGH',
      explanation:
        hasNestedLoops(code)
          ? 'Execution exceeded resource limits, and nested loops in the submission suggest super-linear time complexity.'
          : 'Execution exceeded time or memory limits, indicating an asymptotically slower approach or missing memoization/pruning.',
      evidence,
      suspectedLocation: nestedLine,
      relevantConcept: `${topic} time & space complexity`,
      suggestedCorrection: 'Replace repeated scans or uncached recursion with hashing, two pointers, sorting, or DP memoization.',
    };
  }

  if (!code || (!fc?.error && !fc?.expectedOutput && !fc?.input)) {
    return {
      primaryCategory: 'INSUFFICIENT_EVIDENCE',
      mistakeCategory: 'IMPLEMENTATION',
      confidence: 'LOW',
      explanation: 'Insufficient execution evidence was captured to isolate the root cause.',
      evidence,
      suspectedLocation: null,
      relevantConcept: topic,
      suggestedCorrection: 'Run against sample test cases with Custom Input to inspect actual vs expected output.',
    };
  }

  const errLower = (fc?.error || '').toLowerCase();
  const inputStr = (fc?.input || '').trim();
  const actualStr = (fc?.actualOutput || '').trim();
  const expectedStr = (fc?.expectedOutput || '').trim();

  const isBoundaryInput =
    inputStr === '[]' ||
    inputStr === '0' ||
    inputStr === '""' ||
    /(^|[\s\[,])-\d+/.test(inputStr) ||
    /\[(\d+)\s*,\s*\1\]/.test(inputStr) ||
    /index|range|null|undefined|empty|zero|division|overflow|bound/.test(errLower);

  if (verdict === 'Runtime Error' || verdict === 'RUNTIME_ERROR') {
    const category: DiagnosisCategory = isBoundaryInput ? 'EDGE_CASE' : 'IMPLEMENTATION';
    return {
      primaryCategory: category,
      mistakeCategory: category,
      confidence: fc?.error ? 'HIGH' : 'MEDIUM',
      explanation:
        category === 'EDGE_CASE'
          ? 'A runtime crash occurred on a boundary or empty/zero/out-of-bounds input.'
          : 'A runtime error occurred during execution; check pointer dereferences, array bounds, and return paths.',
      evidence,
      suspectedLocation: findSuspectedLine(code, /(\[|\bdiv\b|\/|\bnext\b)/),
      relevantConcept: `${topic} boundary guards`,
      suggestedCorrection: 'Add explicit guards for empty inputs, index bounds, and zero divisors.',
    };
  }

  if (isBoundaryInput || passedCount > 0) {
    return {
      primaryCategory: 'EDGE_CASE',
      mistakeCategory: 'EDGE_CASE',
      confidence: passedCount > 0 ? 'MEDIUM' : 'HIGH',
      explanation:
        passedCount > 0
          ? `The solution passed ${passedCount} test case(s) before failing on a boundary/duplicate/negative input.`
          : 'The failing input contains boundary values (empty, zero, negative, or duplicate elements).',
      evidence,
      suspectedLocation: findSuspectedLine(code, /(<=|>=|<|>|==|!=)/),
      relevantConcept: `${topic} edge cases`,
      suggestedCorrection: 'Trace your loop bounds and base cases against this exact boundary input.',
    };
  }

  const actualNum = Number(actualStr);
  const expectedNum = Number(expectedStr);
  if (Number.isFinite(actualNum) && Number.isFinite(expectedNum) && Math.abs(actualNum - expectedNum) === 1) {
    return {
      primaryCategory: 'IMPLEMENTATION',
      mistakeCategory: 'IMPLEMENTATION',
      confidence: 'MEDIUM',
      explanation: 'Actual output is off by 1 from expected output, pointing to an indexing or inclusive/exclusive loop bound bug.',
      evidence,
      suspectedLocation: findSuspectedLine(code, /(<=|>=|\+\+|--|\+ 1|- 1)/),
      relevantConcept: `${topic} indexing & loop bounds`,
      suggestedCorrection: 'Check 0-based vs 1-based indexing and < vs <= loop conditions.',
    };
  }

  if (!actualStr || actualStr === '0' || actualStr === '[]' || actualStr === 'null' || actualStr === 'None') {
    return {
      primaryCategory: 'IMPLEMENTATION',
      mistakeCategory: 'IMPLEMENTATION',
      confidence: 'MEDIUM',
      explanation: 'The submission produced an empty or default return value instead of computing the required state.',
      evidence,
      suspectedLocation: findSuspectedLine(code, /\breturn\b/),
      relevantConcept: `${topic} state updates`,
      suggestedCorrection: 'Verify that variables and return statements reflect the computed result.',
    };
  }

  return {
    primaryCategory: 'WRONG_PATTERN',
    mistakeCategory: 'WRONG_PATTERN',
    confidence: 'MEDIUM',
    explanation: `The solution failed on standard input (${passedCount} passed), indicating the chosen algorithm or invariant does not hold for ${topic}.`,
    evidence,
    suspectedLocation: null,
    relevantConcept: topic,
    suggestedCorrection: `Re-evaluate the core ${topic} invariant before modifying edge conditions.`,
  };
}

export interface TopicProficiencyInput {
  topic: string;
  attempted: number;
  accepted: number;
  firstAttemptAccepted: number;
  easyAccepted: number;
  mediumAccepted: number;
  hardAccepted: number;
  retryAccepted: number;
  recentAcceptedRatio: number;
  revisionSuccessRatio: number;
  overdueRevisionCount: number;
}

export interface TopicProficiencyScore {
  topic: string;
  score: number;
  confidence: IntelligenceConfidence;
  evidenceCount: number;
  mastered: boolean;
}

export const DEFAULT_PROFICIENCY_WEIGHTS = {
  firstAttempt: 0.2,
  accuracy: 0.15,
  difficulty: 0.2,
  retry: 0.2,
  recent: 0.15,
  revision: 0.1,
};

export function computeTopicProficiency(
  input: TopicProficiencyInput,
  weights = DEFAULT_PROFICIENCY_WEIGHTS,
): TopicProficiencyScore {
  if (input.attempted <= 0) {
    return {
      topic: input.topic,
      score: 0,
      confidence: 'LOW',
      evidenceCount: 0,
      mastered: false,
    };
  }

  const firstAttemptRate = input.firstAttemptAccepted / input.attempted;
  const accuracyRate = input.accepted / input.attempted;
  const weightedSolved = input.easyAccepted * 0.6 + input.mediumAccepted * 1.0 + input.hardAccepted * 1.3;
  const difficultyRate = Math.min(1, weightedSolved / Math.max(1, input.attempted));
  const retryRate = input.retryAccepted / Math.max(1, input.attempted);
  const rawScore =
    (firstAttemptRate * weights.firstAttempt +
      accuracyRate * weights.accuracy +
      difficultyRate * weights.difficulty +
      retryRate * weights.retry +
      input.recentAcceptedRatio * weights.recent +
      input.revisionSuccessRatio * weights.revision) *
    100;

  const shrinkage = Math.min(1, input.attempted / 5);
  const score = Math.round(rawScore * shrinkage);
  const confidence: IntelligenceConfidence =
    input.attempted >= 8 ? 'HIGH' : input.attempted >= 3 ? 'MEDIUM' : 'LOW';
  const difficultyVariety =
    (input.easyAccepted > 0 ? 1 : 0) + (input.mediumAccepted > 0 ? 1 : 0) + (input.hardAccepted > 0 ? 1 : 0);
  const mastered =
    input.accepted >= 3 &&
    difficultyVariety >= 2 &&
    score >= 70 &&
    input.overdueRevisionCount === 0;

  return {
    topic: input.topic,
    score: Math.max(0, Math.min(100, score)),
    confidence,
    evidenceCount: input.attempted,
    mastered,
  };
}
