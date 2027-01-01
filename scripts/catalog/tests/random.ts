/** Random values for the small tests. Everything follows from the seed, so a build can be repeated. */
import { RECIPES, seeded } from '../../../lib/judge/largeInput';

export type Cell = number | null;

export class Rand {
  private next: () => number;
  constructor(seed: number) { this.next = seeded(seed); }
  private seed() { return this.i(1, 1e9); }

  /** A whole number from low to high, both included. */
  i(low: number, high: number): number { return low + Math.floor(this.next() * (high - low + 1)); }
  /** True with the given chance. */
  b(chance = 0.5): boolean { return this.next() < chance; }
  p<T>(items: ArrayLike<T>): T { return items[this.i(0, items.length - 1)]; }
  times<T>(n: number, make: (index: number) => T): T[] { return Array.from({ length: n }, (_item, index) => make(index)); }
  sh<T>(items: T[]): T[] { return RECIPES.shuffle(items, this.seed()) as T[]; }
  /** Array of n numbers. */
  a(n: number, low: number, high: number): number[] { return this.times(n, () => this.i(low, high)); }
  /** Up to n different items. */
  uniq<T>(n: number, make: () => T): T[] {
    const seen = new Map<string, T>();
    for (let tries = 0; seen.size < n && tries < n * 30 + 30; tries += 1) { const item = make(); seen.set(JSON.stringify(item), item); }
    return [...seen.values()];
  }
  /** Different numbers in any order; fewer than n when the range is too small. */
  d(n: number, low: number, high: number): number[] { return this.uniq(n, () => this.i(low, high)); }
  /** Sorted, with repeats. */
  up(n: number, low: number, high: number): number[] { return this.a(n, low, high).sort((x, y) => x - y); }
  /** Sorted, all different. */
  ud(n: number, low: number, high: number): number[] { return this.d(n, low, high).sort((x, y) => x - y); }
  s(n: number, alphabet: string): string { return this.times(n, () => this.p(alphabet)).join(''); }
  w(n: number, short: number, long: number, alphabet: string): string[] { return this.times(n, () => this.s(this.i(short, long), alphabet)); }
  uw(n: number, short: number, long: number, alphabet: string): string[] { return this.uniq(n, () => this.s(this.i(short, long), alphabet)); }
  g(rows: number, columns: number, low: number, high: number): number[][] { return this.times(rows, () => this.a(columns, low, high)); }
  gs(rows: number, columns: number, alphabet: string): string[][] { return this.times(rows, () => [...this.s(columns, alphabet)]); }
  perm(n: number, start = 0): number[] { return this.sh(this.times(n, (i) => start + i)); }
  /** Level-order tree with these values, or with n random ones. */
  of(values: Cell[]): Cell[] { return RECIPES.treeOf(values, this.seed()) as Cell[]; }
  t(n: number, low: number, high: number): Cell[] { return this.b(0.15) && n > 1 ? this.chain(this.a(n, low, high)) : this.of(this.a(n, low, high)); }
  td(n: number, low: number, high: number): Cell[] { return this.of(this.d(n, low, high)); }
  chain(values: Cell[]): Cell[] { return RECIPES.chain(values, this.b() ? 'left' : 'right') as Cell[]; }
  /** Search tree with different values. */
  bst(n: number, low: number, high: number): Cell[] { return RECIPES.searchTree(this.d(n, low, high)) as Cell[]; }
  full(rows: number, low: number, high: number): number[] { return this.a(2 ** rows - 1, low, high); }
  /** Half-open or closed intervals with start < end. */
  iv(n: number, low: number, high: number): number[][] { return this.times(n, () => this.ud2(low, high)); }
  ud2(low: number, high: number): number[] { const a = this.i(low, high - 1); return [a, this.i(a + 1, high)]; }
  /** Edges of a random tree on start..start+n-1, in any order and direction. */
  te(n: number, start = 0): number[][] { const names = this.perm(n, start); return this.sh(this.times(n - 1, (i) => { const e = [names[this.i(0, i)], names[i + 1]]; return this.b() ? e : [e[1], e[0]]; })); }
  /** Up to m edges between different nodes, at most one per pair (per direction when directed). */
  ge(n: number, m: number, start = 0, directed = false): number[][] {
    if (n < 2) return [];
    const seen = new Set<string>();
    const out: number[][] = [];
    for (let tries = 0; tries < m * 4 && out.length < m; tries += 1) {
      const a = this.i(0, n - 1) + start; const b = this.i(0, n - 1) + start;
      const key = directed || a < b ? `${a},${b}` : `${b},${a}`;
      if (a === b || seen.has(key)) continue;
      seen.add(key); out.push([a, b]);
    }
    return out;
  }
  /** A class question: [names, arguments]. The callback adds calls. */
  calls(name: string, start: unknown[], n: number, step: (add: (method: string, ...values: unknown[]) => void, index: number) => void): [string[], unknown[][]] {
    const names = [name]; const args: unknown[][] = [start];
    for (let i = 0; i < n; i += 1) step((method, ...values) => { names.push(method); args.push(values); }, i);
    return [names, args];
  }
}

export interface Generator {
  /** The arguments of one small random test, in the order of the question's input. */
  small: (r: Rand) => unknown[];
  /** Hand-written corner cases. */
  edge: unknown[][];
  /** Large tests as recipes, one text for each argument. See lib/judge/largeInput.ts. */
  large: string[][];
}

export const GENERATORS = new Map<string, Generator>();

export function tests(slug: string, small: Generator['small'], edge: unknown[][] = [], large: string[][] = []): void {
  if (GENERATORS.has(slug)) throw new Error(`${slug} is listed twice`);
  GENERATORS.set(slug, { small, edge, large });
}
