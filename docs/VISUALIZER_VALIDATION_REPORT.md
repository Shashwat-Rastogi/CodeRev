# CodeRev — Algorithm Visualizer Validation Report

**Test Suite:** `npx tsx scripts/test-v3-visualizers.ts`, `npm run verify:visualizers`, `npm run test:visualizer-layout`  
**Status:** `VERIFIED`

| # | Algorithm | Deterministic Engine | Edge Cases Tested | Result |
|---|---|---|---|---|
| 1 | Binary Search | `runBinarySearch` | Empty, single element, absent, first/last index, negative values, unsorted rejection | `VERIFIED` |
| 2 | Two Pointers | `runTwoPointers` | Empty, single element, negative values, no valid pair, unsorted rejection | `VERIFIED` |
| 3 | Sliding Window | `runSlidingWindow` | Single element, `k = 1`, negative values (fixed window), invalid `k` rejection | `VERIFIED` |
| 4 | Merge Sort | `runMergeSort` | Empty, single element, duplicates, negative values | `VERIFIED` |
| 5 | Quick Sort | `runQuickSort` | Empty, single element, unsorted with negatives | `VERIFIED` |
| 6 | Breadth-First Search | `runBfs` | Cycles, self-loops, disconnected components, isolated node, empty graph rejection | `VERIFIED` |
| 7 | Depth-First Search | `runDfs` | Cycles, disconnected components, isolated node | `VERIFIED` |
| 8 | Linked List Reversal | `runLinkedListReversal` | Empty list, 1 node, 2 nodes, N nodes | `VERIFIED` |
| 9 | Fibonacci (Memoization) | `runFibonacciMemo` | `n = 0`, `n = 1`, `n = 10` (`55`), negative `n` rejection | `VERIFIED` |
| 10 | Maximal Square (DP) | `runMaximalSquare` | Empty matrix, all-zero, all-one, rectangular mixed matrix, invalid cell rejection | `VERIFIED` |

- **Controls Verified:** Play, Pause, Previous, Next, Reset, Speed (`0.5x–2x`), Custom Input validation, Learn Mode, and Practice Mode prediction checkpoints (`components/problems/InteractiveLabVisualizer.tsx`).
- **Existing 75-Problem Catalog:** each lesson runs its real algorithm. `verify:visualizers` compares all 75 (and the 10 above) with independent solvers on seeded random inputs, and `test:visualizer-layout` draws all 806 sample steps.
