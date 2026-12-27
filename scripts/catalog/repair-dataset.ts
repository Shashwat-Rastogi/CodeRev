/**
 * Rebuilds starter templates and test cases in prisma/seedData/leetcode400.json.
 *
 *  - starter code uses the real function signature from the reference solution
 *  - test cases come from the examples in the problem's own statement
 *  - each case is checked by running the reference solution where one still runs
 *  - problems that cannot be graded fairly end up with no test cases, and the
 *    app then says that automatic judging is unavailable instead of failing a
 *    correct answer
 *
 * Needs an execution endpoint, see scripts/local-judge.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseJudgeInput } from '../../lib/judge/input';
import { outputsEquivalent } from '../../lib/output';
import { executeCode } from '../../lib/piston';
import { manualSignature } from './manualSignatures';
import { readDesignSignature, readSignature } from './signature';
import { designTemplates, functionTemplates, Templates } from './templates';

interface TestCase { input: string; expectedOutput: string; isSample: boolean; explanation?: string }
interface Problem { slug: string; statement: string; editorial: string; constraints: string; testCases: TestCase[]; codeTemplates: Templates }

const datasetPath = path.join(__dirname, '../../prisma/seedData/leetcode400.json');
const entryPointsPath = path.join(__dirname, '../../lib/judge/entryPoints.json');

/** Any one of several answers is right, so a fixed expected output would reject correct solutions. */
const MANY_ANSWERS = /return any\b|any (?:one )?of (?:them|the)|any valid|multiple (?:valid )?(?:answers|solutions)|(?:answer|solution) is accepted|height-balanced/i;
/** The wording above is incidental here, or the scraped reference is damaged; the official examples have one answer. */
const TRUSTED_EXAMPLES = new Set(['decode-ways', 'bulb-switcher-ii', 'cut-off-trees-for-golf-event', 'reverse-bits', 'decode-ways-ii', 'non-overlapping-intervals', 'shopping-offers', 'number-of-atoms']);
/** Too few or unusable examples in the statement. */
const EXTRA_TESTS: Record<string, Array<[string, string]>> = {
  'integer-to-roman': [['num = 3749', '"MMMDCCXLIX"'], ['num = 58', '"LVIII"'], ['num = 1994', '"MCMXCIV"']],
  'flood-fill': [['image = [[1,1,1],[1,1,0],[1,0,1]], sr = 1, sc = 1, color = 2', '[[2,2,2],[2,2,0],[2,0,1]]'], ['image = [[0,0,0],[0,0,0]], sr = 0, sc = 0, color = 0', '[[0,0,0],[0,0,0]]']],
  'valid-sudoku': [
    ['board = [["5","3",".",".","7",".",".",".","."],["6",".",".","1","9","5",".",".","."],[".","9","8",".",".",".",".","6","."],["8",".",".",".","6",".",".",".","3"],["4",".",".","8",".","3",".",".","1"],["7",".",".",".","2",".",".",".","6"],[".","6",".",".",".",".","2","8","."],[".",".",".","4","1","9",".",".","5"],[".",".",".",".","8",".",".","7","9"]]', 'true'],
    ['board = [["8","3",".",".","7",".",".",".","."],["6",".",".","1","9","5",".",".","."],[".","9","8",".",".",".",".","6","."],["8",".",".",".","6",".",".",".","3"],["4",".",".","8",".","3",".",".","1"],["7",".",".",".","2",".",".",".","6"],[".","6",".",".",".",".","2","8","."],[".",".",".","4","1","9",".",".","5"],[".",".",".",".","8",".",".","7","9"]]', 'false'],
  ],
};
const RANDOMIZED = /\brandom(?:ly)?\b|equally likely|probability/i;

const reference = (problem: Problem, language: string) => problem.editorial.match(new RegExp('```' + language + '\\n([\\s\\S]*?)```'))?.[1];

function cleanExpected(raw: string): string {
  const value = raw.split(/\n\s*\**(?:Explanation|Note|Constraints|Example)\b/i)[0].replace(/\*\*/g, '').trim();
  const prefix = value.match(/^(\d+), nums = \[([^\]]*)\]$/);
  if (prefix) return `${prefix[1]}, nums = [${prefix[2].split(',').slice(0, Number(prefix[1])).join(',')}]`;
  try {
    return JSON.stringify(JSON.parse(value));
  } catch {
    return value;
  }
}

function cleanInput(raw: string): string {
  return raw.replace(/\*\*/g, '').split('\n').map((line) => line.trim()).filter(Boolean).join('\n');
}

function statementExamples(statement: string): TestCase[] {
  const cases: TestCase[] = [];
  const design = /\**Input:?\**:?\s*\n\s*(\["[\s\S]*?\])\s*\n\s*(\[\[[\s\S]*?\]\])\s*\n+\s*\**Output:?\**:?\s*\n\s*(\[[^\n]*\])/g;
  for (const match of statement.matchAll(design)) {
    cases.push({ input: `${match[1].replace(/\n/g, '')}\n${match[2].replace(/\n/g, '')}`, expectedOutput: cleanExpected(match[3]), isSample: true });
  }
  if (cases.length > 0) return cases;
  const example = /\*\*Input:?\*\*:?\s*([\s\S]*?)\n+\s*\*\*Output:?\*\*:?\s*([\s\S]*?)(?=\n\s*\n|\n\s*\**(?:Explanation|Example|Note|Constraints)|$)/g;
  for (const match of statement.matchAll(example)) {
    cases.push({ input: cleanInput(match[1]), expectedOutput: cleanExpected(match[2]), isSample: true });
  }
  return cases;
}

function isUsable(test: TestCase, parameterCount: number): boolean {
  if (!test.expectedOutput || test.expectedOutput.includes('\n') || test.input.includes('|')) return false;
  const { names, args } = parseJudgeInput(test.input);
  if (args.some((value) => typeof value === 'string' && /[[\]{}]|\w+ = /.test(value) && !test.input.includes(JSON.stringify(value)))) return false;
  return args.length >= parameterCount && (args.length === parameterCount || names.join() === 'head,pos' || names.length === 0);
}

async function main() {
  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8')) as Problem[];
  const entryPoints: Record<string, string> = {};
  const summary: Record<string, string[]> = {};
  const note = (kind: string, slug: string) => (summary[kind] ??= []).push(slug);

  const repair = async (problem: Problem) => {
    const { slug } = problem;
    const python = reference(problem, 'python');
    const examples = statementExamples(problem.statement);
    const kept = problem.testCases
      .filter((test) => !/^(2 7 11 15\n9|3 2 4\n6|3 3\n6)$/.test(test.input.trim()) || slug === 'two-sum')
      .map((test) => ({ ...test, input: cleanInput(test.input), expectedOutput: cleanExpected(test.expectedOutput) }));

    // Scraping dropped some literal asterisks from statements; the stored cases still have them.
    examples.forEach((example, index) => {
      const stored = kept[index];
      if (stored && stored.input.includes('*') && stored.input.replace(/\*/g, '') === example.input.replace(/\*/g, '') && stored.input !== example.input) {
        problem.statement = problem.statement.replace(example.input, () => stored.input);
      }
    });

    const operations = examples[0] && parseJudgeInput(examples[0].input).args[0];
    const isDesign = Array.isArray(operations) && /^[A-Z]/.test(String(operations[0])) && !readSignature(python, undefined);
    const design = isDesign ? readDesignSignature(python, operations as string[]) : null;
    const signature = design ? null : manualSignature(slug) ?? readSignature(python, reference(problem, 'java'));
    if (!design && !signature) {
      problem.testCases = [];
      note('unjudged: no usable signature', slug);
      return;
    }
    problem.codeTemplates = design ? designTemplates(design) : functionTemplates(signature!);
    if (signature) entryPoints[slug] = signature.name;

    const tests = new Map<string, TestCase>();
    for (const test of [...(EXTRA_TESTS[slug] ?? []).map(([input, expectedOutput]) => ({ input, expectedOutput, isSample: true })), ...kept, ...(kept.length > 0 ? [] : examples)]) {
      const key = JSON.stringify(parseJudgeInput(test.input).args);
      if (!tests.has(key) && isUsable(test, design ? 2 : signature!.parameters.length)) tests.set(key, test);
    }
    const candidates = [...tests.values()];
    if (candidates.length === 0) {
      problem.testCases = [];
      note('unjudged: no usable examples', slug);
      return;
    }
    if (design && RANDOMIZED.test(problem.statement)) {
      problem.testCases = [];
      note('unjudged: randomized', slug);
      return;
    }

    // The scraped editorials lost some `<...>` spans, so not every reference still parses.
    for (const [language, code] of TRUSTED_EXAMPLES.has(slug) ? [] : [['python', python], ['javascript', reference(problem, 'js')], ['go', reference(problem, 'go')]] as const) {
      if (!code) continue;
      const results = [];
      for (const test of candidates) results.push(await executeCode(language, code, test.input, slug));
      if (results.some((result) => result.verdict === 'Judge Unavailable')) throw new Error('Execution endpoint unavailable');
      if (results.every((result) => result.verdict === 'Accepted')) {
        if (results.every((result, index) => outputsEquivalent(result.stdout, candidates[index].expectedOutput, problem))) {
          problem.testCases = candidates;
          note('verified by a reference solution', slug);
        } else {
          problem.testCases = [];
          const index = results.findIndex((result, i) => !outputsEquivalent(result.stdout, candidates[i].expectedOutput, problem));
          note('unjudged: reference disagrees', `${slug} want=${candidates[index].expectedOutput.slice(0, 50)} got=${results[index].stdout.slice(0, 50)}`);
        }
        return;
      }
    }
    if (MANY_ANSWERS.test(problem.statement) && !TRUSTED_EXAMPLES.has(slug)) {
      problem.testCases = [];
      note('unjudged: several valid answers', slug);
      return;
    }
    problem.testCases = candidates;
    note('from statement examples only', slug);
  };

  const queue = [...dataset];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let problem = queue.shift(); problem; problem = queue.shift()) await repair(problem);
  }));

  if (!process.argv.includes('--dry-run')) {
    fs.writeFileSync(datasetPath, JSON.stringify(dataset, null, 2) + '\n');
    fs.writeFileSync(entryPointsPath, JSON.stringify(Object.fromEntries(Object.entries(entryPoints).sort()), null, 2) + '\n');
  }
  for (const [kind, slugs] of Object.entries(summary)) {
    console.log(`${kind}: ${slugs.length}`);
    if (process.argv.includes('--verbose') && kind.startsWith('unjudged')) slugs.sort().forEach((slug) => console.log(`   ${slug}`));
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
