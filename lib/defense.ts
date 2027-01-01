/**
 * "Defend Your Code": proves someone understands a solution they got accepted. One small thing in
 * their own code is changed, they find an input that breaks it, then predict what the code gives.
 */
import { Defense, Prisma, PrismaClient, Problem, TestCase } from '@prisma/client';
import { isRecipe } from './judge/largeInput';
import { judgeTests } from './judge/run';
import { listMutations, Mutation, pickMutations } from './mutations';
import { outputsEquivalent } from './output';
import { executeCode } from './piston';
import { COUPLED_INPUTS, FieldSpec, generateInput, inferFields } from './stressTest';
import { isInfrastructureFailureVerdict, PistonResult } from './types';

export const DEFENSE_MINUTES = 15;
const ATTACK_ATTEMPTS = 5;
const PREDICT_ATTEMPTS = 2;
const MAX_CANDIDATES = 8;
/** Every run counts against the judge's shared limit, so preparing a round has a fixed budget. */
const MAX_PREPARE_RUNS = 10;
/** Once some change is known to be breakable, only a few more runs are spent looking for a subtler one. */
const ENOUGH_RUNS = 6;
const MAX_PREDICT_RUNS = 3;
const MAX_HIDDEN_TESTS = 12;
const MAX_ANSWER_LENGTH = 60;
export const CRASH = 'error';

export type ProblemWithTests = Problem & { testCases: TestCase[] };
export class JudgeUnavailableError extends Error {}

/** Until the migration has been applied to a database, the feature stays hidden instead of failing. */
export function isMissingTable(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021';
}

async function run(language: string, code: string, input: string, problem: ProblemWithTests): Promise<PistonResult> {
  const result = await executeCode(language, code, input, problem.slug);
  if (result.infrastructureError || isInfrastructureFailureVerdict(result.verdict)) throw new JudgeUnavailableError();
  return result;
}

/** What a run gave, with every crash or timeout written the same way. */
const outcome = (result: PistonResult) => (result.verdict === 'Accepted' ? result.stdout.trim() : CRASH);

/** `expected` is an answer known to be right, so a different right answer also counts as the same. */
const sameOutcome = (actual: string, expected: string, problem: ProblemWithTests, input: string) =>
  actual === expected || (actual !== CRASH && expected !== CRASH && outputsEquivalent(actual, expected, problem, input));

/** Some solutions, such as a one-line formula, have nothing to change. Known without using the judge. */
export const canBeChanged = (code: string, language: string) => listMutations(code, language).length > 0;

export interface PreparedChange {
  mutation: Mutation;
  sampleOutput: string;
}

/**
 * Finds a change that really alters some answer. Changes that survive the first example but fail
 * another test are preferred, because the examples then give nothing away.
 */
export async function prepareChange(code: string, language: string, problem: ProblemWithTests): Promise<PreparedChange | null> {
  // The long inputs are there to catch slow code, which is not what a small change is about.
  const small = problem.testCases.filter((test) => !isRecipe(test.input));
  const tests = [...small.filter((test) => test.isSample), ...small.filter((test) => !test.isSample).slice(0, MAX_HIDDEN_TESTS)];
  if (tests.length === 0) return null;
  let runs = 0;
  let obvious: PreparedChange | null = null;
  for (const mutation of pickMutations(code, language, MAX_CANDIDATES)) {
    if (runs >= (obvious ? ENOUGH_RUNS : MAX_PREPARE_RUNS)) break;
    const report = await judgeTests(language, mutation.code, tests, problem);
    if (report.unavailable) throw new JudgeUnavailableError();
    runs += report.runs;
    const [first] = report.outcomes;
    // Code that no longer compiles, or never ends even on the first example, is no challenge.
    if (first.verdict === 'Compilation Error' || first.verdict === 'TLE') continue;
    const change = { mutation, sampleOutput: first.verdict === 'Runtime Error' ? CRASH : first.answer.trim() };
    if (first.passed) {
      if (report.failed) return change;
    } else if (!obvious || (obvious.sampleOutput === CRASH && change.sampleOutput !== CRASH)) obvious = change;
  }
  return obvious;
}

export function newDefenseData(userId: string, problem: ProblemWithTests, code: string, language: string, change: PreparedChange) {
  return {
    userId,
    problemId: problem.id,
    language,
    originalCode: code,
    changedCode: change.mutation.code,
    changeKind: change.mutation.kind,
    changeLine: change.mutation.line,
    changeBefore: change.mutation.before,
    changeAfter: change.mutation.after,
    sampleOutput: change.sampleOutput,
    attemptsLeft: ATTACK_ATTEMPTS,
    expiresAt: new Date(Date.now() + DEFENSE_MINUTES * 60_000),
  };
}

export interface AttackResult {
  kind: 'broken' | 'same' | 'own-code-crashed';
  ownOutput: string;
  changedOutput: string;
}

export async function runAttack(defense: Defense, problem: ProblemWithTests, input: string): Promise<AttackResult> {
  const [own, changed] = await Promise.all([
    run(defense.language, defense.originalCode, input, problem),
    run(defense.language, defense.changedCode, input, problem),
  ]);
  const ownOutput = outcome(own);
  const changedOutput = outcome(changed);
  if (ownOutput === CRASH) return { kind: 'own-code-crashed', ownOutput, changedOutput };
  return { kind: sameOutcome(changedOutput, ownOutput, problem, input) ? 'same' : 'broken', ownOutput, changedOutput };
}

interface Prediction {
  predictInput: string;
  predictTarget: 'own' | 'changed';
  predictExpected: string;
  attemptsLeft: number;
}

const isTooEasyToGuess = (answer: string) => !answer || ['[]', 'null', 'None', '""', '-1', '0'].includes(answer);

/** Asks about a new input when one can be made up, or else about the changed code on the first example. */
export async function preparePrediction(defense: Defense, problem: ProblemWithTests, usedInput: string): Promise<Prediction> {
  const samples = problem.testCases.filter((test) => test.isSample);
  const fields: FieldSpec[] | null = COUPLED_INPUTS.has(problem.slug) ? null : inferFields(samples.map((sample) => sample.input), problem.constraints, problem.statement);
  if (fields) {
    for (let attempt = 0; attempt < MAX_PREDICT_RUNS; attempt += 1) {
      const input = generateInput(fields, 0.7);
      if (input === usedInput || samples.some((sample) => sample.input.trim() === input)) continue;
      const answer = outcome(await run(defense.language, defense.originalCode, input, problem));
      if (answer === CRASH || isTooEasyToGuess(answer) || answer.length > MAX_ANSWER_LENGTH) continue;
      return { predictInput: input, predictTarget: 'own', predictExpected: answer, attemptsLeft: /^(true|false)$/i.test(answer) ? 1 : PREDICT_ATTEMPTS };
    }
  }
  return {
    predictInput: (samples[0] ?? problem.testCases[0]).input,
    predictTarget: 'changed',
    predictExpected: defense.sampleOutput,
    attemptsLeft: PREDICT_ATTEMPTS,
  };
}

export function isRightPrediction(answer: string, defense: Defense, problem: ProblemWithTests): boolean {
  const expected = defense.predictExpected ?? '';
  const typed = answer.trim();
  if (expected === CRASH) return /^(?:an? )?(?:error|crash(?:es)?)$/i.test(typed);
  if (/^(true|false)$/i.test(expected)) return typed.toLowerCase() === expected.toLowerCase();
  // No input here: the question is what this code gives, not which answers would be right.
  return outputsEquivalent(typed, expected, problem);
}

const KIND_NAMES: Record<string, string> = {
  boundary: 'a comparison at a boundary',
  offset: 'an off-by-one step',
  logic: 'how two conditions combine',
  start: 'a starting value',
  extreme: 'min and max',
  equality: 'an equality check',
  sign: 'adding or subtracting',
  presence: 'a yes or no check',
  flag: 'true and false',
};
export const describeKind = (kind: string) => KIND_NAMES[kind] ?? 'one small change';

/** Ends a round once, and sends a lost one to the Revision Deck. Returns the round as stored. */
export async function finishDefense(prisma: PrismaClient, defense: Defense, problem: ProblemWithTests, passed: boolean): Promise<Defense> {
  const ended = await prisma.defense.updateMany({
    where: { id: defense.id, status: { in: ['ATTACK', 'PREDICT'] } },
    data: { status: passed ? 'PASSED' : 'FAILED', finishedAt: new Date() },
  });
  if (ended.count > 0 && !passed) {
    let topics: unknown = [];
    try { topics = JSON.parse(problem.topicTags || '[]'); } catch { /* Untagged problems use the default pattern. */ }
    const lesson = {
      keyTakeaway: `Your own code, line ${defense.changeLine}: know why it is "${defense.changeBefore}" and not "${defense.changeAfter}". The change was about ${describeKind(defense.changeKind)}.`,
      lastFailureType: 'Defend Your Code: not defended yet',
      interval: 1,
      repetitions: 0,
      dueDate: new Date(),
      learnedAt: new Date(),
    };
    await prisma.revisionCard.upsert({
      where: { userId_problemId: { userId: defense.userId, problemId: problem.id } },
      create: { userId: defense.userId, problemId: problem.id, pattern: (Array.isArray(topics) && typeof topics[0] === 'string' && topics[0]) || 'General DSA', failureCount: 1, ...lesson },
      update: { failureCount: { increment: 1 }, ...lesson },
    });
  }
  return prisma.defense.findUniqueOrThrow({ where: { id: defense.id } });
}

export interface DefenseView {
  id: string;
  language: string;
  status: 'ATTACK' | 'PREDICT' | 'PASSED' | 'FAILED';
  changedCode: string;
  attemptsLeft: number;
  secondsLeft: number;
  breakingInput: string | null;
  prediction: { input: string; target: string } | null;
  /** Hidden until the hint is used or the round has ended. */
  change: { line: number; before: string; after: string; about: string } | null;
  /** The right answer to the prediction, once the round has ended. */
  answer: string | null;
}

export function viewDefense(defense: Defense): DefenseView {
  const ended = defense.status === 'PASSED' || defense.status === 'FAILED';
  return {
    id: defense.id,
    language: defense.language,
    status: defense.status as DefenseView['status'],
    changedCode: defense.changedCode,
    attemptsLeft: defense.attemptsLeft,
    secondsLeft: ended ? 0 : Math.max(0, Math.round((defense.expiresAt.getTime() - Date.now()) / 1000)),
    breakingInput: defense.breakingInput,
    prediction: defense.predictInput ? { input: defense.predictInput, target: defense.predictTarget ?? 'own' } : null,
    change: ended || defense.hintUsed || defense.status === 'PREDICT'
      ? { line: defense.changeLine, before: defense.changeBefore, after: defense.changeAfter, about: describeKind(defense.changeKind) }
      : null,
    answer: ended ? defense.predictExpected : null,
  };
}
