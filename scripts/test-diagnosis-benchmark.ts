import assert from 'node:assert/strict';
import { analyzeSubmissionDiagnosis, DiagnosisCategory, NonDiagnosableCondition } from '../lib/intelligence';

interface BenchmarkCase {
  name: string;
  input: Parameters<typeof analyzeSubmissionDiagnosis>[0];
  expected: DiagnosisCategory | NonDiagnosableCondition;
}

const CASES: BenchmarkCase[] = [
  // 12 EDGE_CASE
  ...Array.from({ length: 12 }, (_, i) => ({
    name: `edge-${i + 1}`,
    input: {
      verdict: i % 3 === 0 ? 'Runtime Error' : 'Wrong Answer',
      code: 'def solve(arr): return arr[0] + arr[1]',
      topicTags: ['Arrays'],
      passedCount: i % 2 === 0 ? 2 : 0,
      failedTestCase: {
        input: i % 4 === 0 ? '[]' : i % 4 === 1 ? '[-5, -1]' : i % 4 === 2 ? '[3, 3]' : '0',
        expectedOutput: '0',
        actualOutput: '1',
        error: i % 3 === 0 ? 'IndexError: list index out of range' : undefined,
      },
    },
    expected: 'EDGE_CASE' as const,
  })),
  // 12 COMPLEXITY
  ...Array.from({ length: 12 }, (_, i) => ({
    name: `complexity-${i + 1}`,
    input: {
      verdict: i % 2 === 0 ? 'Time Limit Exceeded' : 'TLE',
      code: 'for (int i = 0; i < n; i++) {\n  for (int j = i + 1; j < n; j++) {\n    if (a[i] + a[j] == t) return {i, j};\n  }\n}',
      topicTags: ['Dynamic Programming'],
      passedCount: 4,
      failedTestCase: { input: 'n=100000', expectedOutput: '42', actualOutput: '' },
    },
    expected: 'COMPLEXITY' as const,
  })),
  // 12 IMPLEMENTATION
  ...Array.from({ length: 12 }, (_, i) => ({
    name: `impl-${i + 1}`,
    input: {
      verdict: i < 4 ? 'Compilation Error' : 'Wrong Answer',
      code: i < 4 ? 'int main( { return 0;' : 'int solve(int n) {\n  int ans = 0;\n  return 0;\n}',
      topicTags: ['Binary Search'],
      passedCount: 0,
      failedTestCase: {
        input: '[1, 2, 3, 4]',
        expectedOutput: '10',
        actualOutput: i < 4 ? '' : i < 8 ? '9' : '0',
        error: i < 4 ? 'error: expected ) before {' : undefined,
      },
    },
    expected: 'IMPLEMENTATION' as const,
  })),
  // 10 WRONG_PATTERN
  ...Array.from({ length: 10 }, (_, i) => ({
    name: `pattern-${i + 1}`,
    input: {
      verdict: 'Wrong Answer',
      code: 'def solve(nums):\n  nums.sort()\n  return nums[0] + nums[1]',
      topicTags: ['Dynamic Programming'],
      passedCount: 0,
      failedTestCase: {
        input: '[4, 1, 7, 2]',
        expectedOutput: '11',
        actualOutput: '3',
      },
    },
    expected: 'WRONG_PATTERN' as const,
  })),
  // 4 INSUFFICIENT_EVIDENCE / EXECUTION_PROVIDER_FAILURE
  {
    name: 'insufficient-1',
    input: { verdict: 'Wrong Answer', code: '', topicTags: ['Trees'], failedTestCase: null },
    expected: 'INSUFFICIENT_EVIDENCE',
  },
  {
    name: 'insufficient-2',
    input: { verdict: 'Wrong Answer', code: 'def f(): pass', topicTags: ['Trees'], failedTestCase: {} },
    expected: 'INSUFFICIENT_EVIDENCE',
  },
  {
    name: 'infra-1',
    input: { verdict: 'Execution Provider Unavailable', code: 'print(1)', topicTags: ['Arrays'], failedTestCase: null },
    expected: 'EXECUTION_PROVIDER_FAILURE',
  },
  {
    name: 'infra-2',
    input: { verdict: 'INTERNAL_ERROR', code: 'print(1)', topicTags: ['Arrays'], failedTestCase: null },
    expected: 'EXECUTION_PROVIDER_FAILURE',
  },
];

assert.equal(CASES.length, 50, 'Benchmark must contain 50 cases');

let correct = 0;
const matrix: Record<string, Record<string, number>> = {};

for (const c of CASES) {
  const result = analyzeSubmissionDiagnosis(c.input);
  matrix[c.expected] = matrix[c.expected] || {};
  matrix[c.expected][result.primaryCategory] = (matrix[c.expected][result.primaryCategory] || 0) + 1;
  if (result.primaryCategory === c.expected) {
    correct += 1;
  } else {
    console.error(`Mismatch ${c.name}: expected ${c.expected}, got ${result.primaryCategory}`);
  }
}

const accuracy = Math.round((correct / CASES.length) * 100);
console.log(`Diagnosis 50-case benchmark: ${correct}/${CASES.length} (${accuracy}% accuracy)`);
console.log('Confusion matrix:', JSON.stringify(matrix));
assert.equal(correct, 50, 'All 50 deterministic diagnosis benchmark cases must match');
