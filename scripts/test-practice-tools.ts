/** Checks the pattern drill's questions and the "Break my code" input generator against the real catalog. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DrillCandidate, OPTION_COUNT, PATTERNS, classifyEditorial, editorialReasoning, getPattern, pickQuestions, recordAnswer, toDrillCandidate, weakPatterns,
} from '../lib/patternDrill';
import { FieldSpec, generateInput, inferFields, parseSampleInput, validateFields } from '../lib/stressTest';

interface CatalogProblem {
  slug: string; title: string; statement: string; constraints: string; difficulty: string; editorial: string;
  testCases?: Array<{ input: string; isSample: boolean }>;
}

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'prisma/seedData/leetcode400.json'), 'utf8'),
) as CatalogProblem[];

/** Repeatable random numbers (mulberry32). */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pattern drill
assert.deepEqual(classifyEditorial('### Solution 1: Sorting + Two Pointers\n### Solution 2: Hash Table'), { primary: ['two-pointers'], all: ['two-pointers', 'hashing'] });
assert.deepEqual(classifyEditorial('### Solution 1: Monotonic Stack').primary, ['monotonic-stack']);
assert.deepEqual(classifyEditorial('### Solution 1: Simulation').primary, []);
assert.equal(editorialReasoning('### Solution 1: Stack\n\nPush it.\n\n#### Python3\n\n```python\nx\n```'), 'Push it.');

const candidates = catalog.map(toDrillCandidate).filter((candidate): candidate is DrillCandidate => candidate !== null);
assert.ok(candidates.length >= 200, `only ${candidates.length} drill questions`);
for (const pattern of PATTERNS) {
  assert.ok(candidates.some((candidate) => candidate.primary.includes(pattern.id)), `no question for ${pattern.id}`);
}
const bySlug = new Map(candidates.map((candidate) => [candidate.slug, candidate]));
for (let seed = 0; seed < 200; seed += 1) {
  const questions = pickQuestions(candidates, { count: 10, random: seeded(seed) });
  assert.equal(new Set(questions.map((question) => question.slug)).size, 10);
  for (const question of questions) {
    const source = bySlug.get(question.slug)!;
    assert.equal(new Set(question.options.map((option) => option.id)).size, OPTION_COUNT);
    assert.ok(question.answers.every((id) => source.primary.includes(id)));
    const wrong = question.options.filter((option) => !question.answers.includes(option.id));
    assert.equal(wrong.length, OPTION_COUNT - 1);
    assert.ok(wrong.every((option) => !source.all.includes(option.id)), `${question.slug} marks a valid technique wrong`);
  }
}
const exclude = candidates.slice(0, 60).map((candidate) => candidate.slug);
assert.ok(pickQuestions(candidates, { count: 10, exclude }).every((question) => !exclude.includes(question.slug)));
let stats = recordAnswer({}, 'trie', false);
stats = recordAnswer(recordAnswer(stats, 'greedy', true), 'greedy', true);
assert.deepEqual(weakPatterns(stats), ['trie']);
const share = (weak: string[]) => {
  let asked = 0;
  for (let seed = 0; seed < 300; seed += 1) {
    asked += pickQuestions(candidates, { count: 10, weak, random: seeded(seed) }).filter((question) => question.answers.includes('dynamic-programming')).length;
  }
  return asked;
};
assert.ok(share(['dynamic-programming']) > share([]) * 1.3, 'weak patterns should come up more often');
assert.equal(getPattern('nope'), undefined);

// Break my code
assert.deepEqual(parseSampleInput('nums = [2,7], target = 9'), [{ name: 'nums', value: [2, 7] }, { name: 'target', value: 9 }]);
assert.deepEqual(parseSampleInput('s = "a, b = ]", k = 1'), [{ name: 's', value: 'a, b = ]' }, { name: 'k', value: 1 }]);
assert.equal(parseSampleInput('["LRUCache"]\n[[2]]'), null);

const [nums, k] = inferFields(['nums = [1,2,3], k = 2'], '- `1 <= nums.length <= 10^5`\n- `-10^4 <= nums[i] <= 5`\n- `1 <= k <= nums.length`\n- `nums` is sorted in ascending order.')!;
assert.deepEqual([nums.min, nums.max, nums.minLength, nums.order, k.linkedTo], [-10, 5, 1, 'ascending', 'nums']);
assert.equal(validateFields([nums, k]), null);
assert.match(validateFields([{ ...nums, min: 9 }])!, /above the largest/);
assert.match(validateFields([{ ...nums, max: NaN }])!, /whole number/);
for (let seed = 0; seed < 300; seed += 1) {
  const [list, limit] = parseSampleInput(generateInput([nums, k], 1, seeded(seed)))! as unknown as [{ value: number[] }, { value: number }];
  assert.ok(list.value.every((value, i) => value >= -10 && value <= 5 && (i === 0 || list.value[i - 1] <= value)));
  assert.ok(limit.value >= 1 && limit.value <= list.value.length);
}

const tree: FieldSpec = { ...inferFields(['root = [2,1,3]'], '', 'Given a binary search tree, find a node.')![0], minLength: 0, maxLength: 9 };
assert.ok(tree.searchTree);
for (let seed = 0; seed < 300; seed += 1) {
  const [{ value }] = parseSampleInput(generateInput([tree], 1, seeded(seed)))! as unknown as [{ value: Array<number | null> }];
  const nodes = value.map((item) => ({ item, low: -Infinity, high: Infinity }));
  let child = 1;
  for (const node of nodes) {
    if (node.item === null) continue;
    assert.ok(node.item > node.low && node.item < node.high, 'not a search tree');
    if (nodes[child]) Object.assign(nodes[child], { low: node.low, high: node.item });
    if (nodes[child + 1]) Object.assign(nodes[child + 1], { low: node.item, high: node.high });
    child += 2;
  }
}

let supported = 0;
for (const problem of catalog) {
  const samples = (problem.testCases ?? []).filter((test) => test.isSample).map((test) => test.input);
  const fields = inferFields(samples, problem.constraints, problem.statement);
  if (!fields) continue;
  supported += 1;
  assert.equal(validateFields(fields), null, problem.slug);
  for (let round = 0; round < 5; round += 1) {
    const parsed = parseSampleInput(generateInput(fields, round / 4, seeded(round)));
    assert.deepEqual(parsed?.map((field) => field.name), fields.map((field) => field.name), problem.slug);
  }
}
assert.ok(supported >= 480, `only ${supported} problems support random tests`);

console.log(`Practice tools: ${candidates.length} drill questions, random tests for ${supported} of ${catalog.length} problems. All checks passed.`);
