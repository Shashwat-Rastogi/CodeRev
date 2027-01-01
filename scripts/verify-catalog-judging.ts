/**
 * Grades the reference solutions in the catalog through the real execution
 * pipeline. A correct answer that is not accepted means the harness, the test
 * data or the output comparison is wrong.
 *
 * Needs an execution endpoint, e.g. `npm run judge:local` with
 * JUDGE0_API_URL=http://127.0.0.1:2358/submissions?wait=true.
 *
 *   tsx scripts/verify-catalog-judging.ts --lang=python [--slug=two-sum] [--sample=100] [--min=100]
 */
import fs from 'node:fs';
import path from 'node:path';
import { executeCode } from '../lib/piston';
import { outputsEquivalent } from '../lib/output';

interface CatalogProblem {
  slug: string;
  statement: string;
  editorial: string;
  testCases: Array<{ input: string; expectedOutput: string }>;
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
    .filter((problem) => (option('slug') ? problem.slug === option('slug') : true))
    .filter((problem) => problem.testCases.length > 0)
    .flatMap((problem) => {
      const code = problem.editorial.match(fence)?.[1];
      return code ? [{ problem, code }] : [];
    });
  if (sample > 0) jobs = jobs.filter((_job, index) => index % Math.ceil(jobs.length / sample) === 0);

  const failures: string[] = [];
  let compileErrors = 0;
  const total = jobs.length;
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { problem, code } = job;
      for (const test of problem.testCases) {
        const result = await executeCode(language, code, test.input, problem.slug);
        if (result.verdict === 'Compilation Error') compileErrors += 1;
        const compare = outputsEquivalent as (actual: string, expected: string, options?: object) => boolean;
        if (result.verdict !== 'Accepted' || !compare(result.stdout, test.expectedOutput, { slug: problem.slug, statement: problem.statement })) {
          failures.push(`${problem.slug} [${result.verdict}] in=${JSON.stringify(test.input.slice(0, 90))} want=${JSON.stringify(test.expectedOutput.slice(0, 60))} got=${JSON.stringify(result.stdout.slice(0, 60))} ${result.stderr.trim().split('\n').slice(-1)[0]?.slice(0, 130) ?? ''}`);
          break;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Number(option('jobs') ?? 6) }, worker));
  if (option('log')) fs.writeFileSync(option('log')!, failures.sort().join('\n'));
  else failures.sort().forEach((failure) => console.log(`FAIL ${failure}`));
  const passed = total - failures.length;
  const rate = total ? (passed / total) * 100 : 0;
  console.log(`${language}: ${passed}/${total} reference solutions accepted (${rate.toFixed(1)}%), ${compileErrors} did not compile`);
  if (total === 0 || rate < minimum) process.exitCode = 1;
}

main();
