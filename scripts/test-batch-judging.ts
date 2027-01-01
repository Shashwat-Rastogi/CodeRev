/**
 * A submission is judged in one run with all its tests (lib/judge/run.ts). Checks that every way a
 * program can go wrong is still reported for the right test, and that slow solutions are refused.
 * Needs an execution endpoint, see scripts/local-judge.ts.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { expandInput, isRecipe, RECIPES } from '../lib/judge/largeInput';
import { inRunningOrder, JudgeTest, judgeTests, shownAnswer } from '../lib/judge/run';

const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '../prisma/seedData/leetcode400.json'), 'utf8')) as Array<{ slug: string; statement: string; testCases: JudgeTest[] }>;
const test = (input: string, expectedOutput: string, isSample = false): JudgeTest => ({ input, expectedOutput, isSample });
const twoSum = { slug: 'two-sum', statement: '' };
const TWO_SUM = [
  test('nums = [2,7,11,15], target = 9', '[0,1]', true),
  test('nums = [3,2,4], target = 6', '[1,2]'),
  test('nums = [3,3], target = 6', '[0,1]'),
  test('nums = @range(5000,1), target = 9999', '[4998,4999]'),
];
const python = (body: string, before = '') => `${before}class Solution:\n    def twoSum(self, nums, target):\n${body.replace(/^/gm, '        ')}\n`;
const RIGHT = 'seen = {}\nfor i, n in enumerate(nums):\n    if target - n in seen: return [seen[target - n], i]\n    seen[n] = i';

const SOLUTIONS: Record<string, string> = {
  python: python(`print("looking for", target)\n${RIGHT}`),
  javascript: 'function twoSum(nums, target) { console.log("looking for", target); const s = new Map(); for (let i = 0; i < nums.length; i++) { if (s.has(target - nums[i])) return [s.get(target - nums[i]), i]; s.set(nums[i], i); } }',
  java: 'class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        System.out.println("looking for " + target);\n        Map<Integer, Integer> s = new HashMap<>();\n        for (int i = 0; i < nums.length; i++) { if (s.containsKey(target - nums[i])) return new int[] {s.get(target - nums[i]), i}; s.put(nums[i], i); }\n        return new int[0];\n    }\n}',
  cpp: 'class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        cout << "looking for " << target << endl;\n        unordered_map<int, int> s;\n        for (int i = 0; i < (int)nums.size(); i++) { if (s.count(target - nums[i])) return {s[target - nums[i]], i}; s[nums[i]] = i; }\n        return {};\n    }\n};',
  go: 'package main\n\nimport "fmt"\n\nfunc twoSum(nums []int, target int) []int {\n    fmt.Println("looking for", target)\n    s := map[int]int{}\n    for i, n := range nums {\n        if j, ok := s[target-n]; ok { return []int{j, i} }\n        s[n] = i\n    }\n    return nil\n}',
};

/** Correct but slow: [question, language, code]. Each passes the examples and would need many times the limit, so a fast machine makes no difference. */
const SLOW: Array<[string, string, string]> = [
  ['daily-temperatures', 'python', 'class Solution:\n    def dailyTemperatures(self, t):\n        out = [0] * len(t)\n        for i in range(len(t)):\n            for j in range(i + 1, len(t)):\n                if t[j] > t[i]:\n                    out[i] = j - i\n                    break\n        return out'],
  ['contains-duplicate', 'javascript', 'function containsDuplicate(nums) { for (let i = 0; i < nums.length; i++) if (nums.filter((n) => n === nums[i]).length > 1) return true; return false; }'],
  ['maximum-subarray', 'python', 'class Solution:\n    def maxSubArray(self, nums):\n        best = nums[0]\n        for i in range(len(nums)):\n            total = 0\n            for j in range(i, len(nums)):\n                total += nums[j]\n                best = max(best, total)\n        return best'],
  ['house-robber', 'cpp', 'class Solution {\npublic:\n    int from(vector<int>& nums, size_t i) { return i >= nums.size() ? 0 : max(from(nums, i + 1), nums[i] + from(nums, i + 2)); }\n    int rob(vector<int>& nums) { return from(nums, 0); }\n};'],
  ['coin-change', 'java', 'class Solution {\n    public int coinChange(int[] coins, int amount) {\n        if (amount == 0) return 0;\n        int best = -1;\n        for (int c : coins) if (c <= amount) { int r = coinChange(coins, amount - c); if (r >= 0 && (best < 0 || r + 1 < best)) best = r + 1; }\n        return best;\n    }\n}'],
];

async function main() {
  const judge = (code: string, tests = TWO_SUM, language = 'python', problem = twoSum) => judgeTests(language, code, tests, problem);

  const everyLanguage = Object.entries(SOLUTIONS).map(async ([language, code]) => {
    const report = await judge(code, TWO_SUM, language);
    assert.equal(report.verdict, 'Accepted', `${language}: ${report.failed?.error} ${report.failed?.answer}`);
    assert.equal(report.passedCount, 4, language);
    assert.equal(report.runs, 1, `${language} needs one run`);
    assert.equal(report.outcomes[1].printed, 'looking for 6', `${language}: debug prints are kept apart from the answer`);
  });

  const failures = [
    judge(python('if target == 6 and len(nums) == 3: return [0, 1]\n' + RIGHT)).then((report) => {
      assert.equal(report.verdict, 'Wrong Answer');
      assert.equal(report.failed?.test, TWO_SUM[1]);
      assert.equal(report.passedCount, 3, 'the tests after a wrong answer still run');
      assert.equal(report.runs, 1, 'code that keeps nothing is not run again');
    }),
    judge(python('if target == 6: return nums[99]\n' + RIGHT)).then((report) => {
      assert.equal(report.verdict, 'Runtime Error');
      assert.match(report.failed!.error, /IndexError/);
      assert.match(report.failed!.error, /line 3\b/);
      assert.equal(report.failed?.test, TWO_SUM[2], 'the shorter input runs first');
      assert.equal(report.passedCount, 1);
    }),
    judge(python('while target == 9999: pass\n' + RIGHT)).then((report) => {
      assert.equal(report.verdict, 'TLE');
      assert.equal(report.failed?.test, TWO_SUM[3]);
      assert.equal(report.passedCount, 3);
    }),
    judge(python('if target == 6: __import__("os")._exit(0)\n' + RIGHT)).then((report) => {
      assert.equal(report.verdict, 'Runtime Error');
      assert.match(report.failed!.error, /stopped before it returned/);
    }),
    judge(python('if target == 9999: print("x" * 90000)\n' + RIGHT)).then((report) => {
      assert.equal(report.verdict, 'Runtime Error');
      assert.match(report.failed!.error, /too much output/);
    }),
    judge('class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) { return nums }\n};', TWO_SUM, 'cpp').then((report) => {
      assert.equal(report.verdict, 'Compilation Error');
      assert.equal(report.passedCount, 0);
    }),
    judge(python(RIGHT.replace('seen = {}\n', ''), 'seen = {}\n')).then((report) => {
      assert.equal(report.verdict, 'Wrong Answer');
      assert.match(report.failed!.error, /left over from an earlier test/);
    }),
    judge('import sys\nprint("[0,1]")', TWO_SUM.slice(0, 1)).then((report) => assert.equal(report.verdict, 'Accepted', 'a program that reads the input itself')),
    judge('class MinStack:\n    def __init__(self): self.s = []\n    def push(self, v): self.s.append(v)\n    def pop(self): self.s.pop()\n    def top(self): return self.s[-1]\n    def getMin(self): return min(self.s)', [
      test('["MinStack","push","push","getMin"]\n[[],[2],[1],[]]', '[null,null,null,1]', true),
      test('["MinStack","push","top","getMin"]\n[[],[5],[],[]]', '[null,null,5,5]'),
    ], 'python', { slug: 'min-stack', statement: '' }).then((report) => assert.equal(report.passedCount, 2, 'every test gets a new object')),
  ];

  const slow = SLOW.map(([slug, language, code]) => async () => {
    const problem = catalog.find((item) => item.slug === slug)!;
    const report = await judge(code, problem.testCases, language, problem);
    assert.equal(report.verdict, 'TLE', `${slug}: slow ${language} code got ${report.verdict} in ${report.time} s`);
    assert.ok(!report.failed!.test.isSample, `${slug}: the examples are not blamed`);
  });
  // Together they would slow each other down and look worse than they are.
  await Promise.all(everyLanguage);
  await Promise.all(failures);
  for (const check of slow) await check();

  // A long answer is compared by its digest, which must be the same in every language.
  const long = [test('temperatures = @ints(3000,30,100,5)', '?')];
  const digests = await Promise.all([
    judge('class Solution:\n    def dailyTemperatures(self, t): return [x * 1000 for x in t]', long, 'python', { slug: 'daily-temperatures', statement: '' }),
    judge('class Solution {\npublic:\n    vector<int> dailyTemperatures(vector<int>& t) { for (int& x : t) x *= 1000; return t; }\n};', long, 'cpp', { slug: 'daily-temperatures', statement: '' }),
    judge('func dailyTemperatures(t []int) []int {\n    for i := range t { t[i] *= 1000 }\n    return t\n}', long, 'go', { slug: 'daily-temperatures', statement: '' }),
    judge('var dailyTemperatures = (t) => t.map((x) => x * 1000);', long, 'javascript', { slug: 'daily-temperatures', statement: '' }),
    judge('class Solution {\n    public double[] dailyTemperatures(int[] t) { double[] out = new double[t.length]; for (int i = 0; i < t.length; i++) out[i] = t[i] * 1000; return out; }\n}', long, 'java', { slug: 'daily-temperatures', statement: '' }),
  ]);
  const answers = new Set(digests.map((report) => report.failed!.answer));
  assert.equal(answers.size, 1, `different digests: ${[...answers].join(' ')}`);
  assert.match([...answers][0], /^#cf:\d+:[0-9a-f]{8}$/);
  assert.match(shownAnswer(digests[0].failed!), /^\(a long answer with [\d,]+ characters\)$/);

  // Stored answers belong to these exact inputs, so a recipe must never build something else.
  const recipes = [
    '@ints(50,-9,9,1)', '@distinct(50,0,99,2)', '@perm(50,1,3)', '@sorted(@ints(50,0,99,4))', '@text(50,"abc",5)', '@words(20,1,5,"ab",6)', '@uniqueWords(20,3,5,"abc",7)',
    '@grid(5,6,0,9,8)', '@letterGrid(4,5,"01",9)', '@table(9,[[0,5],[6,9]],10)', '@intervals(20,0,100,9,11)', '@tree(30,0,9,12)', '@treeOf(@range(30,1),13)', '@searchTree(@distinct(30,0,99,14))',
    '@chain(@range(5),"left")', '@treeEdges(20,0,15)', '@forwardEdges(20,30,0,16)', '@weighted(@pathEdges(9,0),1,9,17)', '@calls("A",[],20,18,[["a",[[0,9]]],["b",[["x","y"]]]])',
  ];
  const built = createHash('sha256').update(recipes.map((recipe) => expandInput(`x = ${recipe}`)).join('\n')).digest('hex').slice(0, 16);
  assert.equal(built, '8fa4ac2f60a983da', 'a recipe builds another input than before');
  assert.ok(Object.keys(RECIPES).length >= 30);
  assert.ok(!isRecipe('s = "@ints(5,1,2,3)"'), 'an @ inside quotes is ordinary text');
  assert.deepEqual(inRunningOrder([test('nums = @range(5)', ''), test('a', ''), test('long sample', '', true)]).map((item) => item.input), ['long sample', 'a', 'nums = @range(5)']);

  // Some judges keep nothing of the output of a program they had to stop.
  const real = process.env.JUDGE0_API_URL;
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', async () => {
      const answer = await (await fetch(real!, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).json() as { status?: { id: number }; stdout: string | null };
      if (answer.status?.id === 5) answer.stdout = null;
      response.setHeader('Content-Type', 'application/json').end(JSON.stringify(answer));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.JUDGE0_API_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}/submissions?wait=true`;
  const silent = await judge(python('while target == 9999: pass\n' + RIGHT));
  server.close();
  process.env.JUDGE0_API_URL = real;
  assert.equal(silent.verdict, 'TLE');
  assert.equal(silent.failed?.test, TWO_SUM[3], 'the examples pass, so the largest test is named');
  console.log('Batch judging: every check passed');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
