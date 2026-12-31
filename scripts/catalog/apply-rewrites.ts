/**
 * Puts the questions we wrote ourselves (scripts/catalog/rewrites/*.md) into the catalog.
 *
 *   npm run catalog:rewrite             update leetcode400.json and the tutor corpus
 *   npm run catalog:rewrite -- --check  fail if either file is out of date
 *
 * An `@example` is also a test case. A `@show` is only displayed, for questions that cannot be
 * graded automatically. A `@test` is a test case that is not displayed. Test cases are the only thing that grades an answer, so a new example must be checked against a working
 * solution (scripts/verify-catalog-judging.ts). Code templates and editorials are not touched.
 */
import fs from 'node:fs';
import path from 'node:path';

interface TestCase { input: string; expectedOutput: string; isSample: boolean; explanation?: string }
interface Rewrite { statement: string; inputFormat: string; outputFormat: string; constraints: string; testCases: TestCase[] }

const root = path.join(__dirname, '../..');
const rewritesDir = path.join(__dirname, 'rewrites');
const datasetPath = path.join(root, 'prisma/seedData/leetcode400.json');
const corpusPath = path.join(root, 'prisma/seedData/freemodel-question-corpus.jsonl');

const display = ({ input, expectedOutput, explanation }: TestCase) => [
  `**Input:** ${input}`,
  `**Output:** ${expectedOutput}`,
  ...(explanation ? [`**Explanation:** ${explanation}`] : []),
].join('\n');

function parseEntry(entry: string): [string, Rewrite] {
  const [slug, ...lines] = entry.split('\n');
  const [body, ...sections] = lines.join('\n').split(/^@(?=(?:input|output|constraints|example|show|test)\b)/m);
  const shown: string[] = [];
  const rewrite: Rewrite = { statement: body.trim(), inputFormat: '', outputFormat: '', constraints: '', testCases: [] };
  for (const section of sections) {
    const [, kind, text] = section.match(/^(\w+)\s+([\s\S]*)$/)!;
    if (kind === 'input') rewrite.inputFormat = text.trim();
    if (kind === 'output') rewrite.outputFormat = text.trim();
    if (kind === 'constraints') rewrite.constraints = text.trim();
    if (kind === 'show' && !text.includes('\n=> ')) shown.push(text.trim());
    else if (kind === 'example' || kind === 'show' || kind === 'test') {
      const match = text.trim().match(/^([\s\S]+?)\n=> (.+)(?:\n([\s\S]+))?$/);
      if (!match) throw new Error(`${slug}: cannot read example "${text.trim()}"`);
      const example = { input: match[1], expectedOutput: match[2], isSample: kind !== 'test', ...(match[3] ? { explanation: match[3].trim() } : {}) };
      if (kind !== 'test') shown.push(display(example));
      if (kind !== 'show') rewrite.testCases.push(example);
    }
  }
  if (!rewrite.statement || !rewrite.inputFormat || !rewrite.outputFormat || !rewrite.constraints || shown.length === 0) {
    throw new Error(`${slug}: a section is missing`);
  }
  rewrite.statement = [
    rewrite.statement,
    ...shown.map((example, index) => `**Example ${index + 1}:**\n\n${example}`),
  ].join('\n\n');
  return [slug.trim(), rewrite];
}

const entries = fs.readdirSync(rewritesDir).filter((file) => file.endsWith('.md')).sort()
  .flatMap((file) => fs.readFileSync(path.join(rewritesDir, file), 'utf8').split(/^# /m).slice(1).map(parseEntry));
const rewrites = new Map(entries);
if (rewrites.size !== entries.length) throw new Error('A question is rewritten twice');

const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8')) as Array<Rewrite & { slug: string }>;
const unknown = [...rewrites.keys()].filter((slug) => !dataset.some((problem) => problem.slug === slug));
if (unknown.length) throw new Error(`Not in the catalog: ${unknown.join(', ')}`);
for (const problem of dataset) Object.assign(problem, rewrites.get(problem.slug));

// The corpus repeats each question for the AI tutor, in the layout of build-freemodel-corpus.ts.
const corpus = fs.readFileSync(corpusPath, 'utf8').trim().split('\n').map((line) => {
  const entry = JSON.parse(line);
  const rewrite = rewrites.get(entry.metadata.slug);
  if (!rewrite) return line;
  const { testCases, ...text } = rewrite;
  const samples = testCases.slice(0, 4);
  const user = entry.messages.find((message: { role: string }) => message.role === 'user');
  user.content = [
    user.content.slice(0, user.content.indexOf('\n\nStatement:\n')),
    `Statement:\n${text.statement}`,
    `Input format:\n${text.inputFormat}`,
    `Output format:\n${text.outputFormat}`,
    `Constraints:\n${text.constraints}`,
    ...(samples.length ? [`Sample cases:\n${samples.map((test, index) => `Example ${index + 1}: ${test.input} -> ${test.expectedOutput}`).join('\n')}`] : []),
  ].join('\n\n');
  Object.assign(entry.canonical, text, {
    samples: samples.map(({ input, expectedOutput, explanation }) => ({ input, expectedOutput, explanation: explanation ?? null })),
  });
  entry.metadata.sampleCount = samples.length;
  return JSON.stringify(entry);
});

const outputs: Array<[string, string]> = [
  [datasetPath, `${JSON.stringify(dataset, null, 2)}\n`],
  [corpusPath, `${corpus.join('\n')}\n`],
];
const stale = outputs.filter(([file, content]) => fs.readFileSync(file, 'utf8') !== content);
if (process.argv.includes('--check')) {
  if (stale.length) {
    console.error(`Run npm run catalog:rewrite, out of date: ${stale.map(([file]) => path.basename(file)).join(', ')}`);
    process.exitCode = 1;
  } else console.log(`${rewrites.size} rewritten questions match the catalog.`);
} else {
  for (const [file, content] of stale) fs.writeFileSync(file, content);
  console.log(`${rewrites.size} rewritten questions applied, ${stale.length} files changed.`);
}
