import { checkAnswer, hasChecker } from './judge/checkers';

/**
 * Competitive-programming output comparison ignores line endings and harmless
 * whitespace around common collection punctuation while preserving word
 * boundaries in textual answers.
 */
export function normalizeOutput(value: string): string {
  // One pass over each run of whitespace: programs can print megabytes of blanks.
  const normalized = value.trim().replace(/\s+/g, (blank, offset: number, text: string) => {
    if (',[{'.includes(text[offset - 1]) || ',]}'.includes(text[offset + blank.length])) return '';
    const lastLine = blank.lastIndexOf('\n') + 1;
    return blank.slice(0, lastLine).replace(/[^\n]/g, '') + blank.slice(lastLine);
  });
  const tokens = collectionTokens(normalized);
  const numericCollection = tokens?.every((token) => /^[-+]?\d+(?:\.\d+)?$/.test(token));
  if (tokens && (/[\[\]{},]/.test(normalized) || numericCollection)) {
    return `[${tokens.join(',')}]`;
  }
  return normalized;
}

function collectionTokens(value: string): string[] | null {
  const trimmed = value.trim();
  if (!trimmed || !(/[\[\]{},]/.test(trimmed) || /\s/.test(trimmed))) return null;
  const tokens = trimmed
    .replace(/[\[\]{},]/g, ' ')
    .replace(/"/g, '')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => /^[-+]?\d+(?:\.\d+)?$/.test(token) || /^[A-Za-z_.-]+$/.test(token))
    ? tokens
    : null;
}

export interface ComparisonProblem {
  slug: string;
  statement: string;
}

/** Problems whose inner groups (triplets, subsets, anagram groups) are also unordered. */
const UNORDERED_GROUPS = new Set([
  '3sum', '4sum', 'group-anagrams', 'subsets', 'subsets-ii', 'combinations', 'combination-sum', 'combination-sum-ii', 'combination-sum-iii',
]);

/** Accepts results in any order where the problem statement allows it. */
const UNORDERED_RESULTS = new Set([
  'two-sum', 'concatenated-words', 'pacific-atlantic-water-flow', 'word-search-ii', 'find-all-duplicates-in-an-array',
  'majority-element-ii', 'expression-add-operators', 'word-ladder-ii', 'find-duplicate-subtrees', 'permutations', 'permutations-ii',
]);

function allowsAnyOrder(problem?: ComparisonProblem): boolean {
  if (!problem) return false;
  return UNORDERED_GROUPS.has(problem.slug) || UNORDERED_RESULTS.has(problem.slug) ||
    /\b(?:in any order|order of the (?:output|answer|result)[^.]*(?:does not|doesn't) matter)/i.test(problem.statement);
}

function parseJson(value: string): { value: unknown } | null {
  try {
    return { value: JSON.parse(value) };
  } catch {
    return null;
  }
}

function deepEqual(actual: unknown, expected: unknown): boolean {
  if (typeof actual === 'number' && typeof expected === 'number') {
    if (Number.isInteger(actual) && Number.isInteger(expected)) return actual === expected;
    return Math.abs(actual - expected) <= 1e-5 * Math.max(1, Math.abs(expected));
  }
  if (Array.isArray(actual) && Array.isArray(expected)) {
    return actual.length === expected.length && actual.every((item, index) => deepEqual(item, expected[index]));
  }
  return actual === expected;
}

function sortBySerialization(items: unknown[]): unknown[] {
  return [...items].sort((a, b) => {
    const left = JSON.stringify(a);
    const right = JSON.stringify(b);
    return left < right ? -1 : left > right ? 1 : 0;
  });
}

/** The values of a level-order tree from left to right, or null if the tree is not height-balanced. */
function balancedInorder(tree: unknown[]): unknown[] | null {
  interface Node { value: unknown; left?: Node; right?: Node }
  if (!tree.length || tree[0] === null) return [];
  const top: Node = { value: tree[0] };
  const queue = [top];
  for (let i = 1, parent = 0; i < tree.length && parent < queue.length; parent += 1) {
    for (const side of ['left', 'right'] as const) {
      const value = tree[i++] ?? null;
      if (value !== null) queue.push(queue[parent][side] = { value });
    }
  }
  const values: unknown[] = [];
  const height = (node?: Node): number => {
    if (!node) return 0;
    const left = height(node.left);
    values.push(node.value);
    const right = height(node.right);
    return left < 0 || right < 0 || Math.abs(left - right) > 1 ? -1 : 1 + Math.max(left, right);
  };
  return height(top) < 0 ? null : values;
}

/** Whether the question accepts more than one way of writing the answer, so that it cannot be stored as a digest. */
export function severalRightAnswers(problem: ComparisonProblem): boolean {
  return allowsAnyOrder(problem) || hasChecker(problem.slug) || Object.hasOwn(LIST_CHECKS, problem.slug) || Object.hasOwn(STRING_CHECKS, problem.slug) ||
    ['remove-element', 'split-linked-list-in-parts'].includes(problem.slug);
}

const sameItems = (a: unknown[], b: unknown[]) => a.length === b.length && deepEqual(sortBySerialization(a), sortBySerialization(b));
const gapCount = (items: number[]) => new Set(items.slice(1).map((item, i) => Math.abs(item - items[i]))).size;
const singleBit = (value: number) => value > 0 && (value & (value - 1)) === 0;
const balancedTree = (actual: unknown[], expected: unknown[]) => {
  const values = balancedInorder(actual);
  return values !== null && deepEqual(values, balancedInorder(expected));
};

/** Questions that accept several different lists. A list is right if it has the property asked for, judged by the one known answer. */
const LIST_CHECKS: Record<string, (actual: number[], expected: number[]) => boolean> = {
  'beautiful-arrangement-ii': (actual, expected) => sameItems(actual, expected) && gapCount(actual) === gapCount(expected),
  'wiggle-sort-ii': (actual, expected) => sameItems(actual, expected) &&
    actual.every((item, i) => i === 0 || (i % 2 ? item > actual[i - 1] : item < actual[i - 1])),
  'gray-code': (actual, expected) => actual[0] === 0 && sameItems(actual, expected) &&
    actual.every((item, i) => singleBit(item ^ actual[(i + 1) % actual.length])),
  'convert-sorted-array-to-binary-search-tree': balancedTree,
  'convert-sorted-list-to-binary-search-tree': balancedTree,
};

/** The same for questions whose answer is a string. */
const STRING_CHECKS: Record<string, (actual: string, expected: string) => boolean> = {
  'reorganize-string': (actual, expected) => sameItems([...actual], [...expected]) && !/(.)\1/.test(actual),
  'cracking-the-safe': (actual, expected) => {
    const digits = new Set(expected);
    if (actual.length !== expected.length || [...actual].some((digit) => !digits.has(digit))) return false;
    const n = [1, 2, 3, 4].find((size) => digits.size ** size + size - 1 === expected.length);
    if (!n) return false;
    return new Set(Array.from({ length: actual.length - n + 1 }, (_item, i) => actual.slice(i, i + n))).size === digits.size ** n;
  },
};

/**
 * Compares a program's output with the expected answer, structurally when both are JSON values.
 * With the test's input, questions with many or random answers are judged by the input instead.
 */
export function outputsEquivalent(actual: string, expected: string, problem?: ComparisonProblem, input?: string): boolean {
  const actualJson = parseJson(actual.trim());
  const expectedJson = parseJson(expected.trim());
  const checked = problem && input !== undefined
    ? checkAnswer(problem.slug, input, actualJson ? actualJson.value : actual.trim(), expectedJson?.value)
    : null;
  if (checked !== null) return checked;
  if (problem && Object.hasOwn(LIST_CHECKS, problem.slug) && Array.isArray(actualJson?.value) && Array.isArray(expectedJson?.value)) {
    return LIST_CHECKS[problem.slug](actualJson.value, expectedJson.value);
  }
  if (problem && Object.hasOwn(STRING_CHECKS, problem.slug)) {
    // Digits printed without quotes are read from the raw text, which keeps a leading zero.
    const text = (parsed: { value: unknown } | null, raw: string) => (typeof parsed?.value === 'string' ? parsed.value : raw.trim());
    return STRING_CHECKS[problem.slug](text(actualJson, actual), text(expectedJson, expected));
  }
  if (problem?.slug === 'split-linked-list-in-parts' && Array.isArray(actualJson?.value) && Array.isArray(expectedJson?.value)) {
    // An empty part is a missing list, which programs print as null.
    const parts = (list: unknown[]) => list.map((part) => part ?? []);
    return deepEqual(parts(actualJson.value), parts(expectedJson.value));
  }
  if (actualJson && expectedJson) {
    if (deepEqual(actualJson.value, expectedJson.value)) return true;
    if (Array.isArray(actualJson.value) && Array.isArray(expectedJson.value)) {
      if (!allowsAnyOrder(problem)) return false;
      const group = (items: unknown[]) => sortBySerialization(
        UNORDERED_GROUPS.has(problem!.slug) ? items.map((item) => (Array.isArray(item) ? sortBySerialization(item) : item)) : items,
      );
      return deepEqual(group(actualJson.value), group(expectedJson.value));
    }
  }
  if (problem?.slug === 'remove-element') {
    const sorted = (value: string) => value.replace(/\[([^[\]]*)\]/, (_match, items: string) => `[${items.split(',').map((item) => item.trim()).sort().join(',')}]`);
    if (sorted(actual.trim()) === sorted(expected.trim())) return true;
  }
  // Programs that print a bare string still match a quoted expected value.
  const unquote = (parsed: { value: unknown } | null, raw: string) => (typeof parsed?.value === 'string' ? parsed.value : raw);
  const actualText = unquote(actualJson, actual);
  const expectedText = unquote(expectedJson, expected);
  if (actualText === expectedText) return true;

  const normalizedActual = normalizeOutput(actualText);
  const normalizedExpected = normalizeOutput(expectedText);
  if (normalizedActual === normalizedExpected) return true;

  const actualTokens = collectionTokens(normalizedActual);
  const expectedTokens = collectionTokens(normalizedExpected);
  return Boolean(actualTokens && expectedTokens && actualTokens.join('\u0000') === expectedTokens.join('\u0000'));
}
