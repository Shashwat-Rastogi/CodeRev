/** Checks Defend Your Code, My Mistakes, Catch the Bug and First Wrong Step against the local judge. */
import './load-env';
import assert from 'node:assert/strict';
import { applyFix, bugLine, BUGS } from '../lib/bugHunt';
import { isRightPrediction, newDefenseData, prepareChange, preparePrediction, ProblemWithTests, runAttack } from '../lib/defense';
import { findFirstWrongStep, lineEdits } from '../lib/firstWrongStep';
import { Attempt, kindOfFix, smallFix, summariseMistakes } from '../lib/mistakes';
import { listMutations, listRepairs, pickMutations } from '../lib/mutations';
import { outputsEquivalent } from '../lib/output';
import { executeCode } from '../lib/piston';
import { explainInvalidInput } from '../lib/stressTest';
import type { Defense } from '@prisma/client';

let passed = 0;
async function check(name: string, test: () => void | Promise<void>) {
  await test();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const changes = (code: string, language: string) => listMutations(code, language).map(({ before, after }) => `${before} => ${after}`);

const BINARY_SEARCH: Record<string, string> = {
  python: 'class Solution:\n    def search(self, nums, target):\n        l, r = 0, len(nums) - 1\n        while l <= r:\n            m = (l + r) // 2\n            if nums[m] == target:\n                return m\n            if nums[m] < target:\n                l = m + 1\n            else:\n                r = m - 1\n        return -1',
  cpp: 'class Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        int l = 0, r = (int)nums.size() - 1;\n        while (l <= r) {\n            int m = l + (r - l) / 2;\n            if (nums[m] == target) return m;\n            if (nums[m] < target) l = m + 1;\n            else r = m - 1;\n        }\n        return -1;\n    }\n};',
  javascript: 'var search = function(nums, target) {\n    let l = 0, r = nums.length - 1;\n    while (l <= r) {\n        const m = (l + r) >> 1;\n        if (nums[m] === target) return m;\n        if (nums[m] < target) l = m + 1;\n        else r = m - 1;\n    }\n    return -1;\n};',
  java: 'class Solution {\n    public int search(int[] nums, int target) {\n        int l = 0, r = nums.length - 1;\n        while (l <= r) {\n            int m = l + (r - l) / 2;\n            if (nums[m] == target) return m;\n            if (nums[m] < target) l = m + 1;\n            else r = m - 1;\n        }\n        return -1;\n    }\n}',
  go: 'func search(nums []int, target int) int {\n    l, r := 0, len(nums)-1\n    for l <= r {\n        m := (l + r) / 2\n        if nums[m] == target {\n            return m\n        }\n        if nums[m] < target {\n            l = m + 1\n        } else {\n            r = m - 1\n        }\n    }\n    return -1\n}',
};

const example = (input: string, expectedOutput: string, isSample = true) => ({ id: input, problemId: 'p', input, expectedOutput, isSample, explanation: null });
const problem = {
  id: 'p', slug: 'binary-search', title: 'Binary Search', statement: 'Return the index of target.', topicTags: '[]',
  constraints: '- `1 <= nums.length <= 10^4`\n- `-10^4 <= nums[i] <= 10^4`\n- All the integers in `nums` are **unique**.\n- `nums` is sorted in ascending order.',
  testCases: [example('nums = [-1,0,3,5,9,12], target = 9', '4'), example('nums = [-1,0,3,5,9,12], target = 2', '-1'), example('nums = [5], target = 5', '0', false)],
} as unknown as ProblemWithTests;

async function main() {
  await check('changes only real operators, not templates, strings, comments or shifts', () => {
    assert.deepEqual(changes('vector<int> a(n); // i < n\nstring s = "a < b";\nx = y << 2;\np->next;\nauto f = [](int a) -> int { return a; };\n#include <vector>', 'cpp'), []);
    assert.deepEqual(changes('for(int i=0;i<n;i++)', 'cpp').sort(), ['for(int i=0;i<n;i++) => for(int i=0;i<=n;i++)', 'for(int i=0;i<n;i++) => for(int i=1;i<n;i++)']);
    assert.deepEqual(changes('const f = (a) => a >= 2;', 'javascript'), ['const f = (a) => a >= 2; => const f = (a) => a > 2;']);
    assert.deepEqual(changes('x = -1  # a and b\nreturn -1', 'python'), []);
    assert.deepEqual(changes('int max(int a, int b) { return a; }', 'cpp'), []);
    assert.ok(changes('return max(a, b)', 'python').includes('return max(a, b) => return min(a, b)'));
    assert.ok(changes('if a and b:', 'python').includes('if a and b: => if a or b:'));
  });
  await check('finds something to change in a plain hash map solution', () => {
    const python = 'for i, n in enumerate(nums):\n    if target - n in seen:\n        return [seen[target - n], i]\n    seen[n] = i';
    assert.deepEqual(changes(python, 'python').sort(), [
      'if target - n in seen: => if target + n in seen:',
      'if target - n in seen: => if target - n not in seen:',
      'return [seen[target - n], i] => return [seen[target + n], i]',
    ]);
    assert.deepEqual(changes('if (seen.has(x)) return false;', 'javascript').sort(), ['if (seen.has(x)) return false; => if (!seen.has(x)) return false;', 'if (seen.has(x)) return false; => if (seen.has(x)) return true;']);
    assert.deepEqual(changes('if (!seen.count(x)) go(x);', 'cpp'), ['if (!seen.count(x)) go(x); => if (seen.count(x)) go(x);']);
    assert.deepEqual(changes('return -x\ny = 1e-9\nz = [a for a in b]', 'python'), []);
  });
  await check('stays fast on hostile code and refuses huge code', () => {
    const started = Date.now();
    for (const text of ['<'.repeat(19_000), 'range('.repeat(3_000), `${'a'.repeat(19_000)}`, `${' '.repeat(19_000)}max(`, 'return '.repeat(2_800)]) { listMutations(text, 'cpp'); listRepairs(text); }
    assert.ok(Date.now() - started < 3_000, `took ${Date.now() - started} ms`);
    assert.deepEqual(listMutations('a < b\n'.repeat(5_000), 'cpp'), []);
  });
  await check('spreads candidates over different lines', () => {
    const lines = pickMutations(BINARY_SEARCH.cpp, 'cpp', 5).map((mutation) => mutation.line);
    assert.equal(new Set(lines).size, 5);
  });
  await check('reads the constraints when an input is typed by hand', () => {
    const invalid = (input: string) => explainInvalidInput(input, [problem.testCases[0].input], problem.constraints);
    assert.equal(invalid('nums = [1,2], target = 1'), null);
    assert.match(invalid('nums = [1,2]')!, /like the example/);
    assert.match(invalid('nums = 4, target = 1')!, /a list/);
    assert.match(invalid('nums = [], target = 1')!, /length of nums/);
    assert.match(invalid('nums = [99999], target = 1')!, /every value/);
    assert.match(invalid('nums = [1,1], target = 1')!, /all different/);
    assert.match(invalid('nums = [2,1], target = 1')!, /sorted/);
    assert.match(explainInvalidInput('nums = [1], k = 2', ['nums = [1,2], k = 1'], '1 <= k <= nums.length')!, /at most the length/);
    assert.equal(explainInvalidInput('anything', ['["LRUCache"]\n[[2]]'], ''), null);
  });

  await Promise.all(Object.entries(BINARY_SEARCH).map(([language, code]) => check(`a full round works in ${language}`, async () => {
    const change = await prepareChange(code, language, problem);
    assert.ok(change, 'a breakable change is found');
    const defense = { ...newDefenseData('u', problem, code, language, change), id: 'd' } as unknown as Defense;
    const inputs = ['nums = [5], target = 5', 'nums = [1,3], target = 3', 'nums = [1,3], target = 1', 'nums = [1,3,5], target = 5', 'nums = [1,3,5], target = 1', 'nums = [1,3,5,7], target = 9', 'nums = [1,3,5,7], target = 7', 'nums = [2], target = 1', 'nums = [1,3,5], target = 4', 'nums = [1,3,5], target = 0'];
    let broken = false;
    for (const input of inputs) if (!broken) broken = (await runAttack(defense, problem, input)).kind === 'broken';
    assert.ok(broken, `no input broke: ${change.mutation.before} => ${change.mutation.after}`);
    const prediction = await preparePrediction(defense, problem, '');
    const asked = { ...defense, ...prediction } as Defense;
    assert.ok(isRightPrediction(prediction.predictExpected, asked, problem));
    assert.ok(!isRightPrediction('12345', asked, problem));
  })));

  await check('every bug has one wrong line, and hides its answer', () => {
    for (const bug of BUGS) for (const { code, wrong, right } of Object.values(bug.versions)) {
      assert.equal(code.split('\n').filter((line) => line.trim() === wrong).length, 1, `${bug.id}: ${wrong}`);
      assert.ok(!code.includes(right) || wrong.includes(right), bug.id);
    }
  });
  for (let index = 0; index < BUGS.length; index += 4) {
    await Promise.all(BUGS.slice(index, index + 4).map((bug) => check(`${bug.id}: the bug passes its example and fails its test, the fix passes all`, async () => {
      for (const language of ['python', 'cpp'] as const) {
        const { code, right } = bug.versions[language];
        const indent = code.split('\n')[bugLine(bug, language) - 1].match(/^\s*/)![0];
        const fixed = applyFix(bug, language, indent + right);
        const passes = async (source: string, test: { input: string; output: string }) => {
          const result = await executeCode(language, source, test.input, bug.id);
          return result.verdict === 'Accepted' && outputsEquivalent(result.stdout, test.output, { slug: bug.id, statement: '' });
        };
        assert.ok(await passes(code, bug.example), `${language}: buggy code passes the example`);
        assert.ok(!(await passes(code, bug.tests[0])), `${language}: buggy code fails the first test`);
        for (const test of [...bug.tests, bug.example]) assert.ok(await passes(fixed, test), `${language}: fix passes ${test.input}`);
      }
    })));
  }

  await check('names the cause of a mistake from its fix', () => {
    const kind = (failed: string, right: string) => { const fix = smallFix(failed, right); return fix && kindOfFix(fix)?.kind; };
    assert.equal(kind('while (l < r) {', 'while (l <= r) {'), 'boundary');
    assert.equal(kind('for i in range(n):', 'for i in range(n + 1):'), 'boundary');
    assert.equal(kind('best = 0', 'best = -1'), 'start');
    assert.equal(kind('if a and b:', 'if a or b:'), 'logic');
    assert.equal(kind('x = 1\nreturn x', 'if not nums: return 0\nx = 1\nreturn x'), 'edge');
    assert.equal(kind('a = b', 'c = d(e)'), undefined);
    assert.equal(kind('x=a+1', 'x = a + 1'), undefined, 'spacing is not a mistake');
    assert.equal(smallFix('a\nb\nc\nd\ne', 'f\ng\nh\ni\nj'), null);
  });
  await check('counts each problem once and puts the worst habit first', () => {
    const at = (day: number) => new Date(Date.UTC(2026, 0, day));
    const attempt = (problemId: string, status: string, code: string, day: number): Attempt => ({ problemId, slug: problemId, title: problemId, language: 'cpp', status, code, failedTestCase: null, createdAt: at(day) });
    const report = summariseMistakes([
      attempt('a', 'Accepted', 'while (l <= r) {', 3), attempt('a', 'Wrong Answer', 'while (l < r) {', 1), attempt('a', 'Wrong Answer', 'while (l < r) {', 2),
      attempt('b', 'Runtime Error', 'i <= n;', 4), attempt('b', 'Accepted', 'i < n;', 5),
      attempt('c', 'TLE', 'x', 6), attempt('d', 'Wrong Answer', 'x', 7), attempt('e', 'Wrong Answer', 'x', 7), attempt('f', 'Wrong Answer', 'x', 7),
    ], at(15));
    assert.deepEqual(report.map(({ kind, problems }) => [kind, problems]), [['boundary', 2], ['slow', 1], ['other', 3]]);
    assert.equal(report[0].examples.find((item) => item.slug === 'a')?.after, 'while (l <= r) {');
    assert.equal(report[0].recent, 2);
    assert.equal(report[1].examples[0].solved, false);
  });

  const follow = (code: string, slug: string, failing: [string, string], examples: Array<[string, string]>, acceptedCode?: string) => findFirstWrongStep({
    code, problem: { slug, statement: '' }, failing: { input: failing[0], output: failing[1] },
    examples: examples.map(([input, output]) => ({ input, output })), acceptedCode, allowAi: false,
  });
  await check('first wrong step: a loop that stops too early', async () => {
    const result = await follow(BINARY_SEARCH.python.replace('l <= r', 'l < r'), 'binary-search', ['nums = [5], target = 5', '0'], [['nums = [-1,0,3,5,9,12], target = 9', '4']]);
    assert.equal(result.type, 'found');
    if (result.type !== 'found') return;
    assert.equal(result.step.line, 4);
    assert.match(result.step.yourNext, /went to line 12/);
    assert.match(result.step.rightNext, /went to line 5/);
    assert.equal(result.step.fix[0].after, 'while l <= r:');
  });
  await check('first wrong step: a starting value, with the wrong variable named', async () => {
    const code = 'class Solution:\n    def maxSubArray(self, nums):\n        best = 0\n        cur = 0\n        for n in nums:\n            cur = max(n, cur + n)\n            best = max(best, cur)\n        return best';
    const result = await follow(code, 'maximum-subarray', ['nums = [-3,-1]', '-1'], [['nums = [5,4,-1,7,8]', '23']]);
    assert.ok(result.type === 'found');
    assert.deepEqual([result.step.line, result.step.variables[0].name, result.step.variables[0].yours], [3, 'best', '0']);
  });
  await check('first wrong step: recursion on trees, crashes and in-place answers', async () => {
    const depth = 'class Solution:\n    def maxDepth(self, root):\n        if not root:\n            return 1\n        return 1 + max(self.maxDepth(root.left), self.maxDepth(root.right))';
    const tree = await follow(depth, 'maximum-depth-of-binary-tree', ['root = [3,9,20,null,null,15,7]', '3'], [['root = [1,null,2]', '2']], depth.replace('return 1\n', 'return 0\n'));
    assert.ok(tree.type === 'found');
    assert.equal(tree.step.line, 4);
    assert.match(tree.step.yourNext, /returned 1/);
    const crash = await follow('class Solution:\n    def search(self, nums, target):\n        i = 0\n        while i <= len(nums):\n            if nums[i] == target:\n                return i\n            i += 1\n        return -1', 'binary-search', ['nums = [1,3], target = 2', '-1'], [['nums = [1,3], target = 3', '1']]);
    assert.ok(crash.type === 'found');
    assert.equal(crash.step.line, 4);
    const moved = await follow('class Solution:\n    def moveZeroes(self, nums):\n        w = 0\n        for r in range(len(nums) - 1):\n            if nums[r] != 0:\n                nums[w], nums[r] = nums[r], nums[w]\n                w += 1', 'move-zeroes', ['nums = [0,1,0,3,12]', '[1,3,12,0,0]'], [['nums = [0]', '[0]']]);
    assert.ok(moved.type === 'found');
    assert.equal(moved.step.line, 4);
  });
  await check('first wrong step: says so when there is no small fix, nothing wrong, or endless code', async () => {
    const wrong = 'class Solution:\n    def search(self, nums, target):\n        return 7';
    assert.equal((await follow(wrong, 'binary-search', ['nums = [5], target = 5', '0'], [['nums = [1,3], target = 3', '1']])).type, 'no-small-fix');
    assert.equal((await follow(BINARY_SEARCH.python, 'binary-search', ['nums = [5], target = 5', '0'], [])).type, 'already-right');
    assert.equal((await follow('print(1)', 'binary-search', ['nums = [5], target = 5', '0'], [])).type, 'unsupported');
    const endless = 'class Solution:\n    def search(self, nums, target):\n        while True:\n            target = target + 1';
    assert.equal((await follow(endless, 'binary-search', ['nums = [5], target = 5', '0'], [])).type, 'no-small-fix');
  });
  await check('several right answers count as the same, and a prediction asks what the code itself gives', async () => {
    const first = 'class Solution:\n    def findPeakElement(self, nums):\n        return 1';
    const last = first.replace('return 1', 'return 5');
    const peaks = { ...problem, slug: 'find-peak-element' } as ProblemWithTests;
    const round = { language: 'python', originalCode: first, changedCode: last } as Defense;
    assert.equal((await runAttack(round, peaks, 'nums = [1,2,1,3,5,6,4]')).kind, 'same');
    assert.equal((await runAttack(round, peaks, 'nums = [1,2,1,3,5,4,3]')).kind, 'broken');
    const prediction = { predictExpected: '5', predictInput: 'nums = [1,2,1,3,5,6,4]' } as Defense;
    assert.ok(isRightPrediction('5', prediction, peaks));
    assert.ok(!isRightPrediction('1', prediction, peaks));
  });
  await check('a full round works on a question with special inputs', async () => {
    const code = 'class Solution:\n    def firstBadVersion(self, n):\n        for version in range(1, n + 1):\n            if isBadVersion(version):\n                return version';
    const versions = { ...problem, slug: 'first-bad-version', constraints: '- `1 <= bad <= n <= 2^31 - 1`', testCases: [example('n = 5, bad = 4', '4'), example('n = 1, bad = 1', '1')] } as unknown as ProblemWithTests;
    const change = await prepareChange(code, 'python', versions);
    assert.ok(change);
    const defense = { ...newDefenseData('u', versions, code, 'python', change), id: 'd' } as unknown as Defense;
    assert.equal((await preparePrediction(defense, versions, '')).predictTarget, 'changed', 'no made-up input');
  });
  await check('first wrong step: refuses random answers and special inputs', async () => {
    const pick = 'class Solution:\n    def __init__(self, nums): self.n = nums\n    def pick(self, target): return 0';
    assert.equal((await follow(pick, 'random-pick-index', ['["Solution","pick"]\n[[[1,2]],[2]]', '[null,1]'], [])).type, 'unsupported');
    assert.equal((await follow('class Solution:\n    def firstBadVersion(self, n):\n        return n - 1', 'first-bad-version', ['n = 5, bad = 5', '5'], [])).type, 'unsupported');
  });
  await check('compares two programs only when they line up', () => {
    assert.deepEqual(lineEdits('a\nb\n', 'a\nc'), [[2, 'c']]);
    assert.equal(lineEdits('a\nb', 'a'), null);
    assert.equal(lineEdits('a', 'a'), null);
  });
  console.log(`\n${passed} checks passed`);
}

main().then(() => process.exit(0), (error: unknown) => { console.error(error); process.exit(1); });
