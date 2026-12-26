/**
 * Most problems were imported with only the placeholder tag "Arrays & Hashing".
 * This works out better topics from the technique named in each editorial, or
 * from the data structures its Python solution uses, and rewrites the dataset.
 *
 *   npx tsx scripts/catalog/retag-topics.ts          show the resulting topic counts
 *   npx tsx scripts/catalog/retag-topics.ts --write  also save the dataset
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ProblemSeedData } from '../dataset-helpers';

const PLACEHOLDER = 'Arrays & Hashing';
const DATASET = path.join(process.cwd(), 'prisma/seedData/leetcode400.json');

/** Ordered from most to least specific, because the first tag is the problem's main pattern. */
const TECHNIQUES: Array<[topic: string, title: RegExp]> = [
  ['Tries', /\btrie\b/i],
  ['Union Find', /union.?find/i],
  ['Sliding Window', /sliding window/i],
  ['Backtracking', /backtracking/i],
  ['Dynamic Programming', /dynamic programming|memoi[sz]|memorized search|\bdp\b/i],
  ['Binary Search', /binary search/i],
  ['Heap / Priority Queue', /\bheap\b|priority queue/i],
  ['Stack', /\bstack\b/i],
  ['Queue', /\bqueue\b(?!.*heap)/i],
  ['Two Pointers', /(two|double|three|slow) pointers/i],
  ['Greedy', /greedy/i],
  ['Bit Manipulation', /\bbit(wise)?\b|gray code/i],
  ['BFS', /\bbfs\b/i],
  ['DFS', /\bdfs\b/i],
  ['Math & Geometry', /mathematic|fast power|base conversion|trial division|geometry|triangle|overlapping area/i],
  ['Prefix Sum', /prefix sum|difference array/i],
  ['Arrays & Hashing', /hash|array|counting/i],
];

const CODE_CUES: Array<[topic: string, code: RegExp]> = [
  ['Tries', /self\.children = /],
  ['Union Find', /def find\(x|def find\(self, x/],
  ['Linked List', /\bListNode\b/],
  ['Trees', /\bTreeNode\b/],
  ['Heap / Priority Queue', /\bheap(push|pop|ify)\b|\bnlargest\(/],
  ['Binary Search', /\bbisect(_left|_right)?\(|>> 1\n[\s\S]*?(left|l) = mid/],
  ['Dynamic Programming', /@cache|\bdp = |\bf = \[\[?(0|inf|1|False|True)/],
  ['Stack', /\b(stk|stack)\b/],
  ['BFS', /\bdeque\(/],
  ['DFS', /def dfs\(/],
  ['Two Pointers', /while (i < j|l < r|left < right)/],
];

function solutionTitles(editorial: string): string[] {
  return [...editorial.matchAll(/^#{2,4} *Solution *\d+ *: *(\S.*)$/gim)].map((match) => match[1]);
}

function topicsFor(problem: ProblemSeedData): string[] {
  if (/\bimport pandas\b|^```sql/im.test(problem.editorial)) return ['Database'];
  if (/^```bash/im.test(problem.editorial)) return ['Shell'];
  const titles = solutionTitles(problem.editorial).join('\n');
  const named = TECHNIQUES.filter(([, pattern]) => pattern.test(titles)).map(([topic]) => topic);
  const python = problem.editorial.match(/```python\n([\s\S]*?)```/)?.[1] ?? '';
  const structure = CODE_CUES.filter(([, pattern]) => pattern.test(python)).map(([topic]) => topic);
  const found = named.length > 0
    ? [...named, ...structure.filter((topic) => topic === 'Trees' || topic === 'Linked List')]
    : structure;
  return found.length > 0 ? [...new Set(found)].slice(0, 3) : [PLACEHOLDER];
}

const problems = JSON.parse(fs.readFileSync(DATASET, 'utf8')) as ProblemSeedData[];
let changed = 0;
for (const problem of problems) {
  if (problem.topicTags.length !== 1 || problem.topicTags[0] !== PLACEHOLDER) continue;
  const topics = topicsFor(problem);
  if (topics.join() !== PLACEHOLDER) changed += 1;
  problem.topicTags = topics;
  if (process.argv.includes('--list')) console.log(problem.slug, topics.join(', '));
}

const counts = new Map<string, number>();
for (const problem of problems) {
  counts.set(problem.topicTags[0], (counts.get(problem.topicTags[0]) ?? 0) + 1);
}
console.log(`Retagged ${changed} problems. Main topics:`);
for (const [topic, count] of [...counts].sort((a, b) => b[1] - a[1])) console.log(`  ${topic}: ${count}`);

if (process.argv.includes('--write')) {
  fs.writeFileSync(DATASET, `${JSON.stringify(problems, null, 2)}\n`);
  console.log('Dataset saved.');
}
