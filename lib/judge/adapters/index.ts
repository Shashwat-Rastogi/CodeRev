/**
 * Questions whose arguments or answers are not plain values: graphs, lists with extra pointers,
 * an API the solution calls, or a pair of functions that are checked together.
 *
 * An adapter adds a small function in each language that takes plain values, builds what the
 * solution expects, calls it and returns plain values again. The normal harness then runs that
 * function. Adapters also check what an output alone cannot show, such as a clone sharing nodes.
 */
import { CPP_ADAPTERS } from './cpp';
import { GO_ADAPTERS } from './go';
import { JAVA_ADAPTERS } from './java';
import { JAVASCRIPT_ADAPTERS } from './javascript';
import { PYTHON_ADAPTERS } from './python';

export type Family = 'python' | 'javascript' | 'java' | 'go' | 'cpp';
export type AdapterKey =
  | 'next-pointers' | 'clone-graph' | 'random-list' | 'cycle-start' | 'intersection' | 'tree-ancestor' | 'delete-node'
  | 'bad-version' | 'guess-number' | 'peeking-iterator' | 'tree-codec' | 'url-codec' | 'nested-iterator' | 'nested-parser'
  | 'rand10' | 'quad-build' | 'quad-or' | 'nary' | 'multilevel' | 'employee';

export interface AdapterCode {
  /** A type or API the solution may use. Left out when the solution declares it itself. */
  definition?: {
    name: string;
    code: string;
    /** What the starter says instead of showing the code. */
    note?: string;
  };
  /** Python, Java and C++ call `__CfGlue().solve`, JavaScript and Go `__cfSolve`. `__USER__` is the solution's function. */
  glue: string;
}

export interface Adapter {
  key: AdapterKey;
  /** How many arguments the solution's own function takes. */
  arity: number;
  /** Which of the adapter's arguments are trees or lists that the harness builds. */
  kinds: Array<'tree' | 'list' | ''>;
  returns: 'tree' | 'list' | '';
  design?: boolean;
  /** Turns the input as the question shows it into plain arguments. */
  prepare?: (args: unknown[]) => unknown[];
}

type Cell = number | null;

/** Level-order values to one array each of values and child positions, -1 for none. */
function treeTable([values]: unknown[]): unknown[] {
  const vals: number[] = [];
  const children: [number[], number[]] = [[], []];
  const add = (value: number) => { vals.push(value); children[0].push(-1); children[1].push(-1); return vals.length - 1; };
  const cells = values as Cell[];
  if (cells.length && cells[0] !== null) add(cells[0]);
  for (let i = 1, parent = 0; i < cells.length && parent < vals.length; parent += 1) {
    for (const side of children) {
      const value = cells[i++] ?? null;
      if (value !== null) side[parent] = add(value);
    }
  }
  return [vals, ...children];
}

/** `[1,null,2,3,null,4]`: a null after the root and after the children of each node. */
function naryTable([values]: unknown[]): unknown[] {
  const vals: number[] = [];
  const parents: number[] = [];
  let parent = -1;
  for (const value of values as Cell[]) {
    if (value === null) parent += 1;
    else { vals.push(value); parents.push(parent); }
  }
  return [vals, parents];
}

type Level = Array<number | [number, Level]>;

/** `[1,[2,[7,8]],3]`: a node with a child list is written as [value, child list]. */
function multilevelTable([head]: unknown[]): unknown[] {
  const vals: number[] = [];
  const next: number[] = [];
  const child: number[] = [];
  const add = (level: Level): number => {
    let first = -1;
    let previous = -1;
    for (const item of level) {
      const at = vals.length;
      vals.push(Array.isArray(item) ? item[0] : item); next.push(-1); child.push(-1);
      if (previous < 0) first = at;
      else next[previous] = at;
      previous = at;
      if (Array.isArray(item)) child[at] = add(item[1]);
    }
    return first;
  };
  add(head as Level);
  return [vals, next, child];
}

const plain = (key: AdapterKey, arity: number, count: number, prepare?: Adapter['prepare']): Adapter =>
  ({ key, arity, kinds: Array<''>(count).fill(''), returns: '', prepare });
const codec: Adapter = { key: 'tree-codec', arity: 1, kinds: ['tree'], returns: 'tree' };
const nary = plain('nary', 1, 2, naryTable);

const ADAPTERS: Record<string, Adapter> = {
  'populating-next-right-pointers-in-each-node': plain('next-pointers', 1, 3, treeTable),
  'populating-next-right-pointers-in-each-node-ii': plain('next-pointers', 1, 3, treeTable),
  'clone-graph': plain('clone-graph', 1, 1),
  'copy-list-with-random-pointer': plain('random-list', 1, 2, ([head]) => {
    const nodes = head as Array<[number, Cell]>;
    return [nodes.map(([val]) => val), nodes.map(([, link]) => link ?? -1)];
  }),
  'linked-list-cycle-ii': plain('cycle-start', 1, 2),
  'intersection-of-two-linked-lists': plain('intersection', 2, 3),
  'lowest-common-ancestor-of-a-binary-tree': { key: 'tree-ancestor', arity: 3, kinds: ['tree', '', ''], returns: '' },
  'delete-node-in-a-linked-list': { key: 'delete-node', arity: 1, kinds: ['list', ''], returns: 'list' },
  'first-bad-version': plain('bad-version', 1, 2),
  'guess-number-higher-or-lower': plain('guess-number', 1, 2),
  'peeking-iterator': { ...plain('peeking-iterator', 0, 0), design: true },
  'serialize-and-deserialize-binary-tree': codec,
  'serialize-and-deserialize-bst': codec,
  'encode-and-decode-tinyurl': plain('url-codec', 1, 1),
  'flatten-nested-list-iterator': plain('nested-iterator', 1, 1, ([list]) => [JSON.stringify(list)]),
  // A bare number reaches the parser as a number, but the solution expects the text.
  'mini-parser': plain('nested-parser', 1, 1, ([text]) => [typeof text === 'string' ? text : JSON.stringify(text)]),
  'implement-rand10-using-rand7': plain('rand10', 0, 1),
  'construct-quad-tree': plain('quad-build', 1, 1),
  'logical-or-of-two-binary-grids-represented-as-quad-trees': plain('quad-or', 2, 2),
  'n-ary-tree-level-order-traversal': nary,
  'n-ary-tree-preorder-traversal': nary,
  'n-ary-tree-postorder-traversal': nary,
  'maximum-depth-of-n-ary-tree': nary,
  'flatten-a-multilevel-doubly-linked-list': plain('multilevel', 1, 3, multilevelTable),
  'employee-importance': plain('employee', 2, 4, ([employees, id]) => {
    const rows = employees as Array<[number, number, number[]]>;
    return [rows.map((row) => row[0]), rows.map((row) => row[1]), rows.map((row) => row[2]), id];
  }),
};

const CODE: Record<Family, Record<AdapterKey, AdapterCode>> = {
  python: PYTHON_ADAPTERS, javascript: JAVASCRIPT_ADAPTERS, java: JAVA_ADAPTERS, go: GO_ADAPTERS, cpp: CPP_ADAPTERS,
};

export function findAdapter(slug: string): Adapter | null {
  return Object.hasOwn(ADAPTERS, slug) ? ADAPTERS[slug] : null;
}

export function adapterCode(adapter: Adapter, family: Family): AdapterCode {
  return CODE[family][adapter.key];
}
