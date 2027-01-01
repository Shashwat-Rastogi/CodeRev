export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type ExecutionVerdict =
  | 'Accepted'
  | 'Wrong Answer'
  | 'TLE'
  | 'Time Limit Exceeded'
  | 'MLE'
  | 'Memory Limit Exceeded'
  | 'Runtime Error'
  | 'Compilation Error'
  | 'Judge Unavailable'
  | 'Internal Error'
  /** Client-side only: the request failed before the code was judged. */
  | 'Not Judged';

export type ExecutionErrorCode =
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_CONNECTION_ERROR'
  | 'INVALID_PROVIDER_RESPONSE'
  | 'PROVIDER_HTTP_ERROR'
  | 'INTERNAL_ERROR';

export function isInfrastructureFailureVerdict(verdict: string | null | undefined): boolean {
  return (
    verdict === 'Judge Unavailable' ||
    verdict === 'Internal Error' ||
    verdict === 'JUDGE_UNAVAILABLE' ||
    verdict === 'INTERNAL_ERROR'
  );
}

export type StandardExecutionStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'COMPILATION_ERROR'
  | 'RUNTIME_ERROR'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'INTERNAL_ERROR';

export function toStandardExecutionStatus(verdict: ExecutionVerdict | string): StandardExecutionStatus {
  switch (verdict) {
    case 'Accepted':
    case 'ACCEPTED':
      return 'ACCEPTED';
    case 'Wrong Answer':
    case 'WRONG_ANSWER':
      return 'WRONG_ANSWER';
    case 'Compilation Error':
    case 'COMPILATION_ERROR':
      return 'COMPILATION_ERROR';
    case 'TLE':
    case 'Time Limit Exceeded':
    case 'TIME_LIMIT_EXCEEDED':
      return 'TIME_LIMIT_EXCEEDED';
    case 'MLE':
    case 'Memory Limit Exceeded':
    case 'MEMORY_LIMIT_EXCEEDED':
      return 'MEMORY_LIMIT_EXCEEDED';
    case 'Runtime Error':
    case 'RUNTIME_ERROR':
      return 'RUNTIME_ERROR';
    case 'Judge Unavailable':
    case 'JUDGE_UNAVAILABLE':
    case 'Internal Error':
    case 'INTERNAL_ERROR':
      return 'INTERNAL_ERROR';
    default:
      return 'INTERNAL_ERROR';
  }
}

export interface PistonResult {
  status: string;
  stdout: string;
  stderr: string;
  executionTime: number; // in seconds or ms
  memory: number; // in KB or MB
  verdict: ExecutionVerdict;
  infrastructureError?: boolean;
  errorCode?: ExecutionErrorCode;
}

export interface TestCaseResult {
  testCaseId?: string;
  isSample?: boolean;
  passed: boolean;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  /** What the code printed itself, apart from its answer. */
  printed?: string;
  error?: string;
  executionTime?: number;
  memory?: number;
  verdict: ExecutionVerdict;
}

export interface ExecuteApiResponse {
  verdict: ExecutionVerdict;
  stdout: string;
  stderr: string;
  executionTime: number;
  memory: number;
  learning?: {
    failureCount: number;
    failureType: ExecutionVerdict;
    mistakeCategory?: string;
    confidence?: string;
    stuckPoint?: string;
    evidence?: string;
    pattern: string;
    relevantConcept?: string;
    suspectedLocation?: string | null;
    suggestedCorrection?: string;
    explanation?: string;
  } | null;
  diagnosis?: {
    primaryCategory: string;
    mistakeCategory?: string;
    confidence: string;
    explanation: string;
    evidence: string;
    suspectedLocation: string | null;
    relevantConcept: string;
    suggestedCorrection: string;
  } | null;
  testResults?: TestCaseResult[];
}

export interface SubmissionApiResponse {
  id?: string;
  verdict: ExecutionVerdict;
  passedCount: number;
  totalCount: number;
  executionTime: number;
  memory: number;
  failedTestCase?: {
    input: string;
    expectedOutput: string;
    actualOutput: string;
    error?: string;
  } | null;
  learning?: {
    failureCount: number;
    failureType: ExecutionVerdict;
    mistakeCategory?: string;
    confidence?: string;
    stuckPoint?: string;
    evidence?: string;
    pattern: string;
    relevantConcept?: string;
    suspectedLocation?: string | null;
    suggestedCorrection?: string;
    explanation?: string;
  } | null;
  diagnosis?: {
    primaryCategory: string;
    mistakeCategory?: string;
    confidence: string;
    explanation: string;
    evidence: string;
    suspectedLocation: string | null;
    relevantConcept: string;
    suggestedCorrection: string;
  } | null;
  testResults: TestCaseResult[];
  createdAt?: string;
}

export interface TestCase {
  id: string;
  problemId: string;
  input: string;
  expectedOutput: string;
  isSample: boolean;
  explanation?: string | null;
}

export interface CodeTemplate {
  id: string;
  problemId: string;
  language: string;
  code: string;
}

export interface Problem {
  id: string;
  slug: string;
  title: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  difficulty: Difficulty;
  topicTags: string[];
  companyTags: string[];
  editorial: string;
  timeLimit: number;
  memoryLimit: number;
  createdAt: string | Date;
  testCases?: TestCase[];
  codeTemplates?: CodeTemplate[];
  solved?: boolean;
}

export interface Submission {
  id: string;
  userId: string;
  problemId: string;
  code: string;
  language: string;
  status: ExecutionVerdict;
  executionTime?: number | null;
  memory?: number | null;
  failedTestCase?: string | null;
  createdAt: string | Date;
  problem?: {
    id: string;
    title: string;
    slug: string;
  };
}

export interface RevisionProblemData {
  id: string;
  title: string;
  slug: string;
  difficulty: string;
  topicTags: string;
  statement: string;
  editorial: string;
}

export interface RevisionReviewHistoryItem {
  id: string;
  quality: string;
  previousInterval: number;
  nextInterval: number;
  previousEaseFactor: number;
  nextEaseFactor: number;
  previousDueDate: string;
  nextDueDate: string;
  reviewedAt: string;
}

export interface RevisionCardDTO {
  id: string;
  problemId: string;
  pattern: string;
  keyTakeaway: string;
  timeComplexity: string;
  spaceComplexity: string;
  interval: number;
  easeFactor?: number;
  repetitions: number;
  dueDate: string;
  lastReviewedAt: string | null;
  failureCount: number;
  lastFailureType: string | null;
  lastError: string | null;
  lastFailedInput: string | null;
  lastExpectedOutput: string | null;
  lastActualOutput: string | null;
  notes?: string | null;
  learnedAt: string | null;
  createdAt: string;
  problem: RevisionProblemData;
  reviewHistory?: RevisionReviewHistoryItem[];
}

export interface RevisionDeckStats {
  totalCards: number;
  dueTodayCount: number;
  masteredCount: number;
  learnedMistakeCount: number;
  nextDueDate: string | null;
}

export interface RevisionDeckResponse {
  cards: RevisionCardDTO[];
  dueCards: RevisionCardDTO[];
  stats: RevisionDeckStats;
}
