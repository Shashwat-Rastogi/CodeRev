/**
 * "Break my code": generates small random inputs shaped like a problem's sample input, so a
 * solution can be compared with a simple brute force until the two disagree.
 */
import type { Random } from './patternDrill';

export type FieldKind = 'int' | 'string' | 'int-array' | 'string-array' | 'int-matrix' | 'string-matrix' | 'bool' | 'tree';
export type ArrayOrder = 'any' | 'ascending' | 'descending';

export interface FieldSpec {
  name: string;
  kind: FieldKind;
  /** Range of numbers, or of each number in a collection. */
  min: number;
  max: number;
  /** Length of a string or array, rows of a matrix, nodes of a tree. */
  minLength: number;
  maxLength: number;
  /** Columns of a matrix, or length of each word. */
  minInner: number;
  maxInner: number;
  alphabet: string;
  order: ArrayOrder;
  distinct: boolean;
  /** Tree only: keep it a binary search tree. */
  searchTree: boolean;
  /** Arrays and strings: copy the length of an earlier field. Numbers: never exceed that length. */
  linkedTo: string;
}

export interface SampleField {
  name: string;
  value: unknown;
}

/** Reads `nums = [2,7], target = 9`. Returns null for any other layout. */
export function parseSampleInput(input: string): SampleField[] | null {
  const fields: SampleField[] = [];
  let rest = input.trim();
  while (rest) {
    const head = rest.match(/^([A-Za-z_]\w*)\s*=\s*/);
    if (!head) return null;
    rest = rest.slice(head[0].length);
    let depth = 0;
    let quoted = false;
    let end = 0;
    for (; end < rest.length; end += 1) {
      const char = rest[end];
      if (quoted) {
        if (char === '\\') end += 1;
        else if (char === '"') quoted = false;
      } else if (char === '"') quoted = true;
      else if (char === '[') depth += 1;
      else if (char === ']') depth -= 1;
      else if (depth === 0 && (char === ',' || char === '\n')) break;
    }
    try {
      fields.push({ name: head[1], value: JSON.parse(rest.slice(0, end).trim()) });
    } catch {
      return null;
    }
    rest = rest.slice(end + 1).trim();
  }
  return fields.length > 0 ? fields : null;
}

const isInt = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);
const isString = (value: unknown): value is string => typeof value === 'string';

function kindOf({ name, value }: SampleField): FieldKind | null {
  if (isInt(value)) return 'int';
  if (isString(value)) return 'string';
  if (typeof value === 'boolean') return 'bool';
  if (!Array.isArray(value)) return null;
  if (/^(?:root\d*|p|q|subRoot)$/.test(name) || (value.includes(null) && value.every((item) => item === null || isInt(item)))) return 'tree';
  if (value.length === 0) return null;
  if (value.every(isInt)) return 'int-array';
  if (value.every(isString)) return 'string-array';
  if (value.every(Array.isArray)) {
    const cells = (value as unknown[][]).flat();
    if (cells.length > 0 && cells.every(isInt)) return 'int-matrix';
    if (cells.length > 0 && cells.every(isString)) return 'string-matrix';
  }
  return null;
}

function parseNumber(raw: string): number {
  const text = raw.replace(/\s/g, '');
  const match = text.match(/^(-?)(?:(\d+)\*)?(\d+)(?:\^(\d+))?(?:([-+])(\d+))?$/);
  if (!match) return NaN;
  const base = Number(match[3]) ** Number(match[4] ?? 1) * Number(match[2] ?? 1);
  return (match[1] ? -base : base) + (match[5] ? Number(`${match[5]}${match[6]}`) : 0);
}

/** Finds `low <= expression <= high` in the constraints. */
function findRange(constraints: string, expression: string): [number, number] | null {
  for (const line of constraints.replace(/[`*]{2,}|`/g, '').split('\n')) {
    const parts = line.replace(/^\s*-\s+/, '').split(/<=/).map((part) => part.trim());
    const at = parts.findIndex((part) => part.split(',').some((item) => item.trim() === expression));
    if (at < 1) continue;
    const low = parseNumber(parts[0]);
    const high = parseNumber(parts[parts.length - 1]);
    if (!Number.isNaN(low)) return [low, Number.isNaN(high) ? Infinity : high];
  }
  return null;
}

/** Small tests find bugs fastest and are easy to trace by hand, so stay near zero inside the allowed range. */
function smallRange(range: [number, number] | null, low: number, high: number): [number, number] {
  if (!range) return [low, high];
  const min = Math.max(range[0], Math.min(low, range[1]));
  const max = Math.min(range[1], Math.max(high, min));
  return [min, max];
}

const NO_REPEATS = /\b(?:unique|distinct)\b/i;
const SEARCH_TREE = /\bbinary search tree\b|\bBST\b/i;

/** Inputs whose parts depend on each other, or that describe a structure, so random values would not be valid. */
export const COUPLED_INPUTS = new Set([
  'populating-next-right-pointers-in-each-node', 'clone-graph', 'copy-list-with-random-pointer', 'linked-list-cycle-ii',
  'intersection-of-two-linked-lists', 'lowest-common-ancestor-of-a-binary-tree', 'delete-node-in-a-linked-list', 'first-bad-version',
  'guess-number-higher-or-lower', 'flatten-nested-list-iterator', 'mini-parser', 'implement-rand10-using-rand7', 'construct-quad-tree',
  'logical-or-of-two-binary-grids-represented-as-quad-trees', 'n-ary-tree-level-order-traversal', 'n-ary-tree-preorder-traversal',
  'n-ary-tree-postorder-traversal', 'maximum-depth-of-n-ary-tree', 'flatten-a-multilevel-doubly-linked-list', 'employee-importance',
  'find-peak-element', 'course-schedule-ii', 'serialize-and-deserialize-bst', 'basic-calculator-iv',
]);

/** Guesses generator settings from the sample and the constraints. The user can correct every one of them. */
export function inferFields(sampleInputs: string[], constraints: string, statement = ''): FieldSpec[] | null {
  const samples = sampleInputs.map(parseSampleInput).filter((sample): sample is SampleField[] => sample !== null);
  if (samples.length === 0) return null;
  const specs: FieldSpec[] = [];

  for (const [index, field] of samples[0].entries()) {
    const values = samples.map((sample) => sample[index]).filter((other) => other?.name === field.name);
    const kind = values.map(kindOf).find((found) => found !== null) ?? null;
    if (!kind) return null;
    const { name } = field;
    const flat = values.flatMap(({ value }) => (Array.isArray(value) ? value.flat(2) : [value]));
    const sampleNumbers = flat.filter(isInt);
    const nonNegative = sampleNumbers.every((number) => number >= 0);
    const about = constraints.split('\n').filter((line) => new RegExp(`\\b${name}\\b`).test(line)).join('\n');

    const valueRange = kind === 'int'
      ? findRange(constraints, name)
      : findRange(constraints, `${name}[i]`) ?? findRange(constraints, `${name}[i][j]`) ?? (kind === 'tree' || /^(?:head|list\d)$/.test(name) ? findRange(constraints, 'Node.val') : null);
    const [min, max] = smallRange(valueRange, valueRange || !nonNegative ? -10 : 0, 10);
    const isInterval = /interval$/i.test(name) && values.every(({ value }) => Array.isArray(value) && value.length === 2);
    const [minLength, maxLength] = isInterval ? [2, 2] : smallRange(findRange(constraints, `${name}.length`), 1, 7);
    const rowLengths = [...new Set(kind.endsWith('matrix') ? values.flatMap(({ value }) => (value as unknown[][]).map((row) => row.length)) : [])];
    // Rows that always hold 2 or 3 items are pairs or triples (edges, intervals), not a grid.
    const [minInner, maxInner] = rowLengths.length === 1 && rowLengths[0] <= 3
      ? [rowLengths[0], rowLengths[0]]
      : smallRange(findRange(constraints, `${name}[i].length`), 1, 4);

    const letters = [...new Set(flat.filter(isString).join(''))];
    const lowercaseOnly = letters.length > 0 && letters.every((letter) => /[a-z]/.test(letter));
    specs.push({
      name, kind, min, max, minLength, maxLength, minInner, maxInner,
      alphabet: lowercaseOnly || letters.length === 0 ? 'abc' : letters.slice(0, 12).join(''),
      order: /intervals?$/i.test(name) || /\bsorted\b|\b(?:non-decreasing|ascending|increasing)\b/i.test(about) ? (/descending|non-increasing/i.test(about) ? 'descending' : 'ascending') : 'any',
      distinct: kind !== 'int' && kind !== 'string' && NO_REPEATS.test(about),
      searchTree: kind === 'tree' && SEARCH_TREE.test(`${statement}\n${constraints}`) && !/\bvalid binary search tree/i.test(statement),
      linkedTo: '',
    });
    // `1 <= k <= nums.length`, or two arrays that are both `n` long.
    const spec = specs[specs.length - 1];
    const sized = specs.slice(0, -1).filter((other) => other.kind !== 'int' && other.kind !== 'bool' && other.kind !== 'tree');
    const lengthOf = (item: SampleField | undefined) => (Array.isArray(item?.value) || isString(item?.value) ? item!.value.length : -1);
    spec.linkedTo = sized.find((other) => {
      if (kind === 'int') return new RegExp(`\\b${name}\\b\\s*<=\\s*${other.name}\\.length\\b`).test(constraints.replace(/`/g, ''));
      if (kind === 'bool' || kind === 'tree') return false;
      return new RegExp(`${other.name}\\.length\\s*==\\s*${name}\\.length|==\\s*${other.name}\\.length\\s*==\\s*${name}\\.length`).test(constraints.replace(/`/g, ''))
        && samples.every((sample) => lengthOf(sample.find((item) => item.name === other.name)) === lengthOf(sample[index]));
    })?.name ?? '';
  }
  return specs;
}

/** Explains the first setting that cannot work, or returns null. */
export function validateFields(fields: FieldSpec[]): string | null {
  for (const field of fields) {
    const usesNumbers = field.kind === 'int' || field.kind === 'int-array' || field.kind === 'int-matrix' || field.kind === 'tree';
    const usesLetters = field.kind.startsWith('string');
    const sized = field.kind !== 'int' && field.kind !== 'bool';
    const nested = field.kind === 'string-array' || field.kind.endsWith('matrix');
    const numbers = [field.min, field.max, field.minLength, field.maxLength, field.minInner, field.maxInner];
    if (numbers.some((value) => !Number.isInteger(value))) return `${field.name}: every limit must be a whole number.`;
    if (usesNumbers && field.min > field.max) return `${field.name}: the smallest value is above the largest.`;
    if (sized && (field.minLength < 0 || field.minLength > field.maxLength)) return `${field.name}: the shortest length is above the longest, or below zero.`;
    if (sized && field.maxLength > 200) return `${field.name}: keep the length at 200 or less.`;
    if (nested && (field.minInner < 0 || field.minInner > field.maxInner || field.maxInner > 50)) return `${field.name}: check the inner length limits (0 to 50).`;
    if (usesLetters && !field.alphabet) return `${field.name}: enter at least one character to use.`;
  }
  return null;
}

const pick = (random: Random, min: number, max: number) => min + Math.floor(random() * (max - min + 1));

function word(field: FieldSpec, length: number, random: Random): string {
  const letters = [...field.alphabet];
  return Array.from({ length }, () => letters[pick(random, 0, letters.length - 1)]).join('');
}

function collect<T>(length: number, distinct: boolean, make: () => T): T[] {
  if (!distinct) return Array.from({ length }, make);
  const unique = new Set<T>();
  // Stops early when the range holds too few different values.
  for (let attempts = 0; unique.size < length && attempts < length * 50; attempts += 1) unique.add(make());
  return [...unique];
}

function ordered<T extends number | string>(items: T[], order: ArrayOrder): T[] {
  if (order === 'any') return items;
  const sorted = [...items].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return order === 'ascending' ? sorted : sorted.reverse();
}

interface TreeNode { value: number; left?: TreeNode; right?: TreeNode }

function tree(field: FieldSpec, size: number, random: Random): Array<number | null> {
  const values = collect(size, field.distinct || field.searchTree, () => pick(random, field.min, field.max));
  if (values.length === 0) return [];
  const root: TreeNode = { value: values[0] };
  for (const value of values.slice(1)) {
    let node = root;
    for (;;) {
      const side: 'left' | 'right' = (field.searchTree ? value < node.value : random() < 0.5) ? 'left' : 'right';
      const child = node[side];
      if (!child) { node[side] = { value }; break; }
      node = child;
    }
  }
  const output: Array<number | null> = [];
  const queue: Array<TreeNode | undefined> = [root];
  while (queue.length > 0) {
    const node = queue.shift();
    output.push(node ? node.value : null);
    if (node) queue.push(node.left, node.right);
  }
  while (output[output.length - 1] === null) output.pop();
  return output;
}

/**
 * Builds one input. `growth` runs from 0 to 1 and scales the sizes, so the first tests are
 * tiny and the first failure found is usually short enough to trace by hand.
 */
export function generateInput(fields: FieldSpec[], growth: number, random: Random = Math.random): string {
  const lengths = new Map<string, number>();
  const parts = fields.map((field) => {
    const scale = (min: number, max: number) => pick(random, min, Math.max(min, Math.round(min + (max - min) * Math.min(1, Math.max(0, growth)))));
    const linkedLength = field.linkedTo ? lengths.get(field.linkedTo) : undefined;
    const length = linkedLength ?? scale(field.minLength, field.maxLength);
    let value: unknown;
    switch (field.kind) {
      case 'int': {
        const max = linkedLength === undefined ? field.max : Math.min(field.max, linkedLength);
        value = pick(random, Math.min(field.min, max), max);
        break;
      }
      case 'bool': value = random() < 0.5; break;
      case 'string': value = word(field, length, random); break;
      case 'int-array': value = ordered(collect(length, field.distinct, () => pick(random, field.min, field.max)), field.order); break;
      case 'string-array': value = ordered(collect(length, field.distinct, () => word(field, scale(field.minInner, field.maxInner), random)), field.order); break;
      case 'int-matrix':
      case 'string-matrix': {
        const columns = scale(field.minInner, field.maxInner);
        value = Array.from({ length }, () => (field.kind === 'int-matrix'
          ? ordered(collect(columns, field.distinct, () => pick(random, field.min, field.max)), field.order)
          : Array.from({ length: columns }, () => word(field, 1, random))));
        break;
      }
      case 'tree': value = tree(field, length, random); break;
    }
    if (Array.isArray(value) || typeof value === 'string') lengths.set(field.name, value.length);
    return `${field.name} = ${JSON.stringify(value)}`;
  });
  return parts.join(', ');
}

/** `any` for values whose shape says too little, such as an empty list. */
const broadKind = (value: unknown) => (Array.isArray(value) ? 'a list' : isString(value) ? 'text in "quotes"' : typeof value === 'boolean' ? 'true or false' : typeof value === 'number' ? 'a number' : 'any');

/**
 * Explains why an input typed by hand is not allowed, or returns null. Rules it cannot read are let
 * through, because refusing a valid input is worse than accepting a doubtful one.
 */
export function explainInvalidInput(input: string, sampleInputs: string[], constraints: string): string | null {
  const samples = sampleInputs.map(parseSampleInput).filter((sample): sample is SampleField[] => sample !== null);
  if (samples.length === 0) return null;
  const expected = samples[0];
  const fields = parseSampleInput(input);
  const layout = `Write it like the example: ${sampleInputs.find((sample) => parseSampleInput(sample))}`;
  if (!fields || fields.map((field) => field.name).join() !== expected.map((field) => field.name).join()) return layout;

  const plain = constraints.replace(/[`*]/g, '');
  for (const [index, { name, value }] of fields.entries()) {
    const wanted = broadKind(expected[index].value);
    if (wanted !== 'any' && broadKind(value) !== wanted) return `${name} should be ${wanted}. ${layout}`;

    const check = (range: [number, number] | null, actual: number, label: string) =>
      (range && (actual < range[0] || actual > range[1]) ? `The constraints need ${label} to be ${range[1] === Infinity ? `at least ${range[0]}` : `between ${range[0]} and ${range[1]}`}.` : null);
    const about = plain.split('\n').filter((line) => new RegExp(`\\b${name}\\b`).test(line)).join('\n');
    if (typeof value === 'number') {
      const problem = check(findRange(constraints, name), value, name);
      if (problem) return problem;
      const limit = plain.match(new RegExp(`\\b${name}\\b\\s*<=\\s*(\\w+)\\.length`))?.[1];
      const sized = fields.find((field) => field.name === limit)?.value;
      if ((Array.isArray(sized) || isString(sized)) && value > sized.length) return `The constraints need ${name} to be at most the length of ${limit}.`;
    }
    if (!Array.isArray(value) && !isString(value)) continue;
    const isTree = value.includes(null as never);
    const lengthProblem = isTree ? null : check(findRange(constraints, `${name}.length`), value.length, `the length of ${name}`);
    if (lengthProblem) return lengthProblem;
    if (!Array.isArray(value)) continue;
    const numbers = value.flat(2).filter(isInt);
    const range = findRange(constraints, `${name}[i]`) ?? findRange(constraints, `${name}[i][j]`);
    for (const number of numbers) {
      const problem = check(range, number, `every value in ${name}`);
      if (problem) return problem;
    }
    if (value.every(isInt)) {
      if (NO_REPEATS.test(about) && new Set(value).size < value.length) return `The constraints say the values in ${name} are all different.`;
      const ascending = /\b(?:sorted|non-decreasing)\b/i.test(about) && !/rotated|non-increasing|descending/i.test(about);
      if (ascending && value.some((item, at) => at > 0 && item < (value as number[])[at - 1])) return `The constraints say ${name} is sorted.`;
    }
  }
  return null;
}
