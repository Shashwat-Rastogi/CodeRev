import type { LessonFrame } from '@/components/problems/ProblemVisualizer';

export type PriorityAlgorithmId =
  | 'binary-search'
  | 'two-pointers'
  | 'sliding-window'
  | 'merge-sort'
  | 'quick-sort'
  | 'bfs'
  | 'dfs'
  | 'linked-list-reversal'
  | 'fibonacci-memo'
  | 'maximal-square';

export interface PracticePrompt {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface EngineFrame extends LessonFrame {
  practice?: PracticePrompt;
  sourceMatrix?: number[][];
}

export interface AlgorithmRunResult<T = unknown> {
  id: PriorityAlgorithmId;
  title: string;
  pattern: string;
  pseudocode: string[];
  timeComplexity: string;
  spaceComplexity: string;
  conceptNotes: string[];
  commonMistakes?: string[];
  boundaryCases?: string[];
  frames: EngineFrame[];
  result: T;
  error?: string;
}

function makeErrorResult<T>(
  id: PriorityAlgorithmId,
  title: string,
  pattern: string,
  error: string,
  fallbackResult: T,
): AlgorithmRunResult<T> {
  return {
    id,
    title,
    pattern,
    pseudocode: [],
    timeComplexity: '-',
    spaceComplexity: '-',
    conceptNotes: [],
    frames: [],
    result: fallbackResult,
    error,
  };
}

export function runBinarySearch(array: number[], target: number): AlgorithmRunResult<number> {
  const title = 'Binary Search';
  const pattern = 'Binary Search';
  if (!Array.isArray(array) || array.length > 24 || !Number.isFinite(target)) {
    return makeErrorResult('binary-search', title, pattern, 'Provide up to 24 numbers and a valid numeric target.', -1);
  }
  for (let i = 1; i < array.length; i++) {
    if (array[i] < array[i - 1]) {
      return makeErrorResult('binary-search', title, pattern, 'Binary Search requires a sorted (non-decreasing) array.', -1);
    }
  }
  const pseudocode = [
    'left = 0, right = n - 1',
    'while left <= right:',
    '  mid = left + floor((right - left) / 2)',
    '  if arr[mid] == target: return mid',
    '  if arr[mid] < target: left = mid + 1',
    '  else: right = mid - 1',
    'return -1',
  ];
  const conceptNotes = [
    'Sorting guarantees monotonic ordering so half the search space can be safely discarded at each step.',
    'If duplicate targets exist, this standard implementation returns the first matching midpoint encountered, not necessarily the leftmost.',
  ];
  const frames: EngineFrame[] = [];
  if (array.length === 0) {
    frames.push({
      visualType: 'array',
      values: ['empty'],
      active: [],
      codeLine: 7,
      commentary: 'Array is empty (n = 0). Loop condition left <= right fails immediately; return -1.',
      state: [{ label: 'Result', value: '-1' }],
    });
    return { id: 'binary-search', title, pattern, pseudocode, timeComplexity: 'O(log n)', spaceComplexity: 'O(1)', conceptNotes, frames, result: -1 };
  }

  let left = 0;
  let right = array.length - 1;
  let found = -1;
  frames.push({
    visualType: 'array',
    values: [...array],
    active: [left, right],
    pointers: { L: left, R: right },
    codeLine: 1,
    commentary: `Initialize search bounds L = 0 and R = ${right} for target ${target}.`,
    state: [{ label: 'Target', value: String(target) }, { label: 'Range', value: `[${left}, ${right}]` }],
  });

  while (left <= right) {
    const mid = left + Math.floor((right - left) / 2);
    const val = array[mid];
    const nextAction =
      val === target ? `Found target at index ${mid}` : val < target ? `Move L to ${mid + 1}` : `Move R to ${mid - 1}`;
    frames.push({
      visualType: 'array',
      values: [...array],
      active: [mid],
      pointers: { L: left, M: mid, R: right },
      codeLine: 3,
      commentary: `Check midpoint M = ${mid} with arr[${mid}] = ${val} against target ${target}.`,
      state: [{ label: 'L / M / R', value: `${left} / ${mid} / ${right}` }, { label: 'arr[M]', value: String(val) }],
      practice: {
        question: `arr[${mid}] = ${val} and target = ${target}. What happens next?`,
        options: [`Found target at index ${mid}`, `Move L to ${mid + 1}`, `Move R to ${mid - 1}`],
        correctIndex: val === target ? 0 : val < target ? 1 : 2,
        explanation:
          val === target
            ? `arr[${mid}] equals ${target}, so we return ${mid}.`
            : val < target
            ? `Since ${val} < ${target} and the array is sorted, target cannot be in [L..M].`
            : `Since ${val} > ${target} and the array is sorted, target cannot be in [M..R].`,
      },
    });
    if (val === target) {
      found = mid;
      frames.push({
        visualType: 'array',
        values: [...array],
        active: [mid],
        pointers: { M: mid },
        codeLine: 4,
        commentary: `${nextAction}. Terminating search.`,
        state: [{ label: 'Result', value: String(mid) }],
      });
      break;
    }
    if (val < target) {
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }

  if (found === -1) {
    frames.push({
      visualType: 'array',
      values: [...array],
      active: [],
      codeLine: 7,
      commentary: `Search bounds crossed (L = ${left} > R = ${right}). Target ${target} is absent; return -1.`,
      state: [{ label: 'Result', value: '-1' }],
    });
  }

  return {
    id: 'binary-search',
    title,
    pattern,
    pseudocode,
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
    conceptNotes,
    frames,
    result: found,
  };
}

export function runTwoPointers(array: number[], target: number): AlgorithmRunResult<[number, number] | null> {
  const title = 'Two Pointers (Pair Sum)';
  const pattern = 'Two Pointers';
  if (!Array.isArray(array) || array.length > 24 || !Number.isFinite(target)) {
    return makeErrorResult('two-pointers', title, pattern, 'Provide up to 24 numbers and a valid numeric target.', null);
  }
  for (let i = 1; i < array.length; i++) {
    if (array[i] < array[i - 1]) {
      return makeErrorResult('two-pointers', title, pattern, 'Opposite-direction Two Pointers requires a sorted array.', null);
    }
  }
  const pseudocode = [
    'left = 0, right = n - 1',
    'while left < right:',
    '  sum = arr[left] + arr[right]',
    '  if sum == target: return [left, right]',
    '  if sum < target: left += 1',
    '  else: right -= 1',
    'return null',
  ];
  const conceptNotes = [
    'Sorted order means increasing left increases the sum and decreasing right decreases the sum.',
  ];
  const frames: EngineFrame[] = [];
  if (array.length < 2) {
    frames.push({
      visualType: 'array',
      values: array.length ? [...array] : ['empty'],
      active: [],
      codeLine: 7,
      commentary: `Need at least 2 elements to form a pair (n = ${array.length}). Return null.`,
      state: [{ label: 'Result', value: 'null' }],
    });
    return { id: 'two-pointers', title, pattern, pseudocode, timeComplexity: 'O(n)', spaceComplexity: 'O(1)', conceptNotes, frames, result: null };
  }

  let left = 0;
  let right = array.length - 1;
  let pair: [number, number] | null = null;

  while (left < right) {
    const sum = array[left] + array[right];
    frames.push({
      visualType: 'array',
      values: [...array],
      active: [left, right],
      pointers: { L: left, R: right },
      codeLine: 3,
      commentary: `Pair (${array[left]}, ${array[right]}) sums to ${sum} vs target ${target}.`,
      state: [{ label: 'Sum', value: String(sum) }, { label: 'Target', value: String(target) }],
      practice: {
        question: `Sum is ${sum} and target is ${target}. Which pointer moves?`,
        options: ['Found pair', 'Move L right (left += 1)', 'Move R left (right -= 1)'],
        correctIndex: sum === target ? 0 : sum < target ? 1 : 2,
        explanation: sum === target ? 'Exact match found.' : sum < target ? 'Need a larger sum, so advance L.' : 'Need a smaller sum, so decrement R.',
      },
    });
    if (sum === target) {
      pair = [left, right];
      break;
    }
    if (sum < target) left += 1;
    else right -= 1;
  }

  frames.push({
    visualType: 'array',
    values: [...array],
    active: pair ? pair : [],
    pointers: pair ? { L: pair[0], R: pair[1] } : undefined,
    codeLine: pair ? 4 : 7,
    commentary: pair ? `Found valid pair at indices [${pair[0]}, ${pair[1]}].` : 'Pointers met with no valid pair; return null.',
    state: [{ label: 'Result', value: pair ? `[${pair[0]}, ${pair[1]}]` : 'null' }],
  });

  return { id: 'two-pointers', title, pattern, pseudocode, timeComplexity: 'O(n)', spaceComplexity: 'O(1)', conceptNotes, frames, result: pair };
}

export function runSlidingWindow(array: number[], k: number): AlgorithmRunResult<number | null> {
  const title = 'Sliding Window (Fixed Max Sum)';
  const pattern = 'Sliding Window';
  if (!Array.isArray(array) || array.length === 0) {
    return makeErrorResult('sliding-window', title, pattern, 'Array must contain at least 1 element.', null);
  }
  if (!Number.isInteger(k) || k < 1 || k > array.length) {
    return makeErrorResult('sliding-window', title, pattern, `Window size k must be an integer between 1 and ${array.length}.`, null);
  }
  const pseudocode = [
    'windowSum = sum(arr[0..k-1]), best = windowSum',
    'for right = k to n - 1:',
    '  windowSum += arr[right] - arr[right - k]',
    '  best = max(best, windowSum)',
    'return best',
  ];
  const conceptNotes = [
    'Fixed-size sliding window reuses the overlapping (k - 1) elements in O(1) per step instead of recomputing from scratch.',
    'Note: variable-size sum contraction arguments require non-negative numbers; fixed-size windows work on any numbers.',
  ];
  const frames: EngineFrame[] = [];
  let windowSum = 0;
  for (let i = 0; i < k; i++) windowSum += array[i];
  let best = windowSum;

  frames.push({
    visualType: 'array',
    values: [...array],
    active: Array.from({ length: k }, (_, i) => i),
    pointers: { L: 0, R: k - 1 },
    codeLine: 1,
    commentary: `Initial window [0..${k - 1}] sum = ${windowSum}, best = ${best}.`,
    state: [{ label: 'Window Sum', value: String(windowSum) }, { label: 'Best', value: String(best) }],
  });

  for (let right = k; right < array.length; right++) {
    const left = right - k + 1;
    const leaving = array[right - k];
    const entering = array[right];
    windowSum += entering - leaving;
    best = Math.max(best, windowSum);
    frames.push({
      visualType: 'array',
      values: [...array],
      active: Array.from({ length: k }, (_, idx) => left + idx),
      pointers: { L: left, R: right },
      codeLine: 3,
      commentary: `Slide window to [${left}..${right}]: +${entering} - (${leaving}) => sum = ${windowSum}, best = ${best}.`,
      state: [{ label: 'Window Sum', value: String(windowSum) }, { label: 'Best', value: String(best) }],
    });
  }

  return { id: 'sliding-window', title, pattern, pseudocode, timeComplexity: 'O(n)', spaceComplexity: 'O(1)', conceptNotes, frames, result: best };
}

export function runMergeSort(array: number[]): AlgorithmRunResult<number[]> {
  const title = 'Merge Sort';
  const pattern = 'Sorting';
  if (!Array.isArray(array) || array.length > 20) {
    return makeErrorResult('merge-sort', title, pattern, 'Provide an array of at most 20 numbers.', []);
  }
  const pseudocode = [
    'mergeSort(arr, l, r):',
    '  if l >= r: return',
    '  mid = (l + r) / 2',
    '  mergeSort(arr, l, mid)',
    '  mergeSort(arr, mid + 1, r)',
    '  merge(arr, l, mid, r)',
  ];
  const conceptNotes = [
    'Divide-and-conquer splits the array recursively and merges sorted halves stably using O(n) auxiliary space.',
  ];
  const frames: EngineFrame[] = [];
  const arr = [...array];

  frames.push({
    visualType: 'bars',
    bars: [...arr],
    active: [],
    codeLine: 1,
    commentary: `Initial array of length ${arr.length}.`,
    state: [{ label: 'Length', value: String(arr.length) }],
  });

  function mergeSort(l: number, r: number) {
    if (l >= r) return;
    const mid = Math.floor((l + r) / 2);
    frames.push({
      visualType: 'bars',
      bars: [...arr],
      active: [l, mid, r],
      codeLine: 3,
      commentary: `Split range [${l}..${r}] at mid = ${mid} into [${l}..${mid}] and [${mid + 1}..${r}].`,
      state: [{ label: 'Split', value: `[${l}..${mid}] | [${mid + 1}..${r}]` }],
    });
    mergeSort(l, mid);
    mergeSort(mid + 1, r);

    const leftPart = arr.slice(l, mid + 1);
    const rightPart = arr.slice(mid + 1, r + 1);
    let i = 0;
    let j = 0;
    let k = l;
    while (i < leftPart.length && j < rightPart.length) {
      if (leftPart[i] <= rightPart[j]) {
        arr[k++] = leftPart[i++];
      } else {
        arr[k++] = rightPart[j++];
      }
    }
    while (i < leftPart.length) arr[k++] = leftPart[i++];
    while (j < rightPart.length) arr[k++] = rightPart[j++];

    frames.push({
      visualType: 'bars',
      bars: [...arr],
      active: Array.from({ length: r - l + 1 }, (_, idx) => l + idx),
      codeLine: 6,
      commentary: `Merged [${l}..${mid}] and [${mid + 1}..${r}] into sorted range [${arr.slice(l, r + 1).join(', ')}].`,
      state: [{ label: 'Merged Range', value: `[${l}..${r}]` }],
    });
  }

  mergeSort(0, arr.length - 1);
  return { id: 'merge-sort', title, pattern, pseudocode, timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)', conceptNotes, frames, result: arr };
}

export function runQuickSort(array: number[]): AlgorithmRunResult<number[]> {
  const title = 'Quick Sort';
  const pattern = 'Sorting';
  if (!Array.isArray(array) || array.length > 20) {
    return makeErrorResult('quick-sort', title, pattern, 'Provide an array of at most 20 numbers.', []);
  }
  const pseudocode = [
    'quickSort(arr, low, high):',
    '  if low >= high: return',
    '  p = partition(arr, low, high)',
    '  quickSort(arr, low, p - 1)',
    '  quickSort(arr, p + 1, high)',
  ];
  const conceptNotes = [
    'Average time is O(n log n), but unbalanced pivot choices (e.g., already sorted array with last-element pivot) degrade to O(n^2) worst-case.',
  ];
  const frames: EngineFrame[] = [];
  const arr = [...array];

  frames.push({
    visualType: 'bars',
    bars: [...arr],
    active: [],
    codeLine: 1,
    commentary: `Initial array of length ${arr.length}.`,
    state: [{ label: 'Length', value: String(arr.length) }],
  });

  function partition(low: number, high: number): number {
    const pivot = arr[high];
    let i = low - 1;
    for (let j = low; j < high; j++) {
      if (arr[j] <= pivot) {
        i++;
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    }
    [arr[i + 1], arr[high]] = [arr[high], arr[i + 1]];
    const p = i + 1;
    frames.push({
      visualType: 'bars',
      bars: [...arr],
      active: [p],
      codeLine: 3,
      commentary: `Partitioned [${low}..${high}] around pivot ${pivot} -> final pivot index ${p}.`,
      state: [{ label: 'Pivot', value: String(pivot) }, { label: 'Pivot Index', value: String(p) }],
    });
    return p;
  }

  function qs(low: number, high: number) {
    if (low >= high) return;
    const p = partition(low, high);
    qs(low, p - 1);
    qs(p + 1, high);
  }

  qs(0, arr.length - 1);
  return { id: 'quick-sort', title, pattern, pseudocode, timeComplexity: 'O(n log n) avg / O(n^2) worst', spaceComplexity: 'O(log n) avg stack', conceptNotes, frames, result: arr };
}

export function runBfs(nodes: string[], edges: [number, number][], start = 0): AlgorithmRunResult<string[]> {
  const title = 'Breadth-First Search (BFS)';
  const pattern = 'Breadth-First Search';
  if (!Array.isArray(nodes) || nodes.length === 0 || start < 0 || start >= nodes.length) {
    return makeErrorResult('bfs', title, pattern, 'Graph must have at least 1 node and a valid start index.', []);
  }
  const pseudocode = [
    'queue = [start], visited = {start}',
    'while queue is not empty:',
    '  u = queue.popFront()',
    '  for v in adj[u]:',
    '    if v not in visited: visited.add(v); queue.push(v)',
  ];
  const conceptNotes = [
    'Marking nodes visited on enqueue avoids duplicate queue pushes. This traversal explores the connected component reachable from start.',
  ];
  const adj: number[][] = Array.from({ length: nodes.length }, () => []);
  for (const [u, v] of edges) {
    if (u >= 0 && u < nodes.length && v >= 0 && v < nodes.length && u !== v) {
      if (!adj[u].includes(v)) adj[u].push(v);
      if (!adj[v].includes(u)) adj[v].push(u);
    }
  }
  const visited = new Set<number>([start]);
  const queue: number[] = [start];
  const order: string[] = [];
  const frames: EngineFrame[] = [
    {
      visualType: 'graph',
      nodes,
      edges,
      active: [start],
      codeLine: 1,
      commentary: `Initialize BFS at ${nodes[start]}. Queue = [${nodes[start]}].`,
      state: [{ label: 'Queue', value: nodes[start] }, { label: 'Visited', value: nodes[start] }],
    },
  ];

  while (queue.length > 0) {
    const u = queue.shift()!;
    order.push(nodes[u]);
    for (const v of adj[u]) {
      if (!visited.has(v)) {
        visited.add(v);
        queue.push(v);
      }
    }
    frames.push({
      visualType: 'graph',
      nodes,
      edges,
      active: [u],
      codeLine: 3,
      commentary: `Dequeue ${nodes[u]}. Order so far: ${order.join(' -> ')}.`,
      state: [
        { label: 'Queue', value: queue.map((i) => nodes[i]).join(', ') || 'empty' },
        { label: 'Order', value: order.join(' -> ') },
      ],
    });
  }

  return { id: 'bfs', title, pattern, pseudocode, timeComplexity: 'O(V + E)', spaceComplexity: 'O(V)', conceptNotes, frames, result: order };
}

export function runDfs(nodes: string[], edges: [number, number][], start = 0): AlgorithmRunResult<string[]> {
  const title = 'Depth-First Search (DFS)';
  const pattern = 'Depth-First Search';
  if (!Array.isArray(nodes) || nodes.length === 0 || start < 0 || start >= nodes.length) {
    return makeErrorResult('dfs', title, pattern, 'Graph must have at least 1 node and a valid start index.', []);
  }
  const pseudocode = [
    'dfs(u):',
    '  visited.add(u); order.push(u)',
    '  for v in adj[u]:',
    '    if v not in visited: dfs(v)',
  ];
  const conceptNotes = [
    'DFS explores along one branch as deep as possible before backtracking via the call stack.',
  ];
  const adj: number[][] = Array.from({ length: nodes.length }, () => []);
  for (const [u, v] of edges) {
    if (u >= 0 && u < nodes.length && v >= 0 && v < nodes.length && u !== v) {
      if (!adj[u].includes(v)) adj[u].push(v);
      if (!adj[v].includes(u)) adj[v].push(u);
    }
  }
  const visited = new Set<number>();
  const stack: string[] = [];
  const order: string[] = [];
  const frames: EngineFrame[] = [];

  function dfs(u: number) {
    visited.add(u);
    order.push(nodes[u]);
    stack.push(nodes[u]);
    frames.push({
      visualType: 'graph',
      nodes,
      edges,
      active: [u],
      codeLine: 2,
      commentary: `Visit ${nodes[u]} (call stack: [${stack.join(', ')}]).`,
      state: [{ label: 'Call Stack', value: stack.join(' -> ') }, { label: 'Order', value: order.join(' -> ') }],
    });
    for (const v of adj[u]) {
      if (!visited.has(v)) {
        dfs(v);
      }
    }
    stack.pop();
  }

  dfs(start);
  return { id: 'dfs', title, pattern, pseudocode, timeComplexity: 'O(V + E)', spaceComplexity: 'O(V)', conceptNotes, frames, result: order };
}

export function runLinkedListReversal(values: number[]): AlgorithmRunResult<number[]> {
  const title = 'Linked List Reversal';
  const pattern = 'Linked List';
  if (!Array.isArray(values) || values.length > 16) {
    return makeErrorResult('linked-list-reversal', title, pattern, 'Provide up to 16 node values.', []);
  }
  const pseudocode = [
    'prev = null, curr = head',
    'while curr != null:',
    '  next = curr.next',
    '  curr.next = prev',
    '  prev = curr; curr = next',
    'return prev',
  ];
  const conceptNotes = [
    'Save next = curr.next before reversing curr.next = prev, otherwise the rest of the list becomes unreachable.',
  ];
  const frames: EngineFrame[] = [];
  if (values.length === 0) {
    frames.push({
      visualType: 'nodes',
      nodes: ['null'],
      active: [],
      codeLine: 6,
      commentary: 'Empty list (head = null). Reversal returns null.',
      state: [{ label: 'Head', value: 'null' }],
    });
    return { id: 'linked-list-reversal', title, pattern, pseudocode, timeComplexity: 'O(n)', spaceComplexity: 'O(1)', conceptNotes, frames, result: [] };
  }

  const labels = values.map(String);
  for (let curr = 0; curr < values.length; curr++) {
    frames.push({
      visualType: 'nodes',
      nodes: labels,
      active: [curr],
      pointers: { ...(curr > 0 ? { prev: curr - 1 } : {}), curr, ...(curr + 1 < values.length ? { next: curr + 1 } : {}) },
      codeLine: 4,
      commentary: `Save next (${curr + 1 < values.length ? values[curr + 1] : 'null'}), point ${values[curr]}.next to ${curr > 0 ? values[curr - 1] : 'null'}, advance prev and curr.`,
      state: [{ label: 'prev', value: curr > 0 ? String(values[curr - 1]) : 'null' }, { label: 'curr', value: String(values[curr]) }],
    });
  }
  const reversed = [...values].reverse();
  frames.push({
    visualType: 'nodes',
    nodes: reversed.map(String),
    active: [0],
    pointers: { head: 0 },
    codeLine: 6,
    commentary: `Reversal complete. New head is ${reversed[0]}.`,
    state: [{ label: 'Reversed', value: reversed.join(' -> ') }],
  });

  return { id: 'linked-list-reversal', title, pattern, pseudocode, timeComplexity: 'O(n)', spaceComplexity: 'O(1)', conceptNotes, frames, result: reversed };
}

export function runFibonacciMemo(n: number): AlgorithmRunResult<number> {
  const title = 'Fibonacci with Memoization';
  const pattern = 'Dynamic Programming';
  if (!Number.isInteger(n) || n < 0 || n > 20) {
    return makeErrorResult('fibonacci-memo', title, pattern, 'n must be an integer between 0 and 20.', 0);
  }
  const pseudocode = [
    'fib(n, memo):',
    '  if n <= 1: return n',
    '  if n in memo: return memo[n]',
    '  memo[n] = fib(n - 1, memo) + fib(n - 2, memo)',
    '  return memo[n]',
  ];
  const conceptNotes = [
    'Naive recursion takes O(2^n) because subproblems overlap. Caching each fib(k) reduces time to O(n).',
  ];
  const memo: Record<number, number> = {};
  const frames: EngineFrame[] = [];

  function fib(k: number): number {
    if (k <= 1) {
      memo[k] = k;
      frames.push({
        visualType: 'array',
        values: Array.from({ length: n + 1 }, (_, i) => (i in memo ? memo[i] : '?')),
        active: [k],
        codeLine: 2,
        commentary: `Base case fib(${k}) = ${k}.`,
        state: [{ label: 'k', value: String(k) }, { label: 'Cache', value: 'Base' }],
      });
      return k;
    }
    if (k in memo) {
      frames.push({
        visualType: 'array',
        values: Array.from({ length: n + 1 }, (_, i) => (i in memo ? memo[i] : '?')),
        active: [k],
        codeLine: 3,
        commentary: `Cache hit for fib(${k}) = ${memo[k]}.`,
        state: [{ label: 'k', value: String(k) }, { label: 'Cache', value: 'HIT' }],
      });
      return memo[k];
    }
    const res = fib(k - 1) + fib(k - 2);
    memo[k] = res;
    frames.push({
      visualType: 'array',
      values: Array.from({ length: n + 1 }, (_, i) => (i in memo ? memo[i] : '?')),
      active: [k],
      codeLine: 4,
      commentary: `Cache miss resolved: fib(${k}) = fib(${k - 1}) + fib(${k - 2}) = ${res}.`,
      state: [{ label: 'k', value: String(k) }, { label: 'Value', value: String(res) }],
    });
    return res;
  }

  const ans = fib(n);
  return { id: 'fibonacci-memo', title, pattern, pseudocode, timeComplexity: 'O(n)', spaceComplexity: 'O(n)', conceptNotes, frames, result: ans };
}

export function runMaximalSquare(matrix: number[][]): AlgorithmRunResult<number> {
  const title = 'Maximal Square (DP)';
  const pattern = 'Dynamic Programming';
  if (!Array.isArray(matrix) || matrix.length > 8 || (matrix[0] && matrix[0].length > 8)) {
    return makeErrorResult('maximal-square', title, pattern, 'Provide a binary matrix up to 8x8.', 0);
  }
  const rows = matrix.length;
  const cols = rows > 0 ? matrix[0].length : 0;
  for (const row of matrix) {
    if (!Array.isArray(row) || row.length !== cols || row.some((v) => v !== 0 && v !== 1)) {
      return makeErrorResult('maximal-square', title, pattern, 'Matrix rows must be uniform length containing only 0 or 1.', 0);
    }
  }
  const pseudocode = [
    'if matrix[i][j] == 0: dp[i][j] = 0',
    'else if i == 0 or j == 0: dp[i][j] = 1',
    'else: dp[i][j] = 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])',
    'maxSide = max(maxSide, dp[i][j])',
    'return maxSide * maxSide',
  ];
  const conceptNotes = [
    'dp[i][j] stores the side length of the largest all-1s square whose bottom-right corner is (i, j). Final area is maxSide * maxSide.',
    'Out-of-bounds neighbors (i == 0 or j == 0) are treated as 0, so boundary 1s have dp[i][j] = 1.',
  ];
  const commonMistakes = [
    'Returning maxSide instead of maxSide * maxSide (side length vs area).',
    'Checking only top and left neighbors while forgetting the top-left diagonal dp[i-1][j-1].',
  ];
  const boundaryCases = [
    'Empty matrix -> area 0.',
    'All-zero matrix -> dp stays 0, area 0.',
    'Rectangular (m != n) or single-row/single-col matrix -> maxSide <= 1.',
  ];
  const frames: EngineFrame[] = [];
  if (rows === 0 || cols === 0) {
    frames.push({
      visualType: 'matrix',
      matrix: [[0]],
      sourceMatrix: [[]],
      active: [],
      codeLine: 5,
      commentary: 'Empty matrix. Maximal square area is 0.',
      state: [{ label: 'Max Side', value: '0' }, { label: 'Max Area', value: '0' }],
    });
    return {
      id: 'maximal-square',
      title,
      pattern,
      pseudocode,
      timeComplexity: 'O(m * n)',
      spaceComplexity: 'O(m * n)',
      conceptNotes,
      commonMistakes,
      boundaryCases,
      frames,
      result: 0,
    };
  }

  const dp: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));
  let maxSide = 0;

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const cellVal = matrix[i][j];
      const top = i > 0 ? dp[i - 1][j] : 0;
      const left = j > 0 ? dp[i][j - 1] : 0;
      const diagonal = i > 0 && j > 0 ? dp[i - 1][j - 1] : 0;
      const minNeighbor = Math.min(top, left, diagonal);

      if (cellVal === 0) {
        dp[i][j] = 0;
      } else if (i === 0 || j === 0) {
        dp[i][j] = 1;
      } else {
        dp[i][j] = 1 + minNeighbor;
      }
      maxSide = Math.max(maxSide, dp[i][j]);

      const practicePrompt: PracticePrompt | undefined =
        i > 0 && j > 0 && cellVal === 1 && frames.length % 4 === 1
          ? {
              question: `At (${i}, ${j}) with matrix=1, top=${top}, left=${left}, diag=${diagonal}, what is dp[${i}][${j}]?`,
              options: [
                String(1 + minNeighbor),
                String(1 + Math.max(top, left, diagonal)),
                '1',
                '0',
              ],
              correctIndex: 0,
              explanation: `dp[${i}][${j}] = 1 + min(${top}, ${left}, ${diagonal}) = 1 + ${minNeighbor} = ${1 + minNeighbor}.`,
            }
          : undefined;

      frames.push({
        visualType: 'matrix',
        matrix: dp.map((r) => [...r]),
        sourceMatrix: matrix.map((r) => [...r]),
        active: [i * cols + j],
        codeLine: cellVal === 0 ? 1 : i === 0 || j === 0 ? 2 : 3,
        commentary:
          cellVal === 0
            ? `Cell (${i}, ${j}): matrix[${i}][${j}] = 0, so dp[${i}][${j}] = 0. Max area remains ${maxSide * maxSide}.`
            : i === 0 || j === 0
            ? `Boundary cell (${i}, ${j}): matrix[${i}][${j}] = 1 -> dp[${i}][${j}] = 1 (out-of-bounds neighbors = 0). Max side = ${maxSide}, area = ${maxSide * maxSide}.`
            : `Cell (${i}, ${j}): matrix=1, min(top=${top}, left=${left}, diag=${diagonal})=${minNeighbor} -> dp[${i}][${j}] = ${dp[i][j]}. Max side = ${maxSide}, area = ${maxSide * maxSide}.`,
        state: [
          { label: 'Cell', value: `(${i}, ${j})` },
          { label: 'matrix[i][j]', value: String(cellVal) },
          { label: 'Top', value: String(top) },
          { label: 'Left', value: String(left) },
          { label: 'Diag', value: String(diagonal) },
          { label: 'Min', value: String(minNeighbor) },
          { label: 'dp[i][j]', value: String(dp[i][j]) },
          { label: 'Max Side', value: String(maxSide) },
          { label: 'Max Area', value: String(maxSide * maxSide) },
        ],
        practice: practicePrompt,
      });
    }
  }

  return {
    id: 'maximal-square',
    title,
    pattern,
    pseudocode,
    timeComplexity: 'O(m * n)',
    spaceComplexity: 'O(m * n)',
    conceptNotes,
    commonMistakes,
    boundaryCases,
    frames,
    result: maxSide * maxSide,
  };
}
