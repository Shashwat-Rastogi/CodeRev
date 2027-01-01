/**
 * Runs a solution against many tests. Every judge run counts against a shared limit (60 a minute on
 * the free plan), so all tests of a submission go into one run: the harness answers them one after
 * another and writes a tagged line around each answer.
 */
import { randomBytes } from 'node:crypto';
import { ComparisonProblem, outputsEquivalent } from '../output';
import { executeCode, executeProgram } from '../piston';
import { ExecutionVerdict, isInfrastructureFailureVerdict, PistonResult } from '../types';
import { prepareBatch } from './harness';
import { expandInput, isRecipe } from './largeInput';

export interface JudgeTest { input: string; expectedOutput: string; isSample: boolean }

export interface TestOutcome<T extends JudgeTest = JudgeTest> {
  test: T;
  passed: boolean;
  verdict: ExecutionVerdict;
  /** What the function returned. */
  answer: string;
  /** What the solution printed itself while it worked on this test. */
  printed: string;
  error: string;
  /** Seconds. */
  time: number;
}

export interface JudgeReport<T extends JudgeTest = JudgeTest> {
  /** Set when the judge itself failed. Nothing is known about the code then. */
  unavailable: PistonResult | null;
  verdict: ExecutionVerdict;
  /** In the order the tests ran. A crash or a timeout ends the list, because later tests never ran. */
  outcomes: TestOutcome<T>[];
  failed: TestOutcome<T> | null;
  passedCount: number;
  /** Seconds for the whole run. */
  time: number;
  memory: number;
  /** How many runs of the shared judge limit this used. */
  runs: number;
}

/** Seconds for all tests together. Reference solutions stay far below this; the large tests are there to catch slow code. */
const TIME_LIMITS: Record<string, number> = { cpp: 5, 'c++': 5, go: 5, golang: 5, java: 8, javascript: 8, js: 8 };
const MEMORY_LIMIT_MB = 500;
/** Programs that read the input themselves need a run for each test. */
const MAX_SEPARATE_RUNS = 8;

const LEFTOVER_NOTE = 'This test passes when it runs alone, so something is left over from an earlier test. Create global, static and default-argument values inside your function instead.';
const SILENT_EXIT = 'The program stopped before it returned an answer.';
const TOO_MUCH_OUTPUT = 'The program printed too much output. Remove debug prints and submit again.';

/** Seconds for all tests of one submission together. */
export const timeLimitFor = (language: string) => TIME_LIMITS[language.trim().toLowerCase()] ?? 10;
const limitsFor = (language: string) => ({ timeLimit: timeLimitFor(language), memoryLimit: MEMORY_LIMIT_MB });

/** Examples first, then from short to long, so the failure that is reported is the easiest one to follow. */
export function inRunningOrder<T extends JudgeTest>(tests: T[]): T[] {
  const weight = (test: T) => (test.isSample ? 0 : isRecipe(test.input) ? 2e6 + test.input.length : 1e6 + Math.min(test.input.length, 9e5));
  return tests.map((test, at) => ({ test, at })).sort((a, b) => weight(a.test) - weight(b.test) || a.at - b.at).map(({ test }) => test);
}

/** `expected` may be a digest, see DIGEST_OVER. */
export function answerMatches(answer: string, test: JudgeTest, problem: ComparisonProblem, input = expandInput(test.input)): boolean {
  if (test.expectedOutput.startsWith('#cf:')) return answer === test.expectedOutput;
  return outputsEquivalent(answer, test.expectedOutput, problem, input);
}

interface Answer { answer: string; printed: string; time: number }

/** Reads the tagged lines. Only answers that are followed by another tag are known to be complete. */
function readAnswers(stdout: string, tag: string): { answers: Answer[]; finished: boolean; started: boolean } {
  const marks = [...stdout.matchAll(new RegExp(`^${tag}([SEZ])(\\d*)(?: (\\d+))?\\r?$`, 'gm'))];
  const answers: Answer[] = [];
  for (let i = 0; i + 1 < marks.length; i += 1) {
    if (marks[i][1] !== 'E') continue;
    const text = stdout.slice(marks[i].index + marks[i][0].length, marks[i + 1].index).trim();
    const printed = i > 0 && marks[i - 1][1] === 'S' ? stdout.slice(marks[i - 1].index + marks[i - 1][0].length, marks[i].index).trim() : '';
    answers.push({ answer: text, printed, time: Number(marks[i][3] ?? 0) / 1000 });
  }
  return { answers, finished: marks.at(-1)?.[1] === 'Z', started: marks.length > 0 };
}

/** Printed by the test that never finished. */
const lastPrinted = (stdout: string, tag: string) => stdout.slice(stdout.lastIndexOf(`${tag}S`)).split('\n').slice(1).join('\n').trim();

export async function judgeTests<T extends JudgeTest>(
  language: string,
  code: string,
  tests: T[],
  problem: ComparisonProblem,
): Promise<JudgeReport<T>> {
  const ordered = inRunningOrder(tests);
  const inputs = ordered.map((test) => expandInput(test.input));
  const report: JudgeReport<T> = { unavailable: null, verdict: 'Accepted', outcomes: [], failed: null, passedCount: 0, time: 0, memory: 0, runs: 0 };
  const limits = limitsFor(language);

  const count = (result: PistonResult) => {
    report.runs += 1;
    if (result.infrastructureError || isInfrastructureFailureVerdict(result.verdict)) report.unavailable = result;
    report.time += result.executionTime;
    report.memory = Math.max(report.memory, result.memory);
  };
  const add = (at: number, verdict: ExecutionVerdict, { answer = '', printed = '', time = 0 }: Partial<Answer>, error = '') => {
    const passed = verdict === 'Accepted';
    const outcome = { test: ordered[at], passed, verdict, answer, printed, error, time };
    report.outcomes.push(outcome);
    if (passed) report.passedCount += 1;
    else if (!report.failed) { report.failed = outcome; report.verdict = verdict; }
  };
  const compare = (at: number, given: Answer) =>
    add(at, answerMatches(given.answer, ordered[at], problem, inputs[at]) ? 'Accepted' : 'Wrong Answer', given);

  const tag = `cf${randomBytes(8).toString('hex')}_`;
  const program = prepareBatch(language.toLowerCase(), code, inputs, problem.slug, tag);
  if (!program) {
    const few = ordered.length <= MAX_SEPARATE_RUNS
      ? ordered.map((_test, at) => at)
      : [...Array(MAX_SEPARATE_RUNS - 1).keys(), ordered.length - 1];
    for (const at of few) {
      const result = await executeCode(language, code, inputs[at], problem.slug);
      count(result);
      if (report.unavailable) return report;
      const given = { answer: result.stdout, printed: '', time: result.executionTime };
      if (result.verdict !== 'Accepted') add(at, result.verdict, given, result.verdict === 'TLE' ? 'Time Limit Exceeded' : result.stderr);
      // A digest cannot be compared with a program's own output.
      else if (ordered[at].expectedOutput.startsWith('#cf:')) add(at, 'Accepted', given);
      else compare(at, given);
      if (report.failed) break;
    }
    return report;
  }

  const result = await executeProgram(language, code, program, limits);
  count(result);
  if (report.unavailable) return report;
  if (result.verdict === 'Compilation Error') {
    add(0, 'Compilation Error', { answer: result.stdout }, result.stderr);
    return report;
  }

  const { answers, finished, started } = readAnswers(result.stdout, tag);
  answers.forEach((given, at) => compare(at, given));
  let stoppedAt = answers.length;
  if (result.verdict === 'TLE' && !started) {
    // Some judges drop the output of a program they had to stop. Check whether the examples work, and
    // blame the slowest test when they do, so that nobody looks for a fault in an easy example.
    const easy = ordered.filter((test) => test.isSample).length;
    const checked = easy > 0 && easy < ordered.length ? prepareBatch(language.toLowerCase(), code, inputs.slice(0, easy), problem.slug, tag) : null;
    const again = checked && await executeProgram(language, code, checked, limits);
    if (again) count(again);
    if (report.unavailable) return report;
    const given = again?.verdict === 'Accepted' ? readAnswers(again.stdout, tag).answers : [];
    if (given.length === easy && easy > 0) {
      given.forEach((answer, at) => compare(at, answer));
      stoppedAt = ordered.length - 1;
    }
  }
  if (stoppedAt < ordered.length) {
    const printed = started ? lastPrinted(result.stdout, tag) : result.stdout;
    if (result.verdict === 'TLE') add(stoppedAt, 'TLE', { printed }, 'Time Limit Exceeded');
    else if (result.verdict !== 'Accepted') add(stoppedAt, result.verdict, { printed }, result.stderr);
    else add(stoppedAt, 'Runtime Error', { printed }, finished || !/output truncated\]$/.test(result.stdout) ? SILENT_EXIT : TOO_MUCH_OUTPUT);
  }

  // A wrong answer or crash after the first test may come from values an earlier test left behind.
  const { failed } = report;
  const failedAt = failed ? ordered.indexOf(failed.test) : 0;
  if (failed && failedAt > 0 && (failed.verdict === 'Wrong Answer' || failed.verdict === 'Runtime Error') && keepsState(language, code)) {
    const alone = prepareBatch(language.toLowerCase(), code, [inputs[failedAt]], problem.slug, tag);
    const retry = alone && await executeProgram(language, code, alone, limits);
    if (retry) report.runs += 1;
    if (retry && retry.verdict === 'Accepted' && !retry.infrastructureError) {
      const [given] = readAnswers(retry.stdout, tag).answers;
      if (given && answerMatches(given.answer, failed.test, problem, inputs[failedAt])) failed.error = [failed.error, LEFTOVER_NOTE].filter(Boolean).join('\n\n');
    }
  }
  return report;
}

/** The answer as people should see it: a long one is only known by its length. */
export const shownAnswer = ({ answer }: Pick<TestOutcome, 'answer'>) =>
  answer.replace(/^#cf:(\d+):[0-9a-f]{8}$/, (_digest, length: string) => `(a long answer with ${Number(length).toLocaleString('en-US')} characters)`);

/** Whether the code may hold values between calls. Only then is the extra run worth it. */
export function keepsState(language: string, code: string): boolean {
  const name = language.trim().toLowerCase();
  if (name.startsWith('py')) return pythonKeepsState(code);
  if (name === 'java') return /\bstatic\b/.test(code);
  if (name.startsWith('go')) return /^var\s/m.test(code);
  if (name.startsWith('js') || name === 'javascript') return /^(?:let|var|const)\s/m.test(code);
  return /\bstatic\b|^(?:[A-Za-z_][\w:<>,\s*&]*\s)[A-Za-z_]\w*(?:\s*\[[^\]]*\])*\s*(?:=[^;]*|\{[^;]*\})?;/m.test(code);
}

/** Values of the file or a class, `global`, a changeable default argument or a cache. */
function pythonKeepsState(code: string): boolean {
  if (/\bglobal\s|^\s*def\b[^\n]*=\s*(?:\[\]|\{\}|set\(\))\s*[,)]|@(?:\w+\.)?(?:lru_)?cache\b/m.test(code)) return true;
  // The lines around the current one that open a block, from the outside in.
  const open: Array<{ indent: number; isClass: boolean }> = [];
  for (const line of code.split('\n')) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const indent = line.search(/\S/);
    while (open.length > 0 && open[open.length - 1].indent >= indent) open.pop();
    if (/^\s*[A-Za-z_]\w*(?:\s*:[^=\n]+)?\s*=(?!=)/.test(line) && open.every((block) => block.isClass)) return true;
    if (/:\s*(?:#.*)?$/.test(line)) open.push({ indent, isClass: /^\s*class\b/.test(line) });
  }
  return false;
}
