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

// 1. Binary Search
assert.equal(runBinarySearch([], 5).result, -1);
assert.equal(runBinarySearch([5], 5).result, 0);
assert.equal(runBinarySearch([5], 3).result, -1);
assert.equal(runBinarySearch([-5, 0, 3, 5, 9, 12], -5).result, 0);
assert.equal(runBinarySearch([-5, 0, 3, 5, 9, 12], 12).result, 5);
assert.equal(runBinarySearch([-5, 0, 3, 5, 9, 12], 7).result, -1);
assert.ok(runBinarySearch([3, 1, 2], 2).error);

// 2. Two Pointers
assert.equal(runTwoPointers([], 5).result, null);
assert.equal(runTwoPointers([5], 5).result, null);
assert.deepEqual(runTwoPointers([-4, -1, 2, 3, 5], 1).result, [0, 4]);
assert.equal(runTwoPointers([1, 2, 3, 4], 10).result, null);
assert.ok(runTwoPointers([5, 1, 2], 3).error);

// 3. Sliding Window
assert.equal(runSlidingWindow([5], 1).result, 5);
assert.equal(runSlidingWindow([2, 1, 5, 1, 3, 2], 3).result, 9);
assert.equal(runSlidingWindow([-2, -1, -3], 2).result, -3);
assert.ok(runSlidingWindow([], 1).error);
assert.ok(runSlidingWindow([1, 2], 3).error);

// 4. Merge Sort
assert.deepEqual(runMergeSort([]).result, []);
assert.deepEqual(runMergeSort([7]).result, [7]);
assert.deepEqual(runMergeSort([5, -2, 8, 3, 5, 0]).result, [-2, 0, 3, 5, 5, 8]);

// 5. Quick Sort
assert.deepEqual(runQuickSort([]).result, []);
assert.deepEqual(runQuickSort([4]).result, [4]);
assert.deepEqual(runQuickSort([10, 7, 8, 9, 1, 5, -3]).result, [-3, 1, 5, 7, 8, 9, 10]);

// 6. BFS (cycles, disconnected, self-loops, isolated)
const bfsRes = runBfs(['A', 'B', 'C', 'D', 'E'], [[0, 1], [0, 2], [1, 2], [2, 2], [3, 4]], 0);
assert.deepEqual(bfsRes.result, ['A', 'B', 'C']);
assert.deepEqual(runBfs(['Solo'], [[0, 0]], 0).result, ['Solo']);
assert.ok(runBfs([], [], 0).error);

// 7. DFS
const dfsRes = runDfs(['A', 'B', 'C', 'D'], [[0, 1], [1, 2], [2, 0]], 0);
assert.deepEqual(dfsRes.result, ['A', 'B', 'C']);
assert.deepEqual(runDfs(['Solo'], [], 0).result, ['Solo']);

// 8. Linked List Reversal
assert.deepEqual(runLinkedListReversal([]).result, []);
assert.deepEqual(runLinkedListReversal([42]).result, [42]);
assert.deepEqual(runLinkedListReversal([1, 2]).result, [2, 1]);
assert.deepEqual(runLinkedListReversal([1, 2, 3, 4, 5]).result, [5, 4, 3, 2, 1]);

// 9. Fibonacci Memoization
assert.equal(runFibonacciMemo(0).result, 0);
assert.equal(runFibonacciMemo(1).result, 1);
assert.equal(runFibonacciMemo(10).result, 55);
assert.ok(runFibonacciMemo(-1).error);

// 10. Maximal Square
assert.equal(runMaximalSquare([]).result, 0);
assert.equal(runMaximalSquare([[0, 0], [0, 0]]).result, 0);
assert.equal(runMaximalSquare([[1, 1], [1, 1]]).result, 4);
assert.equal(
  runMaximalSquare([
    [1, 0, 1, 0, 0],
    [1, 0, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [1, 0, 0, 1, 0],
  ]).result,
  4,
);
assert.ok(runMaximalSquare([[1, 2]]).error);

console.log('V3 10-algorithm deterministic visualizer engine suite: ALL PASSED');
