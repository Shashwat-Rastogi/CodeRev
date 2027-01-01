/**
 * Small, believable changes to a program: the kind of slip people make themselves.
 * "Defend Your Code" uses them to break accepted code, and "First wrong step" uses them to repair code.
 */
import { maskSource } from './judge/source';

export type MutationKind = 'boundary' | 'offset' | 'logic' | 'start' | 'extreme' | 'equality' | 'sign' | 'presence' | 'flag';

export interface Mutation {
  kind: MutationKind;
  /** The whole program with the change applied. */
  code: string;
  /** 1-based line of the change. */
  line: number;
  before: string;
  after: string;
}

interface Edit {
  kind: MutationKind;
  start: number;
  end: number;
  text: string;
}

type Language = 'python' | 'c-like';

const MAX_CODE_LENGTH = 20_000;

export function sourceFamily(language: string): Language {
  return /^py/i.test(language.trim()) ? 'python' : 'c-like';
}

/** `<` and `>` also open templates, generics, shifts and arrows, which must be left alone. */
function isComparison(source: string, at: number): boolean {
  const char = source[at];
  const next = source[at + 1];
  const previous = source[at - 1];
  if (next === char || previous === char || previous === '-' || previous === '=' || next === '-') return false;
  if (next === '=') return source[at + 2] !== '>';
  if (previous === ' ' && next === ' ') return true;
  const lineStart = source.lastIndexOf('\n', at) + 1;
  const lineEnd = source.indexOf('\n', at);
  const line = source.slice(lineStart, lineEnd < 0 ? source.length : lineEnd);
  if (/^\s*#/.test(line)) return false;
  return char === '<' ? !/(^|[^-=>])>(?![=>])/.test(line) : !/<(?![=<])/.test(line);
}

function collectEdits(source: string, language: Language): Edit[] {
  const edits: Edit[] = [];
  const add = (kind: MutationKind, start: number, length: number, text: string) => edits.push({ kind, start, end: start + length, text });
  const each = (pattern: RegExp, visit: (match: RegExpMatchArray & { index: number }) => void) => {
    for (const match of source.matchAll(pattern)) visit(match as RegExpMatchArray & { index: number });
  };

  each(/[<>]=?/g, ({ 0: operator, index }) => {
    if (!isComparison(source, index)) return;
    add('boundary', index, operator.length, operator.length === 2 ? operator[0] : `${operator}=`);
  });
  // `i + 1` becomes `i`, only when it follows a value, so signs such as `= -1` stay.
  each(/(?<=[\w\])])(?<!\b(?:return|yield|case|in|and|or|not)) ?([+-]) ?1\b(?![.\w])/g, ({ 0: text, index }) => add('offset', index, text.length, ''));
  if (language === 'python') {
    each(/\b(and|or)\b/g, ({ 0: word, index }) => add('logic', index, word.length, word === 'and' ? 'or' : 'and'));
  } else {
    each(/&&|\|\|/g, ({ 0: operator, index }) => {
      // `int&& x` is a C++ reference, not a condition.
      if (operator === '&&' && /\b(?:auto|int|string|T)\s*$/.test(source.slice(Math.max(0, index - 12), index))) return;
      add('logic', index, 2, operator === '&&' ? '||' : '&&');
    });
  }
  each(/(?<![=!<>+\-*/%&|^])=\s*([01])\b(?![.\w])/g, (match) => {
    add('start', match.index + match[0].length - 1, 1, match[1] === '0' ? '1' : '0');
  });
  each(/\brange\(\s*([01])\s*,/g, (match) => {
    add('start', match.index + match[0].search(/[01]/), 1, match[1] === '0' ? '1' : '0');
  });
  each(/\b(max|min)\s*\(/g, (match) => {
    // Skip a helper being declared, such as `func max(` or `int max(`.
    const before = source.slice(source.lastIndexOf('\n', match.index) + 1, match.index);
    if (/\b(?!return\b|and\b|or\b|not\b|in\b|if\b|else\b)\w+\s+$/.test(before)) return;
    add('extreme', match.index, 3, match[1] === 'max' ? 'min' : 'max');
  });
  each(/[=!]=(?!=)/g, ({ 0: operator, index }) => {
    if (/[=!<>+\-*/%&|^]/.test(source[index - 1] ?? '')) return;
    add('equality', index, 2, operator === '==' ? '!=' : '==');
  });
  each(/[+-]=/g, ({ 0: operator, index }) => add('sign', index, 2, operator === '+=' ? '-=' : '+='));
  return edits;
}

/**
 * Blunter changes, for short solutions that have nothing above to change, such as a hash map
 * lookup. They are kept out of the repairs, which would otherwise have more to try.
 */
function collectBluntEdits(source: string, language: Language): Edit[] {
  const edits: Edit[] = [];
  const add = (kind: MutationKind, start: number, length: number, text: string) => edits.push({ kind, start, end: start + length, text });

  // `target - n` becomes `target + n`. Signs such as `return -x`, steps of 1 and `1e-9` stay.
  for (const match of source.matchAll(/(?<=[\w\])])(?<!\b(?:return|yield|case|in|and|or|not|else|if))(?<!\b\d+e) ?([+-]) ?(?=[\w(])(?!1\b(?![.\w]))/g)) {
    add('sign', match.index + match[0].indexOf(match[1]), 1, match[1] === '+' ? '-' : '+');
  }
  for (const match of source.matchAll(language === 'python' ? /\b(True|False)\b/g : /\b(true|false)\b/g)) {
    const flipped: Record<string, string> = { True: 'False', False: 'True', true: 'false', false: 'true' };
    add('flag', match.index, match[1].length, flipped[match[1]]);
  }
  if (language === 'python') {
    let loopOpen = false;
    for (const match of source.matchAll(/\n|\bfor\b|\bnot in\b|\bin\b|\bnot (?=\w)/g)) {
      const word = match[0];
      if (word === '\n') loopOpen = false;
      else if (word === 'for') loopOpen = true;
      // The `in` of a loop is not a question.
      else if (word === 'in' && loopOpen) loopOpen = false;
      else if (word === 'in') add('presence', match.index, 2, 'not in');
      else if (word === 'not in') add('presence', match.index, 6, 'in');
      else add('presence', match.index, 4, '');
    }
  } else {
    for (const match of source.matchAll(/!(?=[\w(])/g)) add('presence', match.index, 1, '');
    for (const match of source.matchAll(/(?<![\w.!\])])\w+\.(?:has|count|contains|containsKey|includes)\(/g)) add('presence', match.index, 0, '!');
  }
  return edits;
}

/** Repairs that would be odd as sabotage, but fix common beginner bugs. */
function collectRepairs(source: string): Edit[] {
  const edits: Edit[] = [];
  const insert = (kind: MutationKind, at: number, text: string) => edits.push({ kind, start: at, end: at, text });
  // `range(n)` stops too early or too late.
  for (const match of source.matchAll(/\brange\(/g)) {
    let depth = 0;
    for (let i = match.index + 5; i < source.length && source[i] !== '\n'; i += 1) {
      if (source[i] === '(') depth += 1;
      if (source[i] === ')' && --depth === 0) {
        insert('offset', i, ' + 1');
        insert('offset', i, ' - 1');
        break;
      }
    }
  }
  // `left = mid` and `return count` are one off.
  for (const match of source.matchAll(/^[ \t]*(?:return|\w+(?:\[[^\]\n]*\])?[ \t]*=)[ \t]*[\w.[\]()]+[ \t]*$/gm)) {
    const end = match.index + match[0].trimEnd().length;
    insert('offset', end, ' + 1');
    insert('offset', end, ' - 1');
  }
  // A best-so-far that starts at 0 breaks on negative numbers.
  for (const match of source.matchAll(/(?<![=!<>+\-*/%&|^])=[ \t]*(0)[ \t]*$/gm)) {
    const at = match.index + match[0].indexOf('0');
    for (const text of ["float('-inf')", "float('inf')", '-1']) edits.push({ kind: 'start', start: at, end: at + 1, text });
  }
  return edits;
}

function applyEdit(code: string, edit: Edit): Mutation {
  const changed = code.slice(0, edit.start) + edit.text + code.slice(edit.end);
  const line = code.slice(0, edit.start).split('\n').length;
  return {
    kind: edit.kind,
    code: changed,
    line,
    before: code.split('\n')[line - 1].trim(),
    after: changed.split('\n')[line - 1].trim(),
  };
}

/** Every single change this program allows, in source order. */
export function listMutations(code: string, language: string): Mutation[] {
  if (code.length > MAX_CODE_LENGTH) return [];
  const family = sourceFamily(language);
  const source = maskSource(code, family);
  return [...collectEdits(source, family), ...collectBluntEdits(source, family)].map((edit) => applyEdit(code, edit));
}

/** Single changes that might repair a Python program, the likeliest first. */
export function listRepairs(code: string): Mutation[] {
  if (code.length > MAX_CODE_LENGTH) return [];
  const source = maskSource(code, 'python');
  const seen = new Set<string>([code]);
  return [...collectEdits(source, 'python'), ...collectRepairs(source)]
    .map((edit) => applyEdit(code, edit))
    .filter((mutation) => !seen.has(mutation.code) && seen.add(mutation.code));
}

/** Subtle slips first. Swapped signs and flipped equality usually break everything at once. */
const SUBTLE = new Set<MutationKind>(['boundary', 'offset', 'logic', 'start', 'extreme']);

/** Picks candidates in random order, spread over different lines before repeating one. */
export function pickMutations(code: string, language: string, count: number, random: () => number = Math.random): Mutation[] {
  const shuffled = listMutations(code, language)
    .map((mutation) => ({ mutation, order: (SUBTLE.has(mutation.kind) ? 0 : 1) + random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ mutation }) => mutation);
  const lines = new Set<number>();
  const fresh = shuffled.filter((mutation) => !lines.has(mutation.line) && lines.add(mutation.line));
  return [...fresh, ...shuffled.filter((mutation) => !fresh.includes(mutation))].slice(0, count);
}
