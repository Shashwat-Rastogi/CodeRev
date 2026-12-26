import type { PracticePrompt } from './practice';
import { aux, graph, list, range, withBarRange } from './trace';
import type { LessonFrame } from './types';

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

const LIMIT = 9999;

/** Whole numbers only: fractions make sums such as 0.1 + 0.2 miss their target. */
function numbersError(values: number[], max: number): string | null {
  if (!Array.isArray(values) || values.length > max) return `Enter at most ${max} numbers.`;
  if (values.some((v) => !Number.isInteger(v) || Math.abs(v) > LIMIT)) return `Enter whole numbers between -${LIMIT} and ${LIMIT}, separated by commas.`;
  return null;
}

const targetError = (target: number) => (Number.isInteger(target) && Math.abs(target) <= LIMIT * 2 ? null : 'Enter a whole number as the target.');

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
  const invalid = numbersError(array, 24) || targetError(target);
  if (invalid) return makeErrorResult('binary-search', title, pattern, invalid, -1);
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
      values: [],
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
    active: [...new Set([left, right])],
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
      dim: [...range(0, left), ...range(right + 1, array.length)],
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
  const invalid = numbersError(array, 24) || targetError(target);
  if (invalid) return makeErrorResult('two-pointers', title, pattern, invalid, null);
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
      values: [...array],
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
      dim: [...range(0, left), ...range(right + 1, array.length)],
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
  const invalid = numbersError(array, 24);
  if (invalid) return makeErrorResult('sliding-window', title, pattern, invalid, null);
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
      commentary: `Slide the window to [${left}..${right}]: add ${entering}, remove ${leaving}. Sum = ${windowSum}, best = ${best}.`,
      state: [{ label: 'Window Sum', value: String(windowSum) }, { label: 'Best', value: String(best) }],
    });
  }

  frames.push({
    visualType: 'array',
    values: [...array],
    active: [],
    codeLine: 5,
    commentary: `The window reached the end. The largest sum of ${k} neighbouring value${k === 1 ? '' : 's'} is ${best}.`,
    state: [{ label: 'Result', value: String(best) }],
  });

  return { id: 'sliding-window', title, pattern, pseudocode, timeComplexity: 'O(n)', spaceComplexity: 'O(1)', conceptNotes, frames, result: best };
}

export function runMergeSort(array: number[]): AlgorithmRunResult<number[]> {
  const title = 'Merge Sort';
  const pattern = 'Sorting';
  const invalid = numbersError(array, 20);
  if (invalid) return makeErrorResult('merge-sort', title, pattern, invalid, []);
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
      active: range(l, r + 1),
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
  frames.push({
    visualType: 'bars',
    bars: [...arr],
    active: [],
    done: range(0, arr.length),
    codeLine: arr.length > 1 ? 6 : 2,
    commentary: arr.length > 1 ? 'The last merge covered the whole array, so it is sorted.' : 'An array with fewer than two values is already sorted.',
    state: [{ label: 'Result', value: arr.join(', ') || 'empty' }],
  });
  return { id: 'merge-sort', title, pattern, pseudocode, timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)', conceptNotes, frames: withBarRange(frames), result: arr };
}

export function runQuickSort(array: number[]): AlgorithmRunResult<number[]> {
  const title = 'Quick Sort';
  const pattern = 'Sorting';
  const invalid = numbersError(array, 20);
  if (invalid) return makeErrorResult('quick-sort', title, pattern, invalid, []);
  const pseudocode = [
    'quickSort(arr, low, high):',
    '  if low >= high: return',
    '  pivot = arr[high]; i = low',
    '  for j from low to high - 1:',
    '    if arr[j] <= pivot: swap(arr[i], arr[j]); i += 1',
    '  swap(arr[i], arr[high])   # pivot is now at its final index i',
    '  quickSort(arr, low, i - 1); quickSort(arr, i + 1, high)',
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

  const fixed: number[] = [];
  const view = (low: number, high: number) => ({
    visualType: 'bars' as const,
    bars: [...arr],
    done: [...fixed],
    dim: range(0, arr.length).filter((x) => (x < low || x > high) && !fixed.includes(x)),
  });

  function partition(low: number, high: number): number {
    const pivot = arr[high];
    let i = low;
    frames.push({
      ...view(low, high),
      active: [high],
      pointers: { pivot: high },
      codeLine: 3,
      commentary: `Sort the range [${low}..${high}]. The pivot is its last value, ${pivot}.`,
      state: [{ label: 'Range', value: `[${low}..${high}]` }, { label: 'Pivot', value: String(pivot) }],
    });
    for (let j = low; j < high; j++) {
      if (arr[j] > pivot) continue;
      const moved = arr[j];
      [arr[i], arr[j]] = [arr[j], arr[i]];
      if (i !== j) {
        frames.push({
          ...view(low, high),
          active: [i, j],
          pointers: { i, j, pivot: high },
          codeLine: 5,
          commentary: `${moved} is not larger than the pivot ${pivot}, so swap it from index ${j} to index ${i}.`,
          state: [{ label: 'Pivot', value: String(pivot) }, { label: 'i', value: String(i + 1) }],
        });
      }
      i++;
    }
    [arr[i], arr[high]] = [arr[high], arr[i]];
    fixed.push(i);
    frames.push({
      ...view(low, high),
      active: [i],
      codeLine: 6,
      commentary: `Put the pivot ${pivot} at index ${i}. Everything left of it in this range is not larger and everything right of it is larger, so it never moves again.`,
      state: [{ label: 'Pivot', value: String(pivot) }, { label: 'Pivot Index', value: String(i) }],
    });
    return i;
  }

  function qs(low: number, high: number) {
    if (low >= high) {
      if (low === high) fixed.push(low);
      return;
    }
    const p = partition(low, high);
    qs(low, p - 1);
    qs(p + 1, high);
  }

  qs(0, arr.length - 1);
  frames.push({
    visualType: 'bars',
    bars: [...arr],
    active: [],
    done: range(0, arr.length),
    codeLine: 2,
    commentary: arr.length > 1 ? 'Every remaining range has fewer than two values, so the array is sorted.' : 'An array with fewer than two values is already sorted.',
    state: [{ label: 'Result', value: arr.join(', ') || 'empty' }],
  });
  return { id: 'quick-sort', title, pattern, pseudocode, timeComplexity: 'O(n log n) avg / O(n^2) worst', spaceComplexity: 'O(log n) avg stack', conceptNotes, frames: withBarRange(frames), result: arr };
}

/** Undirected neighbours in the order the edges were given, or why the graph is invalid. */
function adjacency(nodes: string[], edges: [number, number][], start: number): { adj: number[][]; error: string | null } {
  const inside = (i: number) => Number.isInteger(i) && i >= 0 && i < nodes.length;
  const adj: number[][] = nodes.map(() => []);
  if (!nodes.length || !inside(start)) return { adj, error: nodes.length ? `The start node must be a whole number from 0 to ${nodes.length - 1}.` : 'Graph must have at least 1 node.' };
  for (const [u, v] of edges) {
    if (!inside(u) || !inside(v)) return { adj, error: `Edge ${u}-${v} uses a node that does not exist. Nodes are 0 to ${nodes.length - 1}.` };
    if (u === v) continue;
    if (!adj[u].includes(v)) adj[u].push(v);
    if (!adj[v].includes(u)) adj[v].push(u);
  }
  return { adj, error: null };
}

export function runBfs(nodes: string[], edges: [number, number][], start = 0): AlgorithmRunResult<string[]> {
  const title = 'Breadth-First Search (BFS)';
  const pattern = 'Breadth-First Search';
  const { adj, error } = adjacency(nodes, edges, start);
  if (error) return makeErrorResult('bfs', title, pattern, error, []);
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
  const visited = new Set<number>([start]);
  const queue: number[] = [start];
  const order: number[] = [];
  const names = (ids: number[]) => ids.map((i) => nodes[i]);
  const edgeBetween = (u: number, v: number) => edges.findIndex(([a, b]) => (a === u && b === v) || (a === v && b === u));
  const view = (active: number[], activeEdges: number[] = []) => graph(nodes, edges, {
    active, activeEdges, done: order.filter((i) => !active.includes(i)), aux: [aux('queue', names(queue)), aux('order', names(order))],
  });
  const frames: EngineFrame[] = [{
    ...view([start]),
    codeLine: 1,
    commentary: `Start at ${nodes[start]}. Mark it visited and put it in the queue.`,
    state: [{ label: 'Queue', value: nodes[start] }, { label: 'Visited', value: nodes[start] }],
  }];

  while (queue.length > 0) {
    const u = queue.shift()!;
    order.push(u);
    const state = () => [
      { label: 'Queue', value: names(queue).join(', ') || 'empty' },
      { label: 'Visited', value: names([...visited]).join(', ') },
    ];
    frames.push({ ...view([u]), codeLine: 3, commentary: `Take ${nodes[u]} from the front of the queue.`, state: state() });
    const added = adj[u].filter((v) => !visited.has(v));
    for (const v of added) {
      visited.add(v);
      queue.push(v);
    }
    if (added.length) {
      frames.push({
        ...view([u, ...added], added.map((v) => edgeBetween(u, v))),
        codeLine: 5,
        commentary: `${nodes[u]} has ${added.length === 1 ? 'an unvisited neighbour' : 'unvisited neighbours'}: ${names(added).join(', ')}. Mark ${added.length === 1 ? 'it' : 'them'} visited and add ${added.length === 1 ? 'it' : 'them'} to the back of the queue.`,
        state: state(),
      });
    }
  }
  frames.push({
    ...view([]),
    codeLine: 2,
    commentary: `The queue is empty. Visit order: ${names(order).join(' → ')}.${order.length < nodes.length ? ` ${names(range(0, nodes.length).filter((i) => !visited.has(i))).join(', ')} cannot be reached from ${nodes[start]}.` : ''}`,
    state: [{ label: 'Order', value: names(order).join(' → ') }],
  });

  return { id: 'bfs', title, pattern, pseudocode, timeComplexity: 'O(V + E)', spaceComplexity: 'O(V)', conceptNotes, frames, result: names(order) };
}

export function runDfs(nodes: string[], edges: [number, number][], start = 0): AlgorithmRunResult<string[]> {
  const title = 'Depth-First Search (DFS)';
  const pattern = 'Depth-First Search';
  const { adj, error } = adjacency(nodes, edges, start);
  if (error) return makeErrorResult('dfs', title, pattern, error, []);
  const pseudocode = [
    'dfs(u):',
    '  visited.add(u); order.push(u)',
    '  for v in adj[u]:',
    '    if v not in visited: dfs(v)',
  ];
  const conceptNotes = [
    'DFS explores along one branch as deep as possible before backtracking via the call stack.',
  ];
  const visited = new Set<number>();
  const stack: number[] = [];
  const order: number[] = [];
  const frames: EngineFrame[] = [];
  const names = (ids: number[]) => ids.map((i) => nodes[i]);
  const edgeBetween = (u: number, v: number) => edges.findIndex(([a, b]) => (a === u && b === v) || (a === v && b === u));
  const push = (codeLine: number, commentary: string, active: number[], onPath = stack) => frames.push({
    ...graph(nodes, edges, {
      active,
      activeEdges: onPath.slice(1).map((v, i) => edgeBetween(onPath[i], v)),
      done: order.filter((i) => !active.includes(i)),
      aux: [aux('call stack', names(stack)), aux('order', names(order))],
    }),
    codeLine,
    commentary,
    state: [{ label: 'Call Stack', value: names(stack).join(' → ') || 'empty' }, { label: 'Order', value: names(order).join(' → ') }],
  });

  function dfs(u: number) {
    visited.add(u);
    order.push(u);
    stack.push(u);
    push(2, `Visit ${nodes[u]} and mark it visited.`, [u]);
    for (const v of adj[u]) if (!visited.has(v)) dfs(v);
    stack.pop();
    if (stack.length) push(3, `${nodes[u]} has no unvisited neighbour left. Return to ${nodes[stack[stack.length - 1]]}.`, [stack[stack.length - 1]]);
  }

  dfs(start);
  push(3, `The call stack is empty. Visit order: ${names(order).join(' → ')}.${order.length < nodes.length ? ` ${names(range(0, nodes.length).filter((i) => !visited.has(i))).join(', ')} cannot be reached from ${nodes[start]}.` : ''}`, []);
  return { id: 'dfs', title, pattern, pseudocode, timeComplexity: 'O(V + E)', spaceComplexity: 'O(V)', conceptNotes, frames, result: names(order) };
}

export function runLinkedListReversal(values: number[]): AlgorithmRunResult<number[]> {
  const title = 'Linked List Reversal';
  const pattern = 'Linked List';
  const invalid = numbersError(values, 16);
  if (invalid) return makeErrorResult('linked-list-reversal', title, pattern, invalid, []);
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
      nodes: [],
      active: [],
      codeLine: 6,
      commentary: 'Empty list (head = null). Reversal returns null.',
      state: [{ label: 'Head', value: 'null' }],
    });
    return { id: 'linked-list-reversal', title, pattern, pseudocode, timeComplexity: 'O(n)', spaceComplexity: 'O(1)', conceptNotes, frames, result: [] };
  }

  const labels = values.map(String);
  const links: (number | null)[] = values.map((_, i) => (i + 1 < values.length ? i + 1 : null));
  const name = (i: number | null) => (i === null ? 'null' : labels[i]);
  let prev: number | null = null;
  let curr: number | null = 0;
  const push = (codeLine: number, commentary: string, next?: number | null) => frames.push({
    ...list(labels, [...links], {
      active: curr === null ? [] : [curr],
      done: prev === null ? [] : range(0, prev + 1),
      pointers: { ...(prev === null ? {} : { prev }), ...(curr === null ? {} : { curr }), ...(next === undefined || next === null ? {} : { next }) },
    }),
    codeLine,
    commentary,
    state: [{ label: 'prev', value: name(prev) }, { label: 'curr', value: name(curr) }, ...(next === undefined ? [] : [{ label: 'next', value: name(next) }])],
  });
  push(1, `prev starts as null and curr starts at the head, ${name(0)}.`);
  while (curr !== null) {
    const next: number | null = links[curr];
    push(3, `Save next = ${name(next)} before the link changes.`, next);
    links[curr] = prev;
    push(4, `Point ${name(curr)}.next to ${name(prev)}.`, next);
    prev = curr;
    curr = next;
    push(5, `Move forward: prev = ${name(prev)}, curr = ${name(curr)}.`);
  }
  const reversed = [...values].reverse();
  frames.push({
    ...list(labels, [...links], { done: range(0, values.length), pointers: { head: values.length - 1 } }),
    codeLine: 6,
    commentary: `Reversal complete. The new head is ${reversed[0]}: ${reversed.join(' → ')}.`,
    state: [{ label: 'Reversed', value: reversed.join(' → ') }],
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
  frames.push({
    visualType: 'array',
    values: range(0, n + 1).map((i) => memo[i] ?? '?'),
    active: [n],
    codeLine: n <= 1 ? 2 : 5,
    commentary: `The first call returns: fib(${n}) = ${ans}.`,
    state: [{ label: 'Result', value: String(ans) }],
  });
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
    'Single-row or single-column matrix -> maxSide is at most 1.',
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

      // Distinct values in order, so the position never gives the answer away.
      const choices = [...new Set([0, 1, 1 + minNeighbor, 1 + Math.max(top, left, diagonal), top + left + diagonal])].sort((a, b) => a - b);
      const practicePrompt: PracticePrompt | undefined =
        i > 0 && j > 0 && cellVal === 1
          ? {
              question: `At (${i}, ${j}) with matrix=1, top=${top}, left=${left}, diag=${diagonal}, what is dp[${i}][${j}]?`,
              options: choices.map(String),
              correctIndex: choices.indexOf(1 + minNeighbor),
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

  frames.push({
    ...frames[frames.length - 1],
    active: [],
    codeLine: 5,
    commentary: `Every cell is filled. The largest side is ${maxSide}, so the area is ${maxSide} × ${maxSide} = ${maxSide * maxSide}.`,
    practice: undefined,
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
    result: maxSide * maxSide,
  };
}
