/**
 * Makes the hidden tests in hidden-tests.json.
 *
 *   npm run judge:local                                   (in another terminal)
 *   JUDGE0_API_URL=http://127.0.0.1:2358/submissions?wait=true npm run catalog:tests
 *   ... npm run catalog:tests -- --slug=two-sum,3sum      only these questions
 *   npm run catalog:rewrite                               puts the tests into the catalogue
 *
 * For every question, many small random inputs are answered by the editorial solution in every
 * language we have. An input only counts when all of them agree. Then the Python solution is broken
 * in many small ways (lib/mutations.ts), and the inputs that expose the most broken versions are
 * kept, together with the corner cases and the large inputs.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { prepareProgram } from '../../../lib/judge/harness';
import { expandInput } from '../../../lib/judge/largeInput';
import { answerMatches, judgeTests, TestOutcome } from '../../../lib/judge/run';
import { RANDOM_PROBLEMS } from '../../../lib/judge/checkers';
import { severalRightAnswers } from '../../../lib/output';
import { listMutations } from '../../../lib/mutations';
import { GENERATORS, Rand } from './random';
import './part1';
import './part2';
import './part3';
import './part4';

type Test = { input: string; expectedOutput: string; isSample: boolean };
interface Problem { slug: string; statement: string; editorial: string; testCases: Test[] }
type Hidden = Record<string, Array<[string, string]>>;

const root = path.join(__dirname, '../../..');
const hiddenPath = path.join(__dirname, 'hidden-tests.json');
const option = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=');

const FENCES = { python: 'python', cpp: 'cpp', go: 'go', java: 'java', javascript: 'js' } as const;
const RANDOM_INPUTS = Number(option('random') ?? 160);
const SMALL_TESTS = 12;
const MOST_TESTS = 20;
/** Seconds the reference solution may need for one large input, well below the limits in run.ts. */
const SLOWEST: Record<string, number> = { python: 2, cpp: 0.8, go: 0.8, java: 1.5, javascript: 1.5 };
/** An expected answer must be short enough to store, or long enough to be a digest in every language. */
const LONGEST_ANSWER = 3000;

const dataset = JSON.parse(fs.readFileSync(path.join(root, 'prisma/seedData/leetcode400.json'), 'utf8')) as Problem[];
const hidden: Hidden = fs.existsSync(hiddenPath) ? JSON.parse(fs.readFileSync(hiddenPath, 'utf8')) : {};

const solutionsOf = (problem: Problem) => Object.entries(FENCES).flatMap(([language, fence]) => {
  const code = problem.editorial.match(new RegExp('^#### .+\\n+```' + fence + '\\n([\\s\\S]*?)^```', 'm'))?.[1];
  return code ? [{ language, code }] : [];
});

/** Writes arguments the way the question's own examples do. */
function written(sample: string, args: unknown[], raw = false): string {
  const text = (value: unknown) => (raw ? String(value) : JSON.stringify(value));
  if (/^\["/.test(sample) && sample.includes('\n')) return args.length === 1 ? text(args[0]) : args.map(text).join('\n');
  // Names at the top level, in order.
  const names: string[] = [];
  let depth = 0; let quoted = false;
  for (let i = 0; i < sample.length; i += 1) {
    const char = sample[i];
    if (quoted) { if (char === '\\') i += 1; else if (char === '"') quoted = false; } else if (char === '"') quoted = true;
    else if ('[{('.includes(char)) depth += 1;
    else if (']})'.includes(char)) depth -= 1;
    else if (depth === 0 && (i === 0 || /[\s,]/.test(sample[i - 1]))) { const name = sample.slice(i).match(/^([A-Za-z_]\w*)\s*=/)?.[1]; if (name) names.push(name); }
  }
  if (names.length === 0 && args.length === 1) return text(args[0]);
  if (names.length !== args.length) throw new Error(`needs ${names.join(', ')}, got ${args.length} values`);
  return names.map((name, i) => `${name} = ${text(args[i])}`).join(', ');
}

async function lab(programs: string[], inputs: string[]): Promise<Array<Array<string | null> | null>> {
  const child = spawn('python3', ['-I', path.join(__dirname, 'mutant_lab.py')], { stdio: ['pipe', 'pipe', 'inherit'] });
  let out = '';
  child.stdout.on('data', (chunk) => { out += chunk; });
  child.stdin.on('error', () => undefined);
  child.stdin.end(JSON.stringify({ programs, inputs, limit: 0.3 }));
  await new Promise((resolve) => child.on('close', resolve));
  try { return JSON.parse(out); } catch { return programs.map(() => null); }
}

const hash = (text: string) => [...text].reduce((sum, char) => (Math.imul(sum, 31) + char.charCodeAt(0)) | 0, 7);

interface Result { slug: string; tests: Array<[string, string]>; notes: string[]; mutants: number; before: number; after: number }

async function build(problem: Problem): Promise<Result> {
  const { slug } = problem;
  const notes: string[] = [];
  const generator = GENERATORS.get(slug)!;
  const old = new Set((hidden[slug] ?? []).map(([input]) => input));
  const own = problem.testCases.filter((test) => !old.has(test.input));
  const solutions = solutionsOf(problem);
  const random = new Rand(hash(slug));
  const sample = own[0].input;

  const inputs = new Set<string>();
  const edges = generator.edge.map((args) => written(sample, args));
  edges.forEach((input) => inputs.add(input));
  for (let i = 0; i < RANDOM_INPUTS; i += 1) inputs.add(written(sample, generator.small(random)));
  own.forEach((test) => inputs.delete(test.input));
  const large = generator.large.map((args) => written(sample, args, true));

  /** Answers from every language. An answer that differs from the first language's makes the input unusable. */
  const answered = async (texts: string[], isLarge: boolean) => {
    const asked = texts.map((input) => ({ input, expectedOutput: '?', isSample: false }));
    const byLanguage = new Map<string, Map<string, TestOutcome>>();
    for (const { language, code } of solutions) {
      const given = new Map<string, TestOutcome>();
      const size = isLarge ? 1 : 60;
      for (let at = 0; at < asked.length; at += size) {
        let rest = asked.slice(at, at + size);
        while (rest.length) {
          const report = await judgeTests(language, code, rest, { slug, statement: '' });
          if (report.unavailable) throw new Error(`the judge is not available: ${report.unavailable.stderr}`);
          for (const outcome of report.outcomes) given.set(outcome.test.input, outcome);
          if (report.verdict === 'Compilation Error') { notes.push(`${language} does not compile: ${report.failed!.error.slice(0, 200)}`); rest = []; break; }
          rest = rest.filter((test) => !given.has(test.input));
        }
        if (notes.some((note) => note.startsWith(`${language} does not compile`))) break;
      }
      byLanguage.set(language, given);
    }
    const good: Test[] = [];
    let split = 0;
    for (const input of texts) {
      const results = [...byLanguage].map(([language, given]) => ({ language, outcome: given.get(input) })).filter((item) => item.outcome);
      const works = (outcome?: TestOutcome) => outcome && (outcome.verdict === 'Accepted' || outcome.verdict === 'Wrong Answer');
      const first = results.find(({ outcome }) => works(outcome));
      if (!first) { notes.push(`no answer: ${input.slice(0, 120)} ${results[0]?.outcome?.verdict} ${results[0]?.outcome?.error.split('\n').slice(-1)[0].slice(0, 120)}`); continue; }
      const test = { input, expectedOutput: first.outcome!.answer, isSample: false };
      const expanded = expandInput(input);
      const against = results.filter(({ outcome }) => !works(outcome) || !answerMatches(outcome!.answer, test, problem, expanded));
      if (against.length && !(RANDOM_PROBLEMS.has(slug) && against.every(({ outcome }) => works(outcome)))) {
        split += 1;
        if (split <= 3 || isLarge) notes.push(`${isLarge ? 'LARGE ' : ''}languages disagree: ${input.slice(0, 160)} ${results.map(({ language, outcome }) => `${language}=${works(outcome) ? outcome!.answer.slice(0, 50) : `${outcome!.verdict} ${outcome!.error.trim().split('\n').slice(-1)[0].slice(0, 100)}`}`).join(' ')}`);
        continue;
      }
      if (isLarge) {
        const slow = results.filter(({ language, outcome }) => outcome!.time > SLOWEST[language]);
        if (slow.length) { notes.push(`LARGE too slow: ${input.slice(0, 100)} ${slow.map(({ language, outcome }) => `${language} ${outcome!.time}s`).join(', ')}`); continue; }
      }
      const packed = test.expectedOutput.replace(/ /g, '').length;
      const isDigest = test.expectedOutput.startsWith('#cf:');
      if (isDigest && severalRightAnswers(problem)) { notes.push(`LARGE answer must be short, because others are right too: ${input.slice(0, 80)}`); continue; }
      if ((!isDigest && packed > LONGEST_ANSWER) || (isDigest && Number(test.expectedOutput.split(':')[1]) < 5000)) { notes.push(`${isLarge ? 'LARGE ' : ''}answer has an awkward length: ${input.slice(0, 80)}`); continue; }
      good.push(test);
    }
    if (split > 3) notes.push(`${split} of ${texts.length} inputs had different answers`);
    return good;
  };

  const small = await answered([...inputs], false);
  const big = large.length ? await answered(large, true) : [];

  // Break the Python solution and see which input notices.
  const python = solutions.find(({ language }) => language === 'python');
  const chosen: Test[] = [];
  let mutants = 0; let before = 0; let after = 0;
  if (python && !RANDOM_PROBLEMS.has(slug)) {
    const all = [...own, ...small];
    const programs = listMutations(python.code, 'python').slice(0, 60).map((mutation) => prepareProgram('python', mutation.code, all[0].input, slug).code);
    const requests = all.map((test) => prepareProgram('python', python.code, test.input, slug).stdin);
    const [base, ...rows] = await lab([prepareProgram('python', python.code, all[0].input, slug).code, ...programs], requests);
    const noticed: Array<Set<number>> = all.map(() => new Set());
    rows.forEach((row, mutant) => row?.forEach((answer, at) => {
      if (answer === base?.[at]) return;
      if (answer === null || !answerMatches(answer, all[at], problem, all[at].input)) noticed[at].add(mutant);
    }));
    const open = new Set(noticed.flatMap((set) => [...set]));
    mutants = open.size;
    own.forEach((_test, at) => noticed[at].forEach((mutant) => open.delete(mutant)));
    before = mutants - open.size;
    const left = new Map(small.map((test, i) => [test, noticed[own.length + i]]));
    while (open.size && chosen.length < MOST_TESTS) {
      let best: Test | null = null; let most = 0;
      for (const [test, set] of left) {
        const gain = [...set].filter((mutant) => open.has(mutant)).length * 1000 - Math.min(900, test.input.length);
        if (gain > most) { most = gain; best = test; }
      }
      if (!best) break;
      chosen.push(best);
      left.get(best)!.forEach((mutant) => open.delete(mutant));
      left.delete(best);
    }
    after = mutants - open.size;
  }
  // Corner cases next, then the random inputs that are longest, which reach the most code.
  const rest = small.filter((test) => !chosen.includes(test));
  const corner = rest.filter((test) => edges.includes(test.input));
  const long = rest.filter((test) => !edges.includes(test.input)).sort((a, b) => b.input.length - a.input.length);
  for (const test of corner) if (chosen.length < MOST_TESTS) chosen.push(test);
  for (let i = 0; chosen.length < SMALL_TESTS && i < long.length; i += 3) chosen.push(long[i]);
  if (small.length < 3) notes.push(`only ${small.length} small tests`);
  return { slug, tests: [...chosen, ...big].map(({ input, expectedOutput }) => [input, expectedOutput]), notes, mutants, before, after };
}

async function main() {
  const only = option('slug')?.split(',');
  const queue = dataset.filter(({ slug }) => GENERATORS.has(slug) && (!only || only.includes(slug)));
  const unknown = [...GENERATORS.keys()].filter((slug) => !dataset.some((problem) => problem.slug === slug));
  if (unknown.length) throw new Error(`Not in the catalogue: ${unknown.join(', ')}`);
  const results: Result[] = [];
  const worker = async () => {
    for (let problem = queue.shift(); problem; problem = queue.shift()) {
      try {
        const result = await build(problem);
        results.push(result);
        for (const note of result.notes) console.log(`${result.slug}: ${note}`);
      } catch (error) { console.log(`${problem.slug}: FAILED ${error instanceof Error ? error.message : error}`); }
    }
  };
  await Promise.all(Array.from({ length: Number(option('jobs') ?? 6) }, worker));
  // Read again, so that two builds can run at the same time.
  const saved: Hidden = fs.existsSync(hiddenPath) ? JSON.parse(fs.readFileSync(hiddenPath, 'utf8')) : {};
  for (const { slug, tests } of results) saved[slug] = tests;
  const order = new Map(dataset.map(({ slug }, at) => [slug, at]));
  const lines = Object.entries(saved).sort(([a], [b]) => order.get(a)! - order.get(b)!)
    .map(([slug, tests]) => `${JSON.stringify(slug)}: [\n${tests.map((test) => `  ${JSON.stringify(test)}`).join(',\n')}\n]`);
  fs.writeFileSync(hiddenPath, `{\n${lines.join(',\n')}\n}\n`);
  const sum = (pick: (result: Result) => number) => results.reduce((total, result) => total + pick(result), 0);
  console.log(`${results.length} questions, ${sum((r) => r.tests.length)} hidden tests. Broken solutions noticed: ${sum((r) => r.before)} before, ${sum((r) => r.after)} now, of ${sum((r) => r.mutants)}.`);
  if (option('stats')) fs.writeFileSync(option('stats')!, JSON.stringify(results.map(({ slug, mutants, before, after, tests }) => ({ slug, mutants, before, after, tests: tests.length }))));
}

main();
