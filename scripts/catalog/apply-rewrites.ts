/**
 * Puts the questions we wrote ourselves (scripts/catalog/rewrites/*.md) into the catalog.
 *
 *   npm run catalog:rewrite             update leetcode400.json and the tutor corpus
 *   npm run catalog:rewrite -- --check  fail if either file is out of date
 *
 * An `@example` is also a test case. A `@show` is only displayed, for questions that cannot be
 * graded automatically. A `@test` is a test case that is not displayed, where `"pick"x400` stands
 * for 400 repeats. Test cases are the only thing that grades an answer, so a new example must be
 * checked against a working solution (scripts/verify-catalog-judging.ts).
 *
 * `@signature` or `@design` writes the starter code, see signature.ts. Without one the starter code
 * stays as it is. `@new Title | MEDIUM | Topic, Topic` adds a question to the catalog; its editorial
 * is scripts/catalog/editorials/<slug>.md. A file there also replaces the editorial of an older question.
 *
 * More hidden tests come from tests/hidden-tests.json, which `npm run catalog:tests` makes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseDesign, parseSignature } from './signature';
import { designTemplates, functionTemplates, Templates } from './templates';

interface TestCase { input: string; expectedOutput: string; isSample: boolean; explanation?: string }
interface Rewrite { statement: string; inputFormat: string; outputFormat: string; constraints: string; testCases: TestCase[]; codeTemplates?: Templates }
interface Problem extends Rewrite { id: string; slug: string; title: string; difficulty: string; topicTags: string[]; companyTags: string[]; editorial: string; timeLimit: number; memoryLimit: number }
interface NewQuestion { title: string; difficulty: string; topicTags: string[] }

const root = path.join(__dirname, '../..');
const rewritesDir = path.join(__dirname, 'rewrites');
const editorialsDir = path.join(__dirname, 'editorials');
const datasetPath = path.join(root, 'prisma/seedData/leetcode400.json');
const corpusPath = path.join(root, 'prisma/seedData/freemodel-question-corpus.jsonl');

const entryPointsPath = path.join(root, 'lib/judge/entryPoints.json');
const entryPoints = JSON.parse(fs.readFileSync(entryPointsPath, 'utf8')) as Record<string, string>;
const added = new Map<string, NewQuestion>();

const repeated = (text: string) => text.replace(/(?<=[[,])("\w+"|\[[^[\]]*\])x(\d+)/g, (_match, item: string, count: string) => Array(Number(count)).fill(item).join(','));

const display = ({ input, expectedOutput, explanation }: TestCase) => [
  `**Input:** ${input}`,
  `**Output:** ${expectedOutput}`,
  ...(explanation ? [`**Explanation:** ${explanation}`] : []),
].join('\n');

function parseEntry(entry: string): [string, Rewrite] {
  const [heading, ...lines] = entry.split('\n');
  const slug = heading.trim();
  const [body, ...sections] = lines.join('\n').split(/^@(?=(?:input|output|constraints|example|show|test|signature|design|new)\b)/m);
  const shown: string[] = [];
  const rewrite: Rewrite = { statement: body.trim(), inputFormat: '', outputFormat: '', constraints: '', testCases: [] };
  for (const section of sections) {
    const [, kind, text] = section.match(/^(\w+)\s+([\s\S]*)$/)!;
    if (kind === 'input') rewrite.inputFormat = text.trim();
    if (kind === 'output') rewrite.outputFormat = text.trim();
    if (kind === 'constraints') rewrite.constraints = text.trim();
    if (kind === 'signature') {
      const signature = parseSignature(text);
      rewrite.codeTemplates = functionTemplates(signature, slug);
      entryPoints[slug] = signature.name;
    }
    if (kind === 'design') rewrite.codeTemplates = designTemplates(parseDesign(text), slug);
    if (kind === 'new') {
      const [title, difficulty, topics] = text.trim().split(/\s*\|\s*/);
      if (!['EASY', 'MEDIUM', 'HARD'].includes(difficulty) || !topics) throw new Error(`${slug}: cannot read @new`);
      added.set(slug, { title, difficulty, topicTags: topics.split(/\s*,\s*/) });
    }
    if (kind === 'show' && !text.includes('\n=> ')) shown.push(text.trim());
    else if (kind === 'example' || kind === 'show' || kind === 'test') {
      const match = text.trim().match(/^([\s\S]+?)\n=> (.+)(?:\n([\s\S]+))?$/);
      if (!match) throw new Error(`${slug}: cannot read example "${text.trim()}"`);
      const example = { input: kind === 'test' ? repeated(match[1]) : match[1], expectedOutput: match[2], isSample: kind !== 'test', ...(match[3] ? { explanation: match[3].trim() } : {}) };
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
  if (added.has(slug) && (!rewrite.codeTemplates || rewrite.testCases.length === 0)) throw new Error(`${slug}: a new question needs starter code and tests`);
  return [slug, rewrite];
}

const entries = fs.readdirSync(rewritesDir).filter((file) => file.endsWith('.md')).sort()
  .flatMap((file) => fs.readFileSync(path.join(rewritesDir, file), 'utf8').split(/^# /m).slice(1).map(parseEntry));
const rewrites = new Map(entries);
if (rewrites.size !== entries.length) throw new Error('A question is rewritten twice');

const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8')) as Problem[];
for (const [slug, question] of added) {
  let problem = dataset.find((item) => item.slug === slug);
  if (!problem) dataset.push(problem = { id: slug, slug } as Problem);
  Object.assign(problem, question, {
    companyTags: [], timeLimit: 1, memoryLimit: 256,
  });
}
const unknown = [...rewrites.keys()].filter((slug) => !dataset.some((problem) => problem.slug === slug));
if (unknown.length) throw new Error(`Not in the catalog: ${unknown.join(', ')}`);
// Hidden tests made by tests/build.ts come after the ones written by hand.
const hiddenTests = JSON.parse(fs.readFileSync(path.join(__dirname, 'tests/hidden-tests.json'), 'utf8')) as Record<string, Array<[string, string]>>;
for (const problem of dataset) {
  Object.assign(problem, rewrites.get(problem.slug));
  const editorial = path.join(editorialsDir, `${problem.slug}.md`);
  if (fs.existsSync(editorial)) problem.editorial = fs.readFileSync(editorial, 'utf8').trim();
  const written = new Set(problem.testCases.map((test) => test.input));
  const made = (hiddenTests[problem.slug] ?? []).filter(([input]) => !written.has(input));
  problem.testCases = [...problem.testCases, ...made.map(([input, expectedOutput]) => ({ input, expectedOutput, isSample: false }))];
}

// The corpus repeats each question for the AI tutor, in the layout of build-freemodel-corpus.ts.
const corpusLines = fs.readFileSync(corpusPath, 'utf8').trim().split('\n').map((line) => ({ line, slug: JSON.parse(line).metadata.slug as string }));
const inCorpus = new Set(corpusLines.map(({ slug }) => slug));
for (const slug of added.keys()) {
  const question = added.get(slug)!;
  if (inCorpus.has(slug)) continue;
  corpusLines.push({ slug, line: JSON.stringify({
    messages: [
      { role: 'system', content: 'You are a precise DSA tutor. Answer using the canonical question and its editorial reasoning. Do not change the problem or invent constraints.' },
      { role: 'user', content: '' },
      { role: 'assistant', content: '' },
    ],
    metadata: { problemId: slug, slug, title: question.title, languages: [], sampleCount: 0 },
    canonical: { title: question.title },
  }) });
}
const bySlug = new Map(dataset.map((problem) => [problem.slug, problem]));
const corpus = corpusLines.map(({ line, slug }) => {
  const rewrite = rewrites.get(slug);
  if (!rewrite) return line;
  const entry = JSON.parse(line);
  const { testCases, codeTemplates, ...text } = rewrite;
  const message = (role: string) => entry.messages.find((item: { role: string }) => item.role === role);
  const samples = testCases.filter((test) => test.isSample).slice(0, 4);
  const user = message('user');
  const problem = bySlug.get(slug)!;
  const heading = added.has(slug)
    ? [`Canonical DSA question: ${problem.title}`, `Difficulty: ${problem.difficulty}`, `Topics: ${problem.topicTags.join(', ')}`, 'Companies: '].join('\n\n')
    : user.content.slice(0, user.content.indexOf('\n\nStatement:\n'));
  user.content = [
    heading,
    `Statement:\n${text.statement}`,
    `Input format:\n${text.inputFormat}`,
    `Output format:\n${text.outputFormat}`,
    `Constraints:\n${text.constraints}`,
    ...(samples.length ? [`Sample cases:\n${samples.map((test, index) => `Example ${index + 1}: ${test.input} -> ${test.expectedOutput}`).join('\n')}`] : []),
  ].join('\n\n');
  if (added.has(slug)) {
    Object.assign(entry.metadata, { title: problem.title });
    Object.assign(entry.canonical, { title: problem.title, difficulty: problem.difficulty, topics: problem.topicTags.join(', '), companies: '', editorial: problem.editorial });
  }
  Object.assign(entry.canonical, text, {
    samples: samples.map(({ input, expectedOutput, explanation }) => ({ input, expectedOutput, explanation: explanation ?? null })),
  });
  entry.metadata.sampleCount = samples.length;
  const answer = message('assistant');
  const implementations = answer.content.indexOf('\n\n\nReference implementations by language:');
  if (fs.existsSync(path.join(editorialsDir, `${slug}.md`)) && implementations >= 0) {
    answer.content = problem.editorial + answer.content.slice(implementations);
    entry.canonical.editorial = problem.editorial;
  }
  if (codeTemplates) {
    const templates = Object.entries(codeTemplates).sort(([a], [b]) => (a < b ? -1 : 1));
    entry.canonical.codeTemplates = Object.fromEntries(templates);
    entry.metadata.languages = templates.map(([language]) => language);
    message('assistant').content = [
      problem.editorial,
      '\n\nReference implementations by language:',
      ...templates.map(([language, code]) => `\n### ${language}\n\`\`\`\n${code}\n\`\`\``),
    ].join('\n');
  }
  return JSON.stringify(entry);
});

const outputs: Array<[string, string]> = [
  [datasetPath, `${JSON.stringify(dataset, null, 2)}\n`],
  [corpusPath, `${corpus.join('\n')}\n`],
  [entryPointsPath, `${JSON.stringify(Object.fromEntries(Object.entries(entryPoints).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2)}\n`],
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
