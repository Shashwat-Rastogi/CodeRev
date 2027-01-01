/**
 * Large test inputs are stored as a short recipe and built when they are needed, for example
 * `nums = @ints(100000,1,1000000000,7), k = 50000`. A list of 100,000 numbers would otherwise take
 * most of a megabyte in the repository and the database for every question.
 *
 * The same recipe must always build the same input, because the expected answer is stored next to
 * it. Add new functions freely, but never change what an existing one returns.
 */
type Value = unknown;
type List = Value[];

/** mulberry32: small, fast and the same on every machine. */
export function seeded(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (random: () => number, low: number, high: number) => low + Math.floor(random() * (high - low + 1));
const times = <T>(count: number, make: (index: number) => T): T[] => Array.from({ length: count }, (_item, index) => make(index));

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = between(random, 0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function unique<T>(count: number, make: () => T): T[] {
  const seen = new Set<T>();
  for (let tries = 0; seen.size < count; tries += 1) {
    if (tries > count * 200) throw new Error('Too few different values for this recipe');
    seen.add(make());
  }
  return [...seen];
}

const text = (random: () => number, length: number, alphabet: string) => {
  let out = '';
  for (let i = 0; i < length; i += 1) out += alphabet[between(random, 0, alphabet.length - 1)];
  return out;
};

interface Node { value: Value; left?: Node; right?: Node }

/** Level order with null for a missing child, the way the questions write trees. */
function levels(root: Node | undefined): List {
  const out: List = [];
  const queue: Array<Node | undefined> = [root];
  for (let i = 0; i < queue.length; i += 1) {
    const node = queue[i];
    out.push(node ? node.value : null);
    if (node) queue.push(node.left, node.right);
  }
  while (out.length > 0 && out[out.length - 1] === null) out.pop();
  return out;
}

/** Puts each value under a random free place, so depths stay near the square root of the size. */
function randomTree(values: List, random: () => number): List {
  if (values.length === 0) return [];
  const root: Node = { value: values[0] };
  const free: Array<[Node, 'left' | 'right']> = [[root, 'left'], [root, 'right']];
  for (const value of values.slice(1)) {
    const at = between(random, 0, free.length - 1);
    const [parent, side] = free[at];
    free[at] = free[free.length - 1];
    free.pop();
    const node: Node = { value };
    parent[side] = node;
    free.push([node, 'left'], [node, 'right']);
  }
  return levels(root);
}

function searchTree(values: number[]): List {
  let root: Node | undefined;
  for (const value of values) {
    const node: Node = { value };
    if (!root) { root = node; continue; }
    for (let at = root; ;) {
      const side = value < (at.value as number) ? 'left' : 'right';
      const next = at[side];
      if (!next) { at[side] = node; break; }
      at = next;
    }
  }
  return levels(root);
}

const byValue = (a: Value, b: Value): number => {
  if (Array.isArray(a) && Array.isArray(b)) return byValue(a[0], b[0]) || (a.length > 1 && b.length > 1 ? byValue(a[1], b[1]) : 0);
  return a === b ? 0 : (a as number) < (b as number) ? -1 : 1;
};

/** The last number of every random recipe is its seed. */
export const RECIPES: Record<string, (...args: any[]) => Value> = {
  ints: (n: number, low: number, high: number, seed: number) => { const r = seeded(seed); return times(n, () => between(r, low, high)); },
  distinct: (n: number, low: number, high: number, seed: number) => { const r = seeded(seed); return unique(n, () => between(r, low, high)); },
  perm: (n: number, start: number, seed: number) => shuffled(times(n, (i) => start + i), seeded(seed)),
  shuffle: (items: List, seed: number) => shuffled(items, seeded(seed)),
  /** start, start + step, ... */
  range: (n: number, start = 0, step = 1) => times(n, (i) => start + i * step),
  /** One value or text, repeated. */
  fill: (n: number, value: Value) => times(n, () => value),
  repeat: (n: number, value: string | List) => (typeof value === 'string' ? value.repeat(n) : times(n, () => value).flat()),
  sorted: (items: List) => [...items].sort(byValue),
  reversed: (value: string | List) => (typeof value === 'string' ? [...value].reverse().join('') : [...value].reverse()),
  join: (...parts: Array<string | List>) => (typeof parts[0] === 'string' ? parts.join('') : (parts as List[]).flat()),
  /** Running total, for prefix sums and rising sequences with random steps. */
  running: (items: number[]) => { let sum = 0; return items.map((item) => (sum += item)); },
  scale: (items: number[], factor: number, add = 0) => items.map((item) => item * factor + add),
  text: (n: number, alphabet: string, seed: number) => text(seeded(seed), n, alphabet),
  words: (n: number, short: number, long: number, alphabet: string, seed: number) => { const r = seeded(seed); return times(n, () => text(r, between(r, short, long), alphabet)); },
  uniqueWords: (n: number, short: number, long: number, alphabet: string, seed: number) => { const r = seeded(seed); return unique(n, () => text(r, between(r, short, long), alphabet)); },
  joined: (items: List, separator: string) => items.join(separator),
  strings: (items: List) => items.map(String),
  grid: (rows: number, columns: number, low: number, high: number, seed: number) => { const r = seeded(seed); return times(rows, () => times(columns, () => between(r, low, high))); },
  letterGrid: (rows: number, columns: number, alphabet: string, seed: number) => { const r = seeded(seed); return times(rows, () => times(columns, () => alphabet[between(r, 0, alphabet.length - 1)])); },
  textGrid: (rows: number, columns: number, alphabet: string, seed: number) => { const r = seeded(seed); return times(rows, () => text(r, columns, alphabet)); },
  /** Rows of numbers, one [low, high] for each column. */
  table: (n: number, columns: Array<[number, number]>, seed: number) => { const r = seeded(seed); return times(n, () => columns.map(([low, high]) => between(r, low, high))); },
  /** [start, end] with start < end and a length of at most `longest`. */
  intervals: (n: number, low: number, high: number, longest: number, seed: number) => { const r = seeded(seed); return times(n, () => { const start = between(r, low, high - 1); return [start, Math.min(high, start + between(r, 1, longest))]; }); },
  uniqueRows: (rows: List[]) => [...new Map(rows.map((row) => [JSON.stringify(row), row])).values()],
  zip: (...lists: List[]) => lists[0].map((_item, i) => lists.map((list) => list[i])),
  tree: (n: number, low: number, high: number, seed: number) => { const r = seeded(seed); return randomTree(times(n, () => between(r, low, high)), r); },
  treeOf: (values: List, seed: number) => randomTree(values, seeded(seed)),
  searchTree: (values: number[]) => searchTree(values),
  /** A tree that only goes one way: [1,null,2,null,3]. */
  chain: (values: List, side: 'left' | 'right') => values.flatMap((value, i) => (i === 0 ? [value] : side === 'left' ? [value, null] : [null, value])).slice(0, side === 'left' ? -1 : undefined),
  /** [parent, child] edges of a random tree on start..start+n-1. */
  treeEdges: (n: number, start: number, seed: number) => { const r = seeded(seed); return times(n - 1, (i) => [start + between(r, 0, i), start + i + 1]); },
  pathEdges: (n: number, start: number) => times(n - 1, (i) => [start + i, start + i + 1]),
  /** Different [a, b] edges with a < b, so there is never a cycle when they are directed. */
  forwardEdges: (n: number, count: number, start: number, seed: number) => {
    const r = seeded(seed);
    return unique(count, () => { const a = between(r, 0, n - 2); return (a * n) + between(r, a + 1, n - 1); }).map((code) => [start + Math.floor(code / n), start + (code % n)]);
  },
  flip: (edges: List[]) => edges.map((edge) => [edge[1], edge[0], ...edge.slice(2)]),
  /** Adds a random number to the end of every row. */
  weighted: (rows: List[], low: number, high: number, seed: number) => { const r = seeded(seed); return rows.map((row) => [...row, between(r, low, high)]); },
};

/**
 * `@calls("LRUCache",[3000],20000,7,[["put",[[1,9000],[0,99]]],["get",[[1,9000]]]])` writes the two lines
 * of a class question: the method names, then their arguments. Each argument is a [low, high] range of
 * numbers, a list of texts to pick from, or [low, high, step] for a value that grows with every call.
 */
function calls(name: string, start: List, count: number, seed: number, methods: Array<[string, List[]]>): string {
  const random = seeded(seed);
  const names = [name];
  const args: List[] = [start];
  for (let i = 0; i < count; i += 1) {
    const [method, ranges] = methods[between(random, 0, methods.length - 1)];
    names.push(method);
    args.push(ranges.map((range) => {
      if (typeof range[0] === 'string') return range[between(random, 0, range.length - 1)];
      const grown = range.length > 2 ? i * (range[2] as number) : 0;
      return between(random, range[0] as number, range[1] as number) + grown;
    }));
  }
  return `${JSON.stringify(names)}\n${JSON.stringify(args)}`;
}

class Reader {
  at = 0;
  constructor(private readonly source: string) {}

  /** A JSON value in which any part may be a recipe. */
  value(): Value {
    this.blanks();
    const char = this.source[this.at];
    if (char === '@') return this.recipe();
    if (char === '[') return this.items(']');
    const rest = this.source.slice(this.at, this.at + 2000);
    const token = rest.match(/^"(?:[^"\\]|\\.)*"|^-?[\d.]+(?:e[-+]?\d+)?|^(?:true|false|null)/i)?.[0];
    if (!token) throw new Error(`Cannot read the recipe at "${rest.slice(0, 40)}"`);
    this.at += token.length;
    return JSON.parse(token);
  }

  recipe(): Value {
    const name = this.source.slice(this.at).match(/^@(\w+)\(/)?.[1];
    if (!name || (name !== 'calls' && !Object.hasOwn(RECIPES, name))) throw new Error(`Unknown recipe at "${this.source.slice(this.at, this.at + 40)}"`);
    this.at += name.length + 1;
    const args = this.items(')');
    return name === 'calls' ? calls(...(args as Parameters<typeof calls>)) : RECIPES[name](...args);
  }

  private items(close: string): List {
    const out: List = [];
    this.at += 1;
    for (this.blanks(); this.source[this.at] !== close; this.blanks()) {
      if (this.at >= this.source.length) throw new Error('The recipe has no end');
      out.push(this.value());
      this.blanks();
      if (this.source[this.at] === ',') this.at += 1;
    }
    this.at += 1;
    return out;
  }

  private blanks() { while (/\s/.test(this.source[this.at] ?? '')) this.at += 1; }
}

/** Only hidden tests written by scripts/catalog hold recipes; an @ inside quotes is ordinary text. */
const RECIPE = /"(?:[^"\\]|\\.)*"|@\w+\(/g;

export const isRecipe = (input: string) => input.length < 20_000 && [...input.matchAll(RECIPE)].some(([match]) => match[0] === '@');

/** Replaces every recipe in an input. Inputs without one come back unchanged. */
export function expandInput(input: string): string {
  if (!isRecipe(input)) return input;
  let out = '';
  let from = 0;
  RECIPE.lastIndex = 0;
  for (let match = RECIPE.exec(input); match; match = RECIPE.exec(input)) {
    if (match[0][0] !== '@') continue;
    const reader = new Reader(input);
    reader.at = match.index;
    const value = reader.recipe();
    out += input.slice(from, match.index) + (match[0] === '@calls(' ? value : JSON.stringify(value));
    from = reader.at;
    RECIPE.lastIndex = from;
  }
  return out + input.slice(from);
}
