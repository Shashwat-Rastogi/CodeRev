/**
 * Runs every visualiser on its sample and on many random inputs, and compares
 * the answer with a separate, deliberately simple solver written here.
 * Every frame of every run is also checked for anything that cannot be drawn.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as engine from '../lib/visualizers/engine';
import { getLesson, lessons } from '../lib/visualizers/lessons';
import type { LessonFrame } from '../lib/visualizers/types';
import { nextStepQuestion } from '../lib/visualizers/practice';
import { frameProblems } from '../lib/visualizers/validate';

const ROUNDS = 150;

let seed = 20261227;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
const ints = (n: number, lo: number, hi: number) => Array.from({ length: n }, () => int(lo, hi));
const word = (n: number, letters: string) => Array.from({ length: n }, () => letters[int(0, letters.length - 1)]).join('');
const pick = <T,>(items: T[]) => items[int(0, items.length - 1)];
const shuffle = <T,>(items: T[]) => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const distinct = (n: number, lo: number, hi: number) => shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, n);
const asc = (a: number, b: number) => a - b;
const matrix = (r: number, c: number, lo: number, hi: number) => Array.from({ length: r }, () => ints(c, lo, hi));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const subsetsOf = <T,>(xs: T[]) => Array.from({ length: 2 ** xs.length }, (_, m) => xs.filter((_, i) => (m >> i) & 1));
const key = (x: unknown) => JSON.stringify(x);
const sortedKeys = (xs: unknown[]) => xs.map(key).sort();
const permute = <T,>(xs: T[]): T[][] => (xs.length ? xs.flatMap((x, i) => permute([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])) : [[]]);
const slices = <T,>(xs: T[]) => xs.flatMap((_, i) => xs.slice(i).map((_, j) => xs.slice(i, i + j + 1)));
const intervals = (n: number): [number, number][] => Array.from({ length: n }, () => { const s = int(0, 14); return [s, s + int(1, 5)]; });
const disjoint = (): [number, number][] => { let at = 0; return Array.from({ length: int(0, 5) }, () => { const s = at + int(1, 3); at = s + int(0, 3); return [s, at] as [number, number]; }); };
/** Covered unit cells and points at half-unit resolution: enough to compare closed integer intervals. */
const union = (xs: [number, number][]) => {
  const hit = new Set<number>();
  for (const [a, b] of xs) for (let p = a * 2; p <= b * 2; p += 1) hit.add(p);
  const points = [...hit].sort(asc);
  const out: [number, number][] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last[1] * 2 === p - 1) last[1] = p / 2;
    else out.push([p / 2, p / 2]);
  }
  return out;
};

type Level = (number | null)[];
type TNode = { v: number; l: TNode | null; r: TNode | null };
const randomTree = (maxNodes: number, lo: number, hi: number): Level => {
  const out: Level = [int(lo, hi)];
  let open = 1;
  let nodes = 1;
  while (open > 0 && nodes < maxNodes) {
    let nextOpen = 0;
    for (let i = 0; i < open * 2; i += 1) {
      const has = nodes < maxNodes && rand() < 0.6;
      out.push(has ? int(lo, hi) : null);
      if (has) { nodes += 1; nextOpen += 1; }
    }
    open = nextOpen;
  }
  while (out[out.length - 1] === null) out.pop();
  return out;
};
const parse = (level: Level): TNode | null => {
  const nodes = level.map((v) => (v === null ? null : { v, l: null, r: null } as TNode));
  const kids = nodes.slice(1);
  for (const node of nodes) {
    if (!node) continue;
    node.l = kids.shift() ?? null;
    node.r = kids.shift() ?? null;
  }
  return nodes[0] ?? null;
};
const allNodes = (root: TNode | null): TNode[] => (root ? [root, ...allNodes(root.l), ...allNodes(root.r)] : []);
const rootLeaf = (root: TNode | null): number[][] => (!root ? [] : !root.l && !root.r ? [[root.v]] : [...rootLeaf(root.l), ...rootLeaf(root.r)].map((p) => [root.v, ...p]));

type Point = [number, number];
const near = ([r, c]: Point): Point[] => [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]];
/** Connected region by repeated relaxation over the whole grid. */
const region = <T,>(g: T[][], start: Point, same: (x: T) => boolean) => {
  const seen = new Set([start.join()]);
  for (let grew = true; grew;) {
    grew = false;
    g.forEach((row, r) => row.forEach((x, c) => {
      if (!seen.has(`${r},${c}`) && same(x) && near([r, c]).some((p) => seen.has(p.join()))) { seen.add(`${r},${c}`); grew = true; }
    }));
  }
  return seen;
};
const reach = (n: number, edges: [number, number][]) => {
  const d = Array.from({ length: n }, () => Array(n).fill(false) as boolean[]);
  for (const [a, b] of edges) d[a][b] = true;
  for (let k = 0; k < n; k += 1) for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) d[i][j] ||= d[i][k] && d[k][j];
  return d;
};
const graphEdges = (n: number, count: number): [number, number][] => {
  const all = Array.from({ length: n * n }, (_, i): [number, number] => [Math.floor(i / n), i % n]).filter(([a, b]) => a !== b);
  return shuffle(all).slice(0, count);
};

type Any = any;
interface Check {
  make: () => Any;
  /** Expected answer, when it is unique. */
  solve?: (input: Any) => unknown;
  /** Used instead when several answers are valid. */
  accept?: (input: Any, result: Any) => boolean;
  /** Compare as sets, because order does not matter. */
  unordered?: boolean;
  /** What the last frame shows must agree with the answer. */
  last?: (frame: LessonFrame, result: Any) => boolean;
}

const lastArray = (f: LessonFrame, r: unknown) => key(f.values) === key(r);
const lastMatrix = (f: LessonFrame, r: Any) => key(f.matrix) === key(r);
const lastList = (values: (r: Any) => unknown[], head = 0) => (f: LessonFrame, r: Any) => {
  const out: string[] = [];
  let node: number | null = f.pointers?.head ?? head;
  if (!f.nodes!.length) return values(r).length === 0;
  for (let guard = 0; node !== null && guard < 50; guard += 1) { out.push(f.nodes![node]); node = f.next![node]; }
  if (out[0] === 'dummy') out.shift();
  return key(out) === key(values(r).map(String));
};
const auxIs = (label: string) => (f: LessonFrame, r: Any) => key(f.aux?.find((a) => a.label.startsWith(label))?.items.map(String)) === key(r.map(String));

const checks: Record<string, Check> = {
  'two-sum': {
    make: () => ({ nums: ints(int(2, 8), -9, 9), target: int(-12, 12) }),
    accept: ({ nums, target }, r) => (r.length ? r[0] < r[1] && nums[r[0]] + nums[r[1]] === target : !nums.some((a: number, i: number) => nums.some((b: number, j: number) => i !== j && a + b === target))),
  },
  'contains-duplicate': { make: () => ints(int(1, 8), 0, 15), solve: (x: number[]) => new Set(x).size !== x.length },
  'valid-anagram': { make: () => { const s = word(int(1, 6), 'abc'); return { s, t: rand() < 0.5 ? shuffle([...s]).join('') : word(int(1, 6), 'abc') }; }, solve: ({ s, t }) => [...s].sort().join() === [...t].sort().join() },
  'group-anagrams': {
    make: () => Array.from({ length: int(1, 7) }, () => word(int(1, 3), 'abc')),
    accept: (words: string[], groups: string[][]) => key(groups.flat().sort()) === key([...words].sort()) && groups.every((g, i) => groups.every((h, j) => g.every((a) => h.every((b) => ([...a].sort().join() === [...b].sort().join()) === (i === j))))),
  },
  'move-zeroes': { make: () => ints(int(1, 9), 0, 3), solve: (x: number[]) => [...x.filter(Boolean), ...x.filter((v) => !v)], last: lastArray },
  'valid-palindrome': { make: () => { const s = word(int(0, 6), 'ab, '); return rand() < 0.5 ? `${s}${rand() < 0.5 ? '!' : ''}${[...s].reverse().join('').toUpperCase()}` : word(int(1, 8), 'aAb ,'); }, solve: (s: string) => { const x = s.toLowerCase().replace(/[^a-z0-9]/g, ''); return x === [...x].reverse().join(''); } },
  'valid-triangle-number': { make: () => ints(int(3, 8), 0, 9), solve: (x: number[]) => subsetsOf(x).filter((s) => s.length === 3).map((s) => [...s].sort(asc)).filter(([a, b, c]) => a + b > c).length },
  'sort-colors': { make: () => ints(int(1, 9), 0, 2), solve: (x: number[]) => [...x].sort(asc), last: lastArray },
  'permutation-in-string': { make: () => ({ s1: word(int(1, 4), 'abc'), s2: word(int(1, 9), 'abc') }), solve: ({ s1, s2 }) => permute([...s1] as string[]).some((p) => s2.includes(p.join(''))) },
  'sliding-window-maximum': { make: () => { const nums = ints(int(1, 9), -9, 9); return { nums, k: int(1, nums.length) }; }, solve: ({ nums, k }) => nums.slice(k - 1).map((_: number, i: number) => Math.max(...nums.slice(i, i + k))), last: auxIs('answer') },
  'subarray-sum-equals-k': { make: () => ({ nums: ints(int(1, 8), -4, 4), k: int(-5, 5) }), solve: ({ nums, k }) => slices<number>(nums).filter((s) => sum(s) === k).length },
  'binary-search': { make: () => ({ nums: distinct(int(1, 10), -15, 15).sort(asc), target: int(-15, 15) }), solve: ({ nums, target }) => nums.indexOf(target) },
  'split-array-largest-sum': {
    make: () => { const nums = ints(int(1, 7), 0, 12); return { nums, k: int(1, nums.length) }; },
    solve: ({ nums, k }) => Math.min(...subsetsOf(Array.from({ length: nums.length - 1 }, (_, i) => i + 1)).filter((cuts) => cuts.length === k - 1).map((cuts) => { const at = [0, ...cuts, nums.length]; return Math.max(...at.slice(1).map((b, i) => sum(nums.slice(at[i], b)))); })),
  },
  'find-k-closest-elements': { make: () => { const nums = ints(int(1, 9), 0, 20).sort(asc); return { nums, k: int(1, nums.length), x: int(-3, 23) }; }, solve: ({ nums, k, x }) => [...nums].sort((a, b) => Math.abs(a - x) - Math.abs(b - x) || a - b).slice(0, k).sort(asc) },
  'container-with-most-water': { make: () => ints(int(2, 9), 0, 9), solve: (h: number[]) => Math.max(...h.flatMap((a, i) => h.map((b, j) => Math.min(a, b) * Math.abs(i - j)))), last: (f, r) => f.region!.height * (f.region!.to - f.region!.from) === r },
  'trapping-rain-water': { make: () => ints(int(1, 12), 0, 6), solve: (h: number[]) => sum(h.map((x, i) => Math.min(Math.max(...h.slice(0, i + 1)), Math.max(...h.slice(i))) - x)), last: (f, r) => sum(f.fill!) === r },
  'jump-game': { make: () => ints(int(1, 8), 0, 3), solve: (x: number[]) => { const ok = x.map((_, i) => i === 0); x.forEach((j, i) => { if (ok[i]) for (let d = 1; d <= j; d += 1) if (i + d < x.length) ok[i + d] = true; }); return ok[x.length - 1]; } },
  'jump-game-ii': { make: () => ints(int(1, 8), 1, 4), solve: (x: number[]) => { const d = x.map((_, i) => (i ? Infinity : 0)); x.forEach((j, i) => { for (let s = 1; s <= j; s += 1) if (i + s < x.length) d[i + s] = Math.min(d[i + s], d[i] + 1); }); return d[x.length - 1]; } },
  'gas-station': {
    make: () => { const n = int(1, 7); return { gas: ints(n, 0, 6), cost: ints(n, 0, 6) }; },
    accept: ({ gas, cost }, r) => { const n = gas.length; const ok = (s: number) => { let tank = 0; for (let i = 0; i < n; i += 1) { tank += gas[(s + i) % n] - cost[(s + i) % n]; if (tank < 0) return false; } return true; }; return r < 0 ? !gas.some((_: number, s: number) => ok(s)) : ok(r); },
  },
  'task-scheduler': { make: () => ({ tasks: [...word(int(1, 9), 'ABC')], n: int(0, 3) }), solve: ({ tasks, n }) => { const c = ['A', 'B', 'C'].map((x) => tasks.filter((y: string) => y === x).length); const m = Math.max(...c); return Math.max(tasks.length, (m - 1) * (n + 1) + c.filter((x) => x === m).length); }, last: (f, r) => f.aux![0].items.length === r },
  'merge-intervals': { make: () => intervals(int(1, 6)), solve: union, last: (f, r) => key(f.intervals!.map((x) => [x.start, x.end])) === key(r) },
  'insert-interval': { make: () => { const s = int(0, 15); return { intervals: disjoint(), added: [s, s + int(0, 6)] }; }, solve: ({ intervals: xs, added }) => union([...xs, added]), last: (f, r) => key(f.intervals!.map((x) => [x.start, x.end])) === key(r) },
  'non-overlapping-intervals': { make: () => intervals(int(1, 6)), solve: (xs: [number, number][]) => xs.length - Math.max(...subsetsOf(xs).filter((s) => s.every((a, i) => s.every((b, j) => i === j || a[1] <= b[0] || b[1] <= a[0]))).map((s) => s.length)) },
  'single-number': { make: () => { const xs = distinct(int(1, 4), 0, 30); return shuffle([...xs, ...xs.slice(1)]); }, solve: (x: number[]) => x.find((v) => x.filter((w) => w === v).length === 1) },
  'missing-number': { make: () => { const n = int(1, 9); return distinct(n, 0, n); }, solve: (x: number[]) => Array.from({ length: x.length + 1 }, (_, i) => i).find((i) => !x.includes(i)) },
  'sum-of-two-integers': { make: () => ({ a: int(-40, 60), b: int(-40, 60) }), solve: ({ a, b }) => a + b },
  'number-of-1-bits': { make: () => (rand() < 0.2 ? 4294967295 - int(0, 9) : int(0, 5000)), solve: (n: number) => [...n.toString(2)].filter((c) => c === '1').length },
  'reverse-bits': { make: () => Math.floor(rand() * 4294967296), solve: (n: number) => parseInt([...n.toString(2).padStart(32, '0')].reverse().join(''), 2) },
  'counting-bits': { make: () => int(0, 17), solve: (n: number) => Array.from({ length: n + 1 }, (_, i) => [...i.toString(2)].filter((c) => c === '1').length), last: lastArray },
  'climbing-stairs': { make: () => int(1, 10), solve: (n: number) => { const go = (k: number): number => (k < 0 ? 0 : k === 0 ? 1 : go(k - 1) + go(k - 2)); return go(n); } },
  'house-robber': { make: () => ints(int(1, 8), 0, 12), solve: (x: number[]) => Math.max(...subsetsOf(x.map((_, i) => i)).filter((s) => s.every((v, i) => !i || v - s[i - 1] > 1)).map((s) => sum(s.map((i) => x[i])))) },
  'coin-change': { make: () => ({ coins: distinct(int(1, 3), 1, 7), amount: int(0, 12) }), solve: ({ coins, amount }) => { let layer = new Set([0]); for (let n = 0; n <= amount; n += 1) { if (layer.has(amount)) return n; layer = new Set([...layer].flatMap((a) => coins.map((c: number) => a + c)).filter((a) => a <= amount)); } return -1; } },
  'decode-ways': { make: () => word(int(1, 7), '01226'), solve: (s: string) => { const go = (x: string): number => (x === '' ? 1 : [1, 2].reduce((n, k) => n + (x.length >= k && String(Number(x.slice(0, k))) === x.slice(0, k) && Number(x.slice(0, k)) >= 1 && Number(x.slice(0, k)) <= 26 ? go(x.slice(k)) : 0), 0)); return go(s); } },
  'word-break': { make: () => ({ s: word(int(1, 8), 'ab'), words: [...new Set(Array.from({ length: 3 }, () => word(int(1, 3), 'ab')))] }), solve: ({ s, words }) => new RegExp(`^(${words.join('|')})+$`).test(s) },
  'longest-increasing-subsequence': { make: () => ints(int(1, 9), 0, 12), solve: (x: number[]) => Math.max(...subsetsOf(x).filter((s) => s.every((v, i) => !i || v > s[i - 1])).map((s) => s.length)) },
  'maximal-square': { make: () => Array.from({ length: int(1, 5) }).reduce<number[][]>((m, _, i) => (i ? [...m, m[0].map(() => (rand() < 0.7 ? 1 : 0))] : m), [ints(int(1, 5), 0, 1)]), solve: (m: number[][]) => { let best = 0; m.forEach((row, r) => row.forEach((_, c) => { for (let k = 1; r + k <= m.length && c + k <= row.length; k += 1) if (m.slice(r, r + k).every((x) => x.slice(c, c + k).every(Boolean))) best = Math.max(best, k * k); })); return best; }, last: (f, r) => (f.active || []).length === r },
  'unique-paths': { make: () => ({ m: int(1, 5), n: int(1, 6) }), solve: ({ m, n }) => { const go = (r: number, c: number): number => (r >= m || c >= n ? 0 : r === m - 1 && c === n - 1 ? 1 : go(r + 1, c) + go(r, c + 1)); return go(0, 0); } },
  'edit-distance': { make: () => ({ a: word(int(0, 5), 'abc'), b: word(int(0, 5), 'abc') }), solve: ({ a, b }) => { const go = (x: string, y: string): number => (!x ? y.length : !y ? x.length : x[0] === y[0] ? go(x.slice(1), y.slice(1)) : 1 + Math.min(go(x.slice(1), y), go(x, y.slice(1)), go(x.slice(1), y.slice(1)))); return go(a, b); } },
  'reverse-linked-list': { make: () => ints(int(0, 7), 0, 9), solve: (x: number[]) => [...x].reverse(), last: lastList((r) => r) },
  'swap-nodes-in-pairs': { make: () => ints(int(0, 7), 0, 9), solve: (x: number[]) => x.map((v, i) => (i % 2 ? x[i - 1] : i + 1 < x.length ? x[i + 1] : v)), last: lastList((r) => r) },
  'reorder-list': { make: () => ints(int(0, 8), 0, 9), solve: (x: number[]) => { const q = [...x]; return x.map((_, i) => (i % 2 ? q.pop() : q.shift())); }, last: lastList((r) => r) },
  'palindrome-linked-list': { make: () => { const x = ints(int(0, 4), 0, 2); return rand() < 0.6 ? [...x, ...(rand() < 0.5 ? [1] : []), ...[...x].reverse()] : ints(int(1, 7), 0, 2); }, solve: (x: number[]) => key(x) === key([...x].reverse()) },
  'linked-list-cycle': { make: () => { const values = ints(int(1, 8), 0, 9); return { values, pos: rand() < 0.3 ? -1 : int(0, values.length - 1) }; }, solve: ({ pos }) => pos >= 0 },
  'merge-two-sorted-lists': { make: () => ({ a: ints(int(0, 5), 0, 9).sort(asc), b: ints(int(0, 5), 0, 9).sort(asc) }), solve: ({ a, b }) => [...a, ...b].sort(asc), last: lastList((r) => r) },
  'add-two-numbers': { make: () => { const n = () => [...String(rand() < 0.3 ? pick([0, 9, 99, 999]) : int(0, 9999))].reverse().map(Number); return { a: n(), b: n() }; }, solve: ({ a, b }) => [...String(Number([...a].reverse().join('')) + Number([...b].reverse().join('')))].reverse().map(Number) },
  'merge-k-sorted-lists': { make: () => Array.from({ length: int(1, 4) }, () => ints(int(0, 4), 0, 9).sort(asc)), solve: (x: number[][]) => x.flat().sort(asc), last: auxIs('result') },
  'lru-cache': {
    make: () => ({ capacity: int(1, 3), ops: Array.from({ length: int(1, 12) }, () => (rand() < 0.5 ? ['get', int(1, 4)] : ['put', int(1, 4), int(1, 9)])) }),
    // Replays history from scratch for every get, with no cache structure at all.
    solve: ({ capacity, ops }) => ops.flatMap((op: Any[], at: number) => {
      if (op[0] !== 'get') return [];
      const lastPut = ops.slice(0, at).map((o: Any[], i: number) => (o[0] === 'put' && o[1] === op[1] ? i : -1)).reduce((a: number, b: number) => Math.max(a, b), -1);
      if (lastPut < 0) return [-1];
      const live = new Map<number, number>();
      ops.slice(0, at).forEach((o: Any[], i: number) => {
        if (o[0] === 'get' && !live.has(o[1])) return;
        live.set(o[1], i);
        if (live.size > capacity) live.delete([...live].sort((a, b) => a[1] - b[1])[0][0]);
      });
      return [live.has(op[1]) ? ops[lastPut][2] : -1];
    }),
  },
  'valid-parentheses': { make: () => (rand() < 0.5 ? pick(['()[]{}', '([{}])', '{[]}()', '(())[[]]', '((', '([)]']) : word(int(1, 8), '()[]{}')), solve: (s: string) => { let x = s; for (let p = ''; p !== x;) { p = x; x = x.replace(/\(\)|\[\]|\{\}/g, ''); } return x === ''; } },
  'longest-valid-parentheses': { make: () => word(int(0, 10), '()'), solve: (s: string) => Math.max(0, ...slices([...s]).map((x) => x.join('')).filter((x) => { let y = x; for (let p = ''; p !== y;) { p = y; y = y.replace('()', ''); } return y === ''; }).map((x) => x.length)), last: (f, r) => (f.active || []).length === r },
  'daily-temperatures': { make: () => ints(int(1, 9), 60, 70), solve: (x: number[]) => x.map((v, i) => { const j = x.findIndex((w, k) => k > i && w > v); return j < 0 ? 0 : j - i; }), last: auxIs('answer') },
  'min-stack': {
    make: () => { let depth = 0; return Array.from({ length: int(1, 10) }, () => { const op = depth ? pick(['push', 'pop', 'top', 'getMin']) : 'push'; if (op === 'push') { depth += 1; return ['push', int(-9, 9)]; } if (op === 'pop') depth -= 1; return [op]; }); },
    solve: (ops: Any[][]) => { const s: number[] = []; const out: number[] = []; for (const [op, x] of ops) { if (op === 'push') s.push(x); else if (op === 'pop') s.pop(); else out.push(op === 'top' ? s[s.length - 1] : Math.min(...s)); } return out; },
    last: auxIs('answers'),
  },
  'decode-string': { make: () => { const go = (d: number): string => Array.from({ length: int(1, 2) }, () => (d && rand() < 0.6 ? `${rand() < 0.15 ? 10 : int(1, 3)}[${go(d - 1)}]` : word(int(1, 2), 'abc'))).join(''); return go(2); }, solve: (s: string) => { let x = s; while (x.includes('[')) x = x.replace(/(\d+)\[([a-z]*)\]/, (_, n, y) => y.repeat(Number(n))); return x; } },
  'path-sum': { make: () => { const root = randomTree(8, -3, 6); return { root, target: rand() < 0.5 ? sum(pick(rootLeaf(parse(root)))) : int(-5, 20) }; }, solve: ({ root, target }) => rootLeaf(parse(root)).some((p) => sum(p) === target) },
  'path-sum-ii': { make: () => { const root = randomTree(9, 0, 3); return { root, target: rand() < 0.7 ? sum(pick(rootLeaf(parse(root)))) : int(0, 9) }; }, solve: ({ root, target }) => rootLeaf(parse(root)).filter((p) => sum(p) === target) },
  'same-tree': { make: () => { const p = randomTree(6, 1, 3); return { p, q: rand() < 0.5 ? p : rand() < 0.5 ? p.map((v) => (v !== null && rand() < 0.2 ? 9 : v)) : randomTree(6, 1, 3) }; }, solve: ({ p, q }) => key(parse(p)) === key(parse(q)) },
  'longest-univalue-path': {
    make: () => randomTree(9, 1, 2),
    // Longest shortest-path between any two nodes using only equal-value edges.
    solve: (level: Level) => { const nodes = allNodes(parse(level)); const d = nodes.map((a) => nodes.map((b) => (a === b ? 0 : (a.v === b.v && (a.l === b || a.r === b || b.l === a || b.r === a) ? 1 : Infinity)))); nodes.forEach((_, k) => nodes.forEach((_, i) => nodes.forEach((_, j) => { d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]); }))); return Math.max(...d.flat().filter(Number.isFinite)); },
    last: (f, r) => Math.max(0, (f.active || []).length - 1) === r,
  },
  'generate-parentheses': { make: () => int(1, 4), solve: (n: number) => Array.from({ length: 4 ** n }, (_, m) => [...m.toString(2).padStart(2 * n, '0')].map((b) => '()'[Number(b)]).join('')).filter((s) => { let x = s; for (let p = ''; p !== x;) { p = x; x = x.replace('()', ''); } return x === ''; }), unordered: true },
  'palindrome-partitioning': { make: () => word(int(1, 6), 'ab'), solve: (s: string) => subsetsOf(Array.from({ length: s.length - 1 }, (_, i) => i + 1)).map((cuts) => { const at = [0, ...cuts, s.length]; return at.slice(1).map((b, i) => s.slice(at[i], b)); }).filter((p) => p.every((x) => x === [...x].reverse().join(''))), unordered: true },
  'combination-sum': { make: () => ({ candidates: distinct(int(1, 4), 2, 9), target: int(1, 11) }), solve: ({ candidates, target }) => { const c = [...candidates].sort(asc); let all: number[][] = [[]]; for (const x of c) all = all.flatMap((p) => Array.from({ length: Math.floor((target - sum(p)) / x) + 1 }, (_, k) => [...p, ...Array(k).fill(x)])); return all.filter((p) => sum(p) === target); }, unordered: true },
  subsets: { make: () => distinct(int(0, 4), 0, 9), solve: (x: number[]) => subsetsOf(x), unordered: true },
  permutations: { make: () => distinct(int(1, 4), 0, 9), solve: (x: number[]) => permute(x), unordered: true },
  'n-queens': { make: () => int(1, 5), solve: (n: number) => permute(Array.from({ length: n }, (_, i) => i)).filter((p) => p.every((c, r) => p.every((d, s) => r === s || Math.abs(c - d) !== Math.abs(r - s)))).map((p) => p.map((c) => '.'.repeat(c) + 'Q' + '.'.repeat(n - c - 1))), unordered: true },
  'word-search': {
    make: () => { const c = int(1, 4); return { board: Array.from({ length: int(1, 3) }, () => word(c, 'AB')), word: word(int(1, 5), 'AB') }; },
    solve: ({ board, word: w }) => { let paths: Point[][] = board.flatMap((r: string, i: number) => [...r].flatMap((x, j) => (x === w[0] ? [[[i, j]]] : []))); for (const ch of w.slice(1)) paths = paths.flatMap((p) => near(p[p.length - 1]).filter(([r, c]) => board[r]?.[c] === ch && !p.some(([a, b]) => a === r && b === c)).map((q) => [...p, q])); return paths.length > 0; },
  },
  'course-schedule': { make: () => { const n = int(1, 6); return { n, prerequisites: graphEdges(n, int(0, n)) }; }, solve: ({ n, prerequisites }) => !reach(n, prerequisites).some((r, i) => r[i]) },
  'course-schedule-ii': {
    make: () => { const n = int(1, 6); return { n, prerequisites: graphEdges(n, int(0, n)) }; },
    accept: ({ n, prerequisites }, r) => (r.length ? r.length === n && new Set(r).size === n && prerequisites.every(([a, b]: [number, number]) => r.indexOf(b) < r.indexOf(a)) : reach(n, prerequisites).some((x, i) => x[i])),
  },
  'word-ladder': {
    make: () => ({ begin: word(3, 'ab'), end: word(3, 'ab'), words: [...new Set(Array.from({ length: int(1, 6) }, () => word(3, 'abc')))] }),
    solve: ({ begin, end, words }) => { if (!words.includes(end) && begin !== end) return 0; const all = [...new Set([begin, ...words])]; const d = all.map((a) => all.map((b) => (a === b ? 0 : [...a].filter((c, i) => c !== b[i]).length === 1 ? 1 : Infinity))); all.forEach((_, k) => all.forEach((_, i) => all.forEach((_, j) => { d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]); }))); const x = d[0][all.indexOf(end)]; return x === Infinity ? 0 : x + 1; },
  },
  'network-delay-time': { make: () => { const n = int(1, 6); return { n, k: int(1, n), times: graphEdges(n, int(0, n * 2)).map(([a, b]) => [a + 1, b + 1, int(1, 9)]) }; }, solve: ({ times, n, k }) => { const d = Array(n + 1).fill(Infinity); d[k] = 0; for (let i = 0; i < n; i += 1) for (const [u, v, w] of times) d[v] = Math.min(d[v], d[u] + w); const m = Math.max(...d.slice(1)); return m === Infinity ? -1 : m; } },
  'redundant-connection': {
    make: () => { const n = int(3, 7); const tree = Array.from({ length: n - 1 }, (_, i): [number, number] => [int(1, i + 1), i + 2]); const spare = graphEdges(n, n * n).map(([a, b]): [number, number] => [a + 1, b + 1]).find(([a, b]) => a < b && !tree.some(([x, y]) => x === a && y === b))!; return shuffle([...tree, spare]); },
    solve: (edges: [number, number][]) => { const n = edges.length; const ok = (skip: number) => { const kept = edges.filter((_, i) => i !== skip).flatMap(([a, b]): [number, number][] => [[a - 1, b - 1], [b - 1, a - 1]]); return reach(n, kept)[0].every((x, i) => x || i === 0); }; return edges[edges.map((_, i) => i).reverse().find(ok)!]; },
  },
  'flood-fill': { make: () => { const image = matrix(int(1, 4), int(1, 5), 0, 1); return { image, sr: int(0, image.length - 1), sc: int(0, image[0].length - 1), color: int(0, 2) }; }, solve: ({ image, sr, sc, color }) => { const s = region<number>(image, [sr, sc], (x) => x === image[sr][sc]); return image.map((r: number[], i: number) => r.map((x, j) => (s.has(`${i},${j}`) ? color : x))); }, last: lastMatrix },
  'number-of-islands': { make: () => { const c = int(1, 5); return Array.from({ length: int(1, 4) }, () => word(c, '01')); }, solve: (g: string[]) => { const m = g.map((r) => [...r]); const roots = new Set<string>(); m.forEach((r, i) => r.forEach((x, j) => { if (x === '1') roots.add([...region(m, [i, j], (y) => y === '1')].sort()[0]); })); return roots.size; }, last: (f, r) => new Set(f.matrix!.flat().filter((x) => String(x).startsWith('#'))).size === r && !f.matrix!.flat().includes(1) },
  'surrounded-regions': { make: () => { const c = int(1, 5); return Array.from({ length: int(1, 5) }, () => word(c, 'XOO')); }, solve: (g: string[]) => { const m = g.map((r) => [...r]); return m.map((r, i) => r.map((x, j) => (x === 'O' && [...region(m, [i, j], (y) => y === 'O')].some((p) => { const [a, b] = p.split(',').map(Number); return a === 0 || b === 0 || a === m.length - 1 || b === r.length - 1; }) ? 'O' : 'X')).join('')); }, last: (f, r) => key(f.matrix!.map((x) => x.join(''))) === key(r) },
  '01-matrix': { make: () => { const m = matrix(int(1, 4), int(1, 5), 0, 1); m[int(0, m.length - 1)][int(0, m[0].length - 1)] = 0; return m; }, solve: (m: number[][]) => m.map((r, i) => r.map((_, j) => Math.min(...m.flatMap((s, a) => s.map((y, b) => (y ? Infinity : Math.abs(a - i) + Math.abs(b - j))))))), last: lastMatrix },
  'rotate-image': { make: () => { const n = int(1, 4); return matrix(n, n, 0, 9); }, solve: (m: number[][]) => m.map((_, i) => m.map((r) => r[i]).reverse()), last: lastMatrix },
  'set-matrix-zeroes': { make: () => { const c = int(1, 5); return Array.from({ length: int(1, 4) }, () => Array.from({ length: c }, () => (rand() < 0.2 ? 0 : int(1, 9)))); }, solve: (m: number[][]) => m.map((r) => r.map((x, j) => (r.includes(0) || m.some((s) => s[j] === 0) ? 0 : x))), last: lastMatrix },
  'spiral-matrix': { make: () => matrix(int(1, 5), int(1, 5), 0, 30), solve: (m: number[][]) => { let x = m; const out: number[] = []; while (x.length) { out.push(...x[0]); x = x.slice(1); x = x.length ? x[0].map((_, c) => x.map((r) => r[c])).reverse() : []; } return out; }, last: auxIs('order') },
};

type Entry = { lessonPath: string; pattern: string };
const catalog = Object.values(JSON.parse(fs.readFileSync('public/data/visualizers.json', 'utf8'))) as Entry[];
assert.equal(catalog.length, 75, 'the catalog should list 75 visualisers');
for (const entry of catalog) assert.ok(getLesson(entry.lessonPath), `no visualiser for ${entry.lessonPath}`);
assert.equal(lessons.length, catalog.length, 'every visualiser should be in the catalog');
assert.equal(new Set(lessons.map((l) => l.slug)).size, lessons.length, 'slugs must be unique');

const failures: string[] = [];
let runs = 0;
let frames = 0;

for (const item of lessons) {
  const check = checks[item.slug];
  if (!check) {
    failures.push(`${item.slug}: has no independent check`);
    continue;
  }
  const inputs = [item.sample, ...Array.from({ length: ROUNDS }, () => check.make())];
  for (const [round, input] of inputs.entries()) {
    const before = key(input);
    const where = `${item.slug} ${round ? 'random' : 'sample'} input ${before}`;
    try {
      const run = item.run(input);
      runs += 1;
      frames += run.frames.length;
      const result = structuredClone(run.result);
      const expected = check.solve?.(structuredClone(input));
      const right = check.accept ? check.accept(structuredClone(input), result) : check.unordered ? key(sortedKeys(result as unknown[])) === key(sortedKeys(expected as unknown[])) : key(result) === key(expected);
      if (!right) failures.push(`${where}: got ${key(result)}, expected ${check.accept ? 'a valid answer' : key(expected)}`);
      if (key(input) !== before) failures.push(`${where}: the input was changed`);
      if (!run.frames.length) failures.push(`${where}: no frames`);
      const last = run.frames[run.frames.length - 1];
      if (check.last && last && !(round && !run.frames.length) && !check.last(last, result)) failures.push(`${where}: the last frame does not show the answer ${key(result)}`);
      run.frames.forEach((frame, i) => {
        for (const problem of frameProblems(frame, item.code.length)) failures.push(`${where}, step ${i + 1}: ${problem}`);
        if (i && key(frame) === key(run.frames[i - 1])) failures.push(`${where}, step ${i + 1}: repeats the previous step`);
      });
      if (round === 0) {
        if (run.frames.length < 5 || run.frames.length > 36) failures.push(`${item.slug}: the sample has ${run.frames.length} steps`);
        if (/undefined|NaN/.test(item.outputText(run.result))) failures.push(`${item.slug}: broken output text`);
        run.frames.forEach((_, i) => {
          const question = nextStepQuestion(run.frames, item.code, i);
          if (i < run.frames.length - 1 && (!question || question.options.length < 2 || !question.options[question.correctIndex].startsWith(`${run.frames[i + 1].codeLine}.`))) failures.push(`${item.slug}, step ${i + 1}: broken practice question`);
          // A loop or condition check runs on the way to the next step, so it is not a fair wrong answer.
          if (question && item.slug !== 'same-tree' && question.options.some((option, k) => k !== question.correctIndex && option.endsWith(':'))) failures.push(`${item.slug}, step ${i + 1}: a check line is offered as a wrong answer`);
        });
        if (key(item.run(input)) !== key(run)) failures.push(`${item.slug}: two runs differ`);
      }
    } catch (error) {
      failures.push(`${where}: threw ${error instanceof Error ? error.message : error}`);
    }
  }
}

// The ten lab algorithms take typed input, so they get the same treatment.
const nums = () => ints(int(0, 10), -9, 9);
const fibs = (n: number): number => (n < 2 ? n : fibs(n - 1) + fibs(n - 2));
const labGraph = () => { const n = int(1, 6); return { n, names: Array.from({ length: n }, (_, i) => String(i)), edges: Array.from({ length: int(0, 7) }, (): [number, number] => [int(0, n - 1), int(0, n - 1)]), start: int(0, n - 1) }; };
const component = (n: number, edges: [number, number][], start: number) => reach(n, edges.flatMap(([a, b]): [number, number][] => [[a, b], [b, a]]))[start].map((x, i) => x || i === start);
const lab: Record<string, () => { input: unknown; run: engine.AlgorithmRunResult<unknown>; right: (result: Any) => boolean }> = {
  'binary-search': () => { const x = nums().sort(asc); const t = int(-10, 10); return { input: [x, t], run: engine.runBinarySearch(x, t), right: (r) => (r < 0 ? !x.includes(t) : x[r] === t) }; },
  'two-pointers': () => { const x = nums().sort(asc); const t = int(-12, 12); return { input: [x, t], run: engine.runTwoPointers(x, t), right: (r) => (r ? r[0] < r[1] && x[r[0]] + x[r[1]] === t : !x.some((a, i) => x.some((b, j) => i !== j && a + b === t))) }; },
  'sliding-window': () => { const x = ints(int(1, 10), -9, 9); const k = int(1, x.length); return { input: [x, k], run: engine.runSlidingWindow(x, k), right: (r) => r === Math.max(...slices(x).filter((s) => s.length === k).map(sum)) }; },
  'merge-sort': () => { const x = nums(); return { input: x, run: engine.runMergeSort(x), right: (r) => key(r) === key([...x].sort(asc)) }; },
  'quick-sort': () => { const x = nums(); return { input: x, run: engine.runQuickSort(x), right: (r) => key(r) === key([...x].sort(asc)) }; },
  bfs: () => {
    const g = labGraph();
    const d = g.names.map((_, i) => (i === g.start ? 0 : Infinity));
    for (let i = 0; i < g.n; i += 1) for (const [a, b] of g.edges) { d[a] = Math.min(d[a], d[b] + 1); d[b] = Math.min(d[b], d[a] + 1); }
    return { input: g, run: engine.runBfs(g.names, g.edges, g.start), right: (r: string[]) => key([...r].sort()) === key(g.names.filter((_, i) => component(g.n, g.edges, g.start)[i])) && r.every((v, i) => !i || d[Number(v)] >= d[Number(r[i - 1])]) };
  },
  dfs: () => { const g = labGraph(); return { input: g, run: engine.runDfs(g.names, g.edges, g.start), right: (r: string[]) => r[0] === String(g.start) && key([...r].sort()) === key(g.names.filter((_, i) => component(g.n, g.edges, g.start)[i])) }; },
  'linked-list-reversal': () => { const x = nums(); return { input: x, run: engine.runLinkedListReversal(x), right: (r) => key(r) === key([...x].reverse()) }; },
  'fibonacci-memo': () => { const n = int(0, 20); return { input: n, run: engine.runFibonacciMemo(n), right: (r) => r === fibs(n) }; },
  'maximal-square': () => { const m = checks['maximal-square'].make(); return { input: m, run: engine.runMaximalSquare(m), right: (r) => r === checks['maximal-square'].solve!(m) }; },
};
const barsFinish = new Set(['merge-sort', 'quick-sort']);
for (const [id, make] of Object.entries(lab)) {
  for (let round = 0; round < ROUNDS; round += 1) {
    const { input, run, right } = make();
    const where = `lab ${id} input ${key(input)}`;
    runs += 1;
    frames += run.frames.length;
    if (run.error || !run.frames.length) { failures.push(`${where}: ${run.error || 'no frames'}`); continue; }
    if (!right(run.result)) failures.push(`${where}: got ${key(run.result)}`);
    if (barsFinish.has(id) && key(run.frames[run.frames.length - 1].bars) !== key(run.result)) failures.push(`${where}: the last frame is not the sorted array`);
    run.frames.forEach((frame, i) => {
      const labelled = { ...frame, state: [{ label: 'phase', value: 'lab' }, ...frame.state] };
      for (const problem of frameProblems(labelled, run.pseudocode.length)) failures.push(`${where}, step ${i + 1}: ${problem}`);
      const question = frame.practice || nextStepQuestion(run.frames, run.pseudocode, i);
      if (question && (new Set(question.options).size !== question.options.length || !question.options[question.correctIndex])) failures.push(`${where}, step ${i + 1}: broken practice question`);
    });
  }
}
// Input that cannot be drawn has to be refused with a message.
for (const [name, run] of Object.entries({
  'not a number': engine.runMergeSort([1, NaN]),
  fraction: engine.runTwoPointers([1, 2.5], 3),
  'too many values': engine.runSlidingWindow(Array(30).fill(1), 2),
  'blank target': engine.runBinarySearch([1, 2], NaN),
  'missing node': engine.runBfs(['0', '1'], [[0, 9]], 0),
  'fractional start': engine.runDfs(['0', '1'], [[0, 1]], 0.5),
  'ragged matrix': engine.runMaximalSquare([[1, 0], [1]]),
})) if (!run.error) failures.push(`lab accepts bad input: ${name}`);

if (failures.length) {
  console.error(failures.slice(0, 40).join('\n'));
  console.error(`\n${failures.length} problems in ${new Set(failures.map((f) => f.split(/[ :]/)[0])).size} visualisers`);
  process.exit(1);
}
console.log(`${lessons.length} visualisers and ${Object.keys(lab).length} lab algorithms correct: ${runs} runs and ${frames} steps checked against independent solvers.`);
