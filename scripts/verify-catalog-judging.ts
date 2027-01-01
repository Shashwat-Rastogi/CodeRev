/**
 * Grades the reference solutions in the catalog through the real execution
 * pipeline. A correct answer that is not accepted means the harness, the test
 * data or the output comparison is wrong.
 *
 * Needs an execution endpoint, e.g. `npm run judge:local` with
 * JUDGE0_API_URL=http://127.0.0.1:2358/submissions?wait=true.
 *
 *   tsx scripts/verify-catalog-judging.ts --lang=python [--slug=two-sum,3sum] [--sample=100] [--min=100]
 */
import fs from 'node:fs';
import path from 'node:path';
import { JudgeTest, judgeTests, timeLimitFor } from '../lib/judge/run';

interface CatalogProblem {
  slug: string;
  statement: string;
  editorial: string;
  testCases: JudgeTest[];
}

const option = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const FENCES: Record<string, string> = { python: 'python', go: 'go', javascript: 'js', java: 'java', cpp: 'cpp' };

async function main() {
  const language = option('lang') ?? 'python';
  const sample = Number(option('sample') ?? 0);
  const minimum = Number(option('min') ?? 100);
  const dataset = JSON.parse(fs.readFileSync(path.join(__dirname, '../prisma/seedData/leetcode400.json'), 'utf8')) as CatalogProblem[];
  // The solution follows a `#### Language` heading; code without one illustrates the explanation.
  const fence = new RegExp('^#### .+\\n+```' + FENCES[language] + '\\n([\\s\\S]*?)^```', 'm');
  let jobs = dataset
    .filter((problem) => (option('slug') ? option('slug')!.split(',').includes(problem.slug) : true))
    .filter((problem) => problem.testCases.length > 0)
    .flatMap((problem) => {
      const code = problem.editorial.match(fence)?.[1];
      return code ? [{ problem, code }] : [];
    });
  if (sample > 0) jobs = jobs.filter((_job, index) => index % Math.ceil(jobs.length / sample) === 0);

  const failures: string[] = [];
  const slow: string[] = [];
  let compileErrors = 0;
  const total = jobs.length;
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { problem, code } = job;
      const report = await judgeTests(language, code, problem.testCases, problem);
      const { failed } = report;
      if (report.verdict === 'Compilation Error') compileErrors += 1;
      if (report.unavailable) failures.push(`${problem.slug} [the judge is not available] ${report.unavailable.stderr.slice(0, 130)}`);
      else if (failed) failures.push(`${problem.slug} [${report.verdict}] in=${JSON.stringify(failed.test.input.slice(0, 90))} want=${JSON.stringify(failed.test.expectedOutput.slice(0, 60))} got=${JSON.stringify(failed.answer.slice(0, 60))} ${failed.error.trim().split('\n').slice(-1)[0].slice(0, 130)}`);
      // A reference solution near the limit means that good solutions on a slower machine would be refused.
      else if (report.time > timeLimitFor(language) * 0.6) slow.push(`${problem.slug} ${report.time.toFixed(1)}s of ${timeLimitFor(language)}s`);
    }
  };
  await Promise.all(Array.from({ length: Number(option('jobs') ?? 6) }, worker));
  if (option('log')) fs.writeFileSync(option('log')!, failures.sort().join('\n'));
  else failures.sort().forEach((failure) => console.log(`FAIL ${failure}`));
  slow.sort().forEach((line) => console.log(`SLOW ${line}`));
  const passed = total - failures.length;
  const rate = total ? (passed / total) * 100 : 0;
  console.log(`${language}: ${passed}/${total} reference solutions accepted (${rate.toFixed(1)}%), ${compileErrors} did not compile`);
  if (total === 0 || rate < minimum) process.exitCode = 1;
}

main();
