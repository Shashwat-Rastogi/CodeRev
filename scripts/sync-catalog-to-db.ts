/**
 * Updates problems that already exist in a database to match prisma/seedData/leetcode400.json.
 * Only starter templates, test cases, topic tags and (with --statements) question text and editorials change. Accounts,
 * submissions, progress and contests are never touched, and problem ids stay the same.
 *
 *   npm run catalog:sync                          report what would change
 *   npm run catalog:sync -- --apply               save the current rows to backups/, then update
 *   npm run catalog:sync -- --apply --statements  also replace question text and editorials
 */
import './load-env';
import fs from 'node:fs';
import path from 'node:path';
import { standardizeCppStarterCode } from '../lib/cppTemplate';
import { prisma } from '../lib/prisma';
import type { ProblemSeedData } from './dataset-helpers';

const APPLY = process.argv.includes('--apply');
const TEXT_FIELDS = ['statement', 'inputFormat', 'outputFormat', 'constraints', 'editorial'] as const;
const STATEMENTS = process.argv.includes('--statements');
const LANGUAGES = ['python', 'cpp', 'javascript', 'java', 'go'] as const;

type Test = { input: string; expectedOutput: string; isSample: boolean; explanation?: string | null };
const fingerprint = (tests: Test[]) =>
  JSON.stringify(tests.map((test) => [test.input, test.expectedOutput, test.isSample]).sort());

async function main() {
  const target = new URL(process.env.DATABASE_URL ?? '');
  console.log(`Database: ${target.hostname}${target.pathname} (${APPLY ? 'applying changes' : 'dry run, nothing will be written'})`);

  const catalog = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'prisma/seedData/leetcode400.json'), 'utf8'),
  ) as ProblemSeedData[];
  const stored = await prisma.problem.findMany({
    select: {
      id: true, slug: true, statement: true, inputFormat: true, outputFormat: true, constraints: true, editorial: true, topicTags: true,
      testCases: { select: { input: true, expectedOutput: true, isSample: true, explanation: true } },
      codeTemplates: { select: { id: true, language: true, code: true } },
    },
  });
  const bySlug = new Map(stored.map((problem) => [problem.slug, problem]));

  const changes = catalog.flatMap((source) => {
    const problem = bySlug.get(source.slug);
    if (!problem) return [];
    const templates = LANGUAGES.flatMap((language) => {
      const raw = source.codeTemplates[language];
      const code = language === 'cpp' ? standardizeCppStarterCode(raw) : raw;
      const existing = problem.codeTemplates.find((template) => template.language.toLowerCase() === language);
      return existing?.code === code ? [] : [{ id: existing?.id, language, code }];
    });
    const tests = fingerprint(problem.testCases) !== fingerprint(source.testCases);
    const statement = TEXT_FIELDS.some((field) => problem[field] !== source[field]);
    const topicTags = JSON.stringify(source.topicTags);
    const tags = problem.topicTags !== topicTags;
    return templates.length || tests || tags || (STATEMENTS && statement) ? [{ source, problem, templates, tests, statement, tags, topicTags }] : [];
  });

  const known = new Set(catalog.map((problem) => problem.slug));
  const unknown = stored.filter((problem) => !known.has(problem.slug));
  const absent = catalog.filter((problem) => !bySlug.has(problem.slug));
  const replaced = changes.filter((change) => change.tests);
  console.log(`Problems to update:            ${changes.length} of ${stored.length}`);
  console.log(`  starter templates changed:   ${changes.reduce((sum, change) => sum + change.templates.length, 0)}`);
  console.log(`  topic tags changed:          ${changes.filter((change) => change.tags).length}`);
  console.log(`  problems with new tests:     ${replaced.length}`);
  console.log(`  left without automatic judging: ${replaced.filter((change) => change.source.testCases.length === 0).length}`);
  console.log(`  hidden tests being replaced: ${replaced.reduce((sum, change) => sum + change.problem.testCases.filter((test) => !test.isSample).length, 0)}`);
  if (STATEMENTS) console.log(`  questions or editorials changed: ${changes.filter((change) => change.statement).length}`);
  if (unknown.length) console.log(`Not in the catalog, left alone: ${unknown.map((problem) => problem.slug).join(', ')}`);
  if (absent.length) console.log(`In the catalog but not in this database: ${absent.map((problem) => problem.slug).join(', ')}`);

  if (!APPLY) {
    console.log('\nRun again with --apply to make these changes.');
    return;
  }
  if (changes.length === 0) return;

  const backup = path.join(process.cwd(), 'backups', `catalog-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.writeFileSync(backup, JSON.stringify(changes.map((change) => change.problem), null, 2));
  console.log(`Current rows saved to ${backup}`);

  for (const { source, problem, templates, tests, statement, tags, topicTags } of changes) {
    await prisma.$transaction([
      ...templates.map(({ id, language, code }) => (id
        ? prisma.codeTemplate.update({ where: { id }, data: { code } })
        : prisma.codeTemplate.create({ data: { problemId: problem.id, language, code } }))),
      ...(tests ? [
        prisma.testCase.deleteMany({ where: { problemId: problem.id } }),
        prisma.testCase.createMany({
          data: source.testCases.map(({ input, expectedOutput, isSample, explanation }) => ({
            problemId: problem.id, input, expectedOutput, isSample, explanation: explanation ?? null,
          })),
        }),
      ] : []),
      ...(tags ? [prisma.problem.update({ where: { id: problem.id }, data: { topicTags } })] : []),
      ...(STATEMENTS && statement
        ? [prisma.problem.update({ where: { id: problem.id }, data: Object.fromEntries(TEXT_FIELDS.map((field) => [field, source[field]])) })]
        : []),
    ]);
  }
  console.log(`Updated ${changes.length} problems.`);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
