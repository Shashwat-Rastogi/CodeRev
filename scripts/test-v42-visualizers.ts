import assert from 'node:assert/strict';
import {
  runBfs,
  runBinarySearch,
  runDfs,
  runFibonacciMemo,
  runLinkedListReversal,
  runMaximalSquare,
  runMergeSort,
  runQuickSort,
  runSlidingWindow,
  runTwoPointers,
} from '../lib/visualizers/engine';

// 1. Maximal Square reference & educational state verification
const matrix = [
  [1, 0, 1, 0, 0],
  [1, 0, 1, 1, 1],
  [1, 1, 1, 1, 1],
  [1, 0, 0, 1, 0],
];
const msRun1 = runMaximalSquare(matrix);
const msRun2 = runMaximalSquare(matrix);
assert.equal(msRun1.result, 4);
assert.deepEqual(msRun1.frames, msRun2.frames, 'Maximal Square must be deterministic');
assert.ok(msRun1.commonMistakes && msRun1.commonMistakes.length >= 2);
assert.ok(msRun1.boundaryCases && msRun1.boundaryCases.length >= 3);

const lastFrame = msRun1.frames[msRun1.frames.length - 1];
assert.ok(lastFrame.sourceMatrix, 'sourceMatrix must be preserved');
for (const label of ['Cell', 'matrix[i][j]', 'Top', 'Left', 'Diag', 'Min', 'dp[i][j]', 'Max Side', 'Max Area']) {
  assert.ok(
    lastFrame.state.some((s) => s.label === label),
    `Maximal Square frame missing state label: ${label}`,
  );
}

// Boundary matrices
assert.equal(runMaximalSquare([]).result, 0);
assert.equal(runMaximalSquare([[0, 0], [0, 0]]).result, 0);
assert.equal(runMaximalSquare([[1]]).result, 1);
assert.equal(runMaximalSquare([[1, 1, 1]]).result, 1);

// 2. Zero generic pseudocode across all 10 engines
const runs = [
  runBinarySearch([-5, 0, 3, 5, 9], 5),
  runTwoPointers([1, 2, 4, 6, 10], 10),
  runSlidingWindow([2, 1, 5, 1, 3], 3),
  runMergeSort([8, 3, 5, 1]),
  runQuickSort([10, 7, 8, 9, 1]),
  runBfs(['0', '1', '2', '3'], [[0, 1], [0, 2], [1, 3]], 0),
  runDfs(['0', '1', '2', '3'], [[0, 1], [0, 2], [1, 3]], 0),
  runLinkedListReversal([1, 2, 3, 4]),
  runFibonacciMemo(6),
  msRun1,
];

for (const run of runs) {
  assert.ok(run.frames.length > 0, `${run.id} must produce frames`);
  for (const line of run.pseudocode) {
    assert.ok(!/inspect the next candidate|update the invariant and continue/i.test(line), `${run.id} has generic pseudocode`);
  }
}

console.log('V4.2 Visualizer Engine & Maximal Square Suite: ALL PASSED');
