import { readableErrors } from '@/lib/judge/errors';
import { ExecutionErrorCode, ExecutionVerdict, PistonResult } from './types';
import { callFreeModelJSON, hasFreeModelProvider } from './freemodel';
import { PreparedProgram, prepareProgram } from './judge/harness';

// Judge0 Language ID Mapping (ce.judge0.com)
export const JUDGE0_LANGUAGE_MAP: Record<string, number> = {
  python: 71,       // Python (3.8.1 / 3.11 / 3.12)
  python3: 71,
  py: 71,
  cpp: 54,          // C++ (GCC 9.2.0 / 14.1.0)
  'c++': 54,
  javascript: 63,   // JavaScript (Node.js 12.14.0 / 18 / 20)
  js: 63,
  java: 62,         // Java (OpenJDK 13.0.1 / 17)
  go: 60,           // Go (1.13.5 / 1.22.0)
  golang: 60,
};

export function isSupportedLanguage(language: string): boolean {
  return Boolean(JUDGE0_LANGUAGE_MAP[language.trim().toLowerCase()]);
}

function normalizeJudge0Endpoint(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    const cleanPath = url.pathname.replace(/\/+$/, '');
    url.pathname = cleanPath.endsWith('/submissions') ? cleanPath : `${cleanPath}/submissions`;
    if (!url.searchParams.has('wait')) {
      url.searchParams.set('wait', 'true');
    }
    return url.toString();
  } catch {
    const [base, query = ''] = trimmed.split('?');
    const cleanBase = base.replace(/\/+$/, '');
    const pathWithSubmissions = cleanBase.endsWith('/submissions') ? cleanBase : `${cleanBase}/submissions`;
    const params = new URLSearchParams(query);
    if (!params.has('wait')) {
      params.set('wait', 'true');
    }
    const qs = params.toString();
    return qs ? `${pathWithSubmissions}?${qs}` : pathWithSubmissions;
  }
}

const PISTON_LANGUAGE_MAP: Record<string, string> = {
  python: 'python',
  python3: 'python',
  py: 'python',
  cpp: 'c++',
  'c++': 'c++',
  javascript: 'javascript',
  js: 'javascript',
  java: 'java',
  go: 'go',
  golang: 'go',
};

const PISTON_VERSION_MAP: Record<string, string> = {
  python: '3.10.0',
  'c++': '10.2.0',
  javascript: '18.15.0',
  java: '15.0.2',
  go: '1.16.2',
};

export interface Judge0Response {
  status?: { id?: number; description?: string };
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | number | null;
  memory?: number | null;
}

interface PistonResponse {
  language?: string;
  version?: string;
  compile?: { code?: number; stdout?: string | null; stderr?: string | null; output?: string | null };
  run?: { code?: number; signal?: string | null; stdout?: string | null; stderr?: string | null; output?: string | null };
}

interface FallbackEvaluation {
  verdict: ExecutionVerdict;
  stdout: string;
  stderr: string;
  executionTime: number;
  memory: number;
}

/**
 * Robust Code Execution Engine using Judge0 CE Cloud Engine
 * Executes Python, C++, JavaScript, Java, and Go in isolated sandboxes with zero auth/keys required.
 */
const MAX_OUTPUT_CHARS = 65_536;

function truncateOutput(value: string): string {
  if (value.length <= MAX_OUTPUT_CHARS) return value;
  return `${value.slice(0, MAX_OUTPUT_CHARS)}\n...[output truncated]`;
}

class ExecutionProviderError extends Error {
  constructor(
    public readonly errorCode: ExecutionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ExecutionProviderError';
  }
}

function classifyProviderError(error: unknown): ExecutionErrorCode {
  if (error instanceof ExecutionProviderError) return error.errorCode;
  if (error instanceof Error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError' || /timeout|aborted/i.test(error.message)) {
      return 'PROVIDER_TIMEOUT';
    }
    if (error instanceof SyntaxError || /json/i.test(error.message)) {
      return 'INVALID_PROVIDER_RESPONSE';
    }
  }
  return 'PROVIDER_CONNECTION_ERROR';
}

export async function executeCode(
  language: string,
  code: string,
  stdin: string = '',
  problemSlug?: string,
  limits?: { timeLimit?: number; memoryLimit?: number },
): Promise<PistonResult> {
  return executeProgram(language, code, prepareProgram(language.toLowerCase(), code, stdin, problemSlug), limits);
}

/** Runs a program built from the user's code, such as one from prepareBatch. Errors are reported in terms of that code. */
export async function executeProgram(
  language: string,
  code: string,
  program: PreparedProgram,
  limits?: { timeLimit?: number; memoryLimit?: number },
): Promise<PistonResult> {
  const normLang = language.toLowerCase();
  const languageId = JUDGE0_LANGUAGE_MAP[normLang] || 71;
  const finalCode = program.code;
  const cpuTimeLimit = limits?.timeLimit && limits.timeLimit > 0 ? Math.min(limits.timeLimit, 10) : 4.0;
  const memoryLimitKb = limits?.memoryLimit && limits.memoryLimit > 0 ? Math.min(limits.memoryLimit * 1024, 512_000) : 256_000;

  const primaryEndpoint = normalizeJudge0Endpoint(
    process.env.JUDGE0_API_URL?.trim() || 'https://ce.judge0.com/submissions?wait=true',
  );
  const secondaryRaw = process.env.JUDGE0_API_URL_2?.trim() || '';
  const secondaryEndpoint = secondaryRaw ? normalizeJudge0Endpoint(secondaryRaw) : '';
  const pistonEndpoint = normalizePistonEndpoint(
    process.env.PISTON_API_URL?.trim() || 'https://emkc.org/api/v2/piston',
  );

  const providers = [
    () => executeWithJudge0(primaryEndpoint, languageId, finalCode, program.stdin, cpuTimeLimit, memoryLimitKb),
    ...(secondaryEndpoint && secondaryEndpoint !== primaryEndpoint
      ? [() => executeWithJudge0(secondaryEndpoint, languageId, finalCode, program.stdin, cpuTimeLimit, memoryLimitKb)]
      : []),
    () => executeWithPiston(pistonEndpoint, normLang, finalCode, program.stdin, cpuTimeLimit, memoryLimitKb),
  ];

  let lastErrorCode: ExecutionErrorCode = 'PROVIDER_CONNECTION_ERROR';
  for (const [index, provider] of providers.entries()) {
    try {
      return withReadableErrors(await provider(), normLang, code, program.lineOffset);
    } catch (error: unknown) {
      lastErrorCode = classifyProviderError(error);
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[Code Execution] provider ${index + 1}/${providers.length} unavailable (${lastErrorCode}): ${message}`);
    }
  }

  if (process.env.NODE_ENV !== 'production' && hasFreeModelProvider()) {
    try {
      return await evaluateWithFallbackModel(normLang, finalCode, program.stdin);
    } catch (error: unknown) {
      console.warn('[Code Execution] fallback evaluator unavailable:', error);
    }
  }

  return unavailableResult(lastErrorCode);
}

function withReadableErrors(result: PistonResult, language: string, code: string, offset: number): PistonResult {
  if (!result.stderr) return result;
  return { ...result, stderr: readableErrors(result.stderr, language, code, offset, result.verdict !== 'Compilation Error') };
}

function buildJudge0Headers(endpoint: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const apiKey = process.env.JUDGE0_API_KEY?.trim();
  if (!apiKey) return headers;

  const rapidApiHost = process.env.JUDGE0_RAPIDAPI_HOST?.trim();
  let isRapidApi = Boolean(rapidApiHost);
  let isOnlineCompiler = false;
  try {
    const hostname = new URL(endpoint).hostname;
    if (!isRapidApi) {
      isRapidApi = hostname.includes('rapidapi.com');
    }
    isOnlineCompiler = hostname.includes('onlinecompiler.io');
  } catch {
    isOnlineCompiler = false;
  }

  if (isRapidApi) {
    headers['X-RapidAPI-Key'] = apiKey;
    headers['X-RapidAPI-Host'] = rapidApiHost || new URL(endpoint).host;
  } else if (isOnlineCompiler) {
    headers['Authorization'] = apiKey;
  } else {
    headers['X-Auth-Token'] = apiKey;
  }
  return headers;
}

/** Longest a single run waits for a judge that is at its concurrency or per-minute limit. */
const MAX_BUSY_WAIT_MS = 8_000;

/**
 * How long a busy judge asked us to wait. A refused run was never started, so
 * sending it again is safe. No Retry-After means waiting will not help, for
 * example when the monthly allowance is spent.
 */
function busyWaitMs(response: Response): number | null {
  if (response.status !== 429 && response.status !== 503) return null;
  const header = response.headers.get('retry-after')?.trim();
  if (!header) return null;
  const seconds = Number(header);
  const wait = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(wait) ? Math.max(wait, 250) : null;
}

async function executeWithJudge0(
  endpoint: string,
  languageId: number,
  sourceCode: string,
  stdin: string,
  cpuTimeLimit: number,
  memoryLimitKb: number,
): Promise<PistonResult> {
  const body = JSON.stringify({
    source_code: sourceCode,
    language_id: languageId,
    stdin,
    cpu_time_limit: cpuTimeLimit,
    memory_limit: memoryLimitKb,
    max_file_size: 1024,
  });
  const send = () => fetch(endpoint, {
    method: 'POST',
    headers: buildJudge0Headers(endpoint),
    // Room for the queue and the compiler on top of the run itself.
    signal: AbortSignal.timeout(Math.max(12_000, cpuTimeLimit * 1000 + 10_000)),
    body,
  });

  let response = await send();
  const retryUntil = Date.now() + MAX_BUSY_WAIT_MS;
  for (let wait = busyWaitMs(response); wait !== null && Date.now() + wait <= retryUntil; wait = busyWaitMs(response)) {
    await response.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, wait));
    response = await send();
  }

  if (!response.ok) {
    throw new ExecutionProviderError('PROVIDER_HTTP_ERROR', `Judge0 HTTP ${response.status}`);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ExecutionProviderError('INVALID_PROVIDER_RESPONSE', 'Judge0 returned invalid JSON');
  }
  return parseJudge0Response(payload as Judge0Response);
}

async function executeWithPiston(
  endpoint: string,
  language: string,
  sourceCode: string,
  stdin: string,
  cpuTimeLimit: number,
  memoryLimitKb: number,
): Promise<PistonResult> {
  const pistonLanguage = PISTON_LANGUAGE_MAP[language] || 'python';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      language: pistonLanguage,
      version: PISTON_VERSION_MAP[pistonLanguage] || '*',
      files: [{ name: 'Main', content: sourceCode }],
      stdin,
      args: [],
      run_timeout: Math.round(cpuTimeLimit * 1000),
      compile_timeout: 10000,
      run_memory_limit: memoryLimitKb * 1024,
    }),
  });

  if (!response.ok) {
    throw new ExecutionProviderError('PROVIDER_HTTP_ERROR', `Piston HTTP ${response.status}`);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ExecutionProviderError('INVALID_PROVIDER_RESPONSE', 'Piston returned invalid JSON');
  }
  return parsePistonResponse(payload as PistonResponse);
}

async function evaluateWithFallbackModel(language: string, sourceCode: string, stdin: string): Promise<PistonResult> {
  const startedAt = Date.now();
  const evaluation = await callFreeModelJSON<FallbackEvaluation>({
    systemInstruction: [
      'You are a deterministic code execution compatibility service.',
      'Emulate the submitted program for the provided stdin exactly. Do not explain your work.',
      'Return JSON only with verdict, stdout, stderr, executionTime, and memory.',
      'Use verdict Accepted when the program can produce output, Runtime Error for an obvious runtime failure, and Compilation Error for invalid source.',
      'Never add markdown or commentary to stdout.',
    ].join(' '),
    userInstruction: JSON.stringify({ language, stdin, sourceCode: sourceCode.slice(0, 60_000) }),
    temperature: 0,
    maxTokens: 1200,
    timeoutMs: 10_000,
    fallbackJson: {
      verdict: 'Runtime Error',
      stdout: '',
      stderr: 'Code execution service is temporarily busy. Please try again in a moment.',
      executionTime: 0,
      memory: 0,
    },
  });

  const verdict = isExecutionVerdict(evaluation.verdict) ? evaluation.verdict : 'Runtime Error';
  return {
    status: verdict === 'Accepted' ? 'success' : 'error',
    stdout: typeof evaluation.stdout === 'string' ? evaluation.stdout.trim() : '',
    stderr: typeof evaluation.stderr === 'string' ? evaluation.stderr.trim() : '',
    executionTime: Number.isFinite(evaluation.executionTime) ? evaluation.executionTime : (Date.now() - startedAt) / 1000,
    memory: Number.isFinite(evaluation.memory) ? evaluation.memory : 0,
    verdict,
  };
}

function parsePistonResponse(data: PistonResponse): PistonResult {
  if (!data || typeof data !== 'object' || (!data.run && !data.compile)) {
    throw new ExecutionProviderError('INVALID_PROVIDER_RESPONSE', 'Piston response missing run/compile payload');
  }
  const compile = data.compile;
  const run = data.run || {};
  const stdout = truncateOutput(String(run.stdout || run.output || '').trim());
  const stderr = truncateOutput(String(run.stderr || run.output || compile?.stderr || compile?.output || '').trim());

  if (compile && typeof compile.code === 'number' && compile.code !== 0) {
    return { status: 'error', stdout: '', stderr, executionTime: 0, memory: 0, verdict: 'Compilation Error' };
  }
  if (run.signal || (typeof run.code === 'number' && run.code !== 0)) {
    const timedOut = /time|tle|timeout/i.test(`${run.signal || ''} ${stderr}`);
    return { status: 'error', stdout, stderr, executionTime: 0, memory: 0, verdict: timedOut ? 'TLE' : 'Runtime Error' };
  }
  return { status: 'success', stdout, stderr, executionTime: 0.01, memory: 0, verdict: 'Accepted' };
}

function normalizePistonEndpoint(value: string): string {
  const trimmed = value.replace(/\/+$/, '');
  return trimmed.endsWith('/execute') ? trimmed : `${trimmed}/execute`;
}

function isExecutionVerdict(value: unknown): value is ExecutionVerdict {
  return value === 'Accepted' || value === 'Wrong Answer' || value === 'Compilation Error' || value === 'Runtime Error' || value === 'TLE';
}

function unavailableResult(errorCode: ExecutionErrorCode = 'PROVIDER_CONNECTION_ERROR'): PistonResult {
  return {
    status: 'error',
    stdout: '',
    stderr: 'Code execution service is temporarily unavailable. Please try again in a moment.',
    executionTime: 0,
    memory: 0,
    verdict: 'Judge Unavailable',
    infrastructureError: true,
    errorCode,
  };
}

function parseJudge0Response(data: Judge0Response): PistonResult {
  if (!data || typeof data !== 'object' || typeof data.status?.id !== 'number') {
    throw new ExecutionProviderError('INVALID_PROVIDER_RESPONSE', 'Judge0 response missing numeric status.id');
  }
  const statusId = data.status.id;
  if (statusId < 3 || statusId > 12) {
    throw new ExecutionProviderError('INVALID_PROVIDER_RESPONSE', `Judge0 infrastructure/non-terminal status ${statusId}`);
  }
  const stdout = truncateOutput((data.stdout || '').trim());
  const stderr = truncateOutput((data.stderr || data.compile_output || data.message || '').trim());
  const executionTime = data.time ? parseFloat(String(data.time)) : 0.01;
  const memory = data.memory ? Math.round(data.memory / 1024 * 10) / 10 : 4.5;

  let verdict: ExecutionVerdict = 'Accepted';

  if (statusId === 3) {
    verdict = 'Accepted';
  } else if (statusId === 4) {
    verdict = 'Wrong Answer';
  } else if (statusId === 5) {
    verdict = 'TLE';
  } else if (statusId === 6) {
    verdict = 'Compilation Error';
  } else {
    verdict = 'Runtime Error';
  }

  return {
    status: statusId === 3 ? 'success' : 'error',
    stdout,
    stderr,
    executionTime,
    memory,
    verdict,
  };
}
