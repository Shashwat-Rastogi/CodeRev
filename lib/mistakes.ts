/** Finds the mistakes someone keeps repeating, by comparing their failed code with the code that later passed. */

export type MistakeKind = 'boundary' | 'edge' | 'start' | 'logic' | 'slow' | 'crash' | 'syntax' | 'other';

export const MISTAKES: Record<MistakeKind, { title: string; habit: string }> = {
  boundary: { title: 'Off by one', habit: 'Before you run, try your loop by hand on 1 item and on 2 items. Check the first and the last step.' },
  edge: { title: 'Missed edge cases', habit: 'Before you submit, try the smallest input, repeated values, and negative numbers if they are allowed.' },
  start: { title: 'Wrong starting value', habit: 'Ask what your answer holds before the loop runs once. A best that starts at 0 is wrong when every number is negative.' },
  logic: { title: 'Wrong condition', habit: 'Say each condition out loud, then test one input that should pass it and one that should not.' },
  slow: { title: 'Too slow', habit: 'Read the largest input size first. Around 100,000 items, a loop inside a loop will not finish in time.' },
  crash: { title: 'Crashes while running', habit: 'Before you read an item or a node, check that it exists. Look at the line in the error first.' },
  syntax: { title: 'Does not compile', habit: 'Run the examples once before you submit. It catches these for free.' },
  other: { title: 'Wrong answer, cause not clear', habit: 'Use Break My Code to find a small failing input, then follow it by hand.' },
};

export interface Attempt {
  problemId: string;
  slug: string;
  title: string;
  language: string;
  status: string;
  code: string;
  failedTestCase: string | null;
  createdAt: Date;
}

export interface MistakeExample {
  slug: string;
  title: string;
  /** The line as it failed and as it passed, when a small fix shows the cause. */
  before: string | null;
  after: string | null;
  at: string;
  solved: boolean;
}

export interface MistakeSummary {
  kind: MistakeKind;
  title: string;
  habit: string;
  /** Different problems it happened on. Failing one problem five times counts once. */
  problems: number;
  recent: number;
  examples: MistakeExample[];
}

const MAX_CHANGED_LINES = 4;
const MAX_LINES = 400;
const RECENT_MS = 14 * 24 * 60 * 60 * 1000;

const codeLines = (code: string) => code.split('\n').map((line) => line.trim().replace(/\s+/g, ' ')).filter((line) => line && !/^(?:#(?!include)|\/\/)/.test(line));

/** Lines only in the first and only in the second program. Null when they differ too much to say why. */
export function smallFix(failed: string, passed: string): { removed: string[]; added: string[] } | null {
  const before = codeLines(failed);
  const after = codeLines(passed);
  if (before.length > MAX_LINES || after.length > MAX_LINES) return null;
  const left = new Map<string, number>();
  for (const line of before) left.set(line, (left.get(line) ?? 0) + 1);
  const added: string[] = [];
  for (const line of after) {
    const count = left.get(line) ?? 0;
    if (count > 0) left.set(line, count - 1);
    else added.push(line);
  }
  const removed = [...left].flatMap(([line, count]) => Array<string>(count).fill(line));
  const size = Math.max(removed.length, added.length);
  return size === 0 || size > MAX_CHANGED_LINES ? null : { removed, added };
}

const tokens = (line: string) => line.match(/[A-Za-z_]\w*|\d+(?:\.\d+)?|<=|>=|==|!=|&&|\|\||\S/g) ?? [];

/** What one edited line says about the mistake, or null when it could mean anything. */
function kindOfEdit(before: string, after: string): MistakeKind | null {
  const a = tokens(before);
  const b = tokens(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  const from = a.slice(start, a.length - end).join(' ');
  const to = b.slice(start, b.length - end).join(' ');
  if (from === to) return null;
  if (/^(?:<|>|<=|>=)$/.test(from) && /^(?:<|>|<=|>=)$/.test(to)) return from[0] === to[0] ? 'boundary' : 'logic';
  if (/^(?:[+-] 1)?$/.test(from) && /^(?:[+-] 1)?$/.test(to)) return 'boundary';
  if (/^(?:&&|\|\||and|or|==|!=|not)?$/.test(from) && /^(?:&&|\|\||and|or|==|!=|not)?$/.test(to)) return 'logic';
  if (start > 0 && a[start - 1] === '=' && a.length - end - start === 1 && /^-?\d+$/.test(from)) return 'start';
  return null;
}

const GUARD = /^(?:}?\s*else\s+)?if\b.*(?:\bnot\b|!|== ?0|<= ?[01]\b|< ?[12]\b|== ?1\b|null|None|nil|empty|size\(\)|len\(|\.length)/;

export function kindOfFix(fix: { removed: string[]; added: string[] }): { kind: MistakeKind; before: string | null; after: string } | null {
  for (const [index, after] of fix.added.entries()) {
    const before = fix.removed[index];
    if (before === undefined) continue;
    const kind = kindOfEdit(before, after);
    if (kind) return { kind, before, after };
  }
  const guard = fix.added.length > fix.removed.length ? fix.added.find((line) => GUARD.test(line)) : undefined;
  return guard ? { kind: 'edge', before: null, after: guard } : null;
}

function kindOfVerdict(attempt: Attempt): MistakeKind {
  if (attempt.status === 'Compilation Error') return 'syntax';
  if (/^(?:TLE|MLE)$|Limit Exceeded/.test(attempt.status)) return 'slow';
  if (attempt.status === 'Runtime Error') return 'crash';
  try {
    const failed = JSON.parse(attempt.failedTestCase ?? 'null') as { expectedOutput?: string; actualOutput?: string } | null;
    const whole = /^-?\d+$/;
    const expected = failed?.expectedOutput?.trim() ?? '';
    const actual = failed?.actualOutput?.trim() ?? '';
    if (whole.test(expected) && whole.test(actual) && Math.abs(Number(expected) - Number(actual)) === 1) return 'boundary';
  } catch { /* Old rows can hold plain text. */ }
  return 'other';
}

/** `attempts` can be in any order. The worst habit comes first; unclear failures always come last. */
export function summariseMistakes(attempts: Attempt[], now = new Date()): MistakeSummary[] {
  const sorted = [...attempts].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const found = new Map<MistakeKind, Map<string, MistakeExample>>();
  sorted.forEach((attempt, index) => {
    if (attempt.status === 'Accepted') return;
    const later = sorted.slice(index + 1).filter((other) => other.problemId === attempt.problemId && other.status === 'Accepted');
    const fixed = later.find((other) => other.language === attempt.language);
    // Compiling and speed are plain from the verdict. For the rest, the fix says more than the failure.
    const byVerdict = kindOfVerdict(attempt);
    const fix = fixed && byVerdict !== 'syntax' && byVerdict !== 'slow' ? smallFix(attempt.code, fixed.code) : null;
    const cause = fix && kindOfFix(fix);
    const kind = cause?.kind ?? byVerdict;
    const examples = found.get(kind) ?? new Map<string, MistakeExample>();
    // The latest attempt on a problem replaces earlier ones, unless it explains less.
    const known = examples.get(attempt.problemId);
    examples.set(attempt.problemId, {
      slug: attempt.slug,
      title: attempt.title,
      before: cause?.before ?? known?.before ?? null,
      after: cause?.after ?? known?.after ?? null,
      at: attempt.createdAt.toISOString(),
      solved: later.length > 0,
    });
    found.set(kind, examples);
  });

  return [...found].map(([kind, examples]) => {
    const list = [...examples.values()].sort((a, b) => b.at.localeCompare(a.at));
    return {
      kind,
      ...MISTAKES[kind],
      problems: list.length,
      recent: list.filter((example) => now.getTime() - Date.parse(example.at) < RECENT_MS).length,
      examples: list.slice(0, 5),
    };
  }).sort((a, b) => Number(a.kind === 'other') - Number(b.kind === 'other') || b.problems - a.problems || b.recent - a.recent);
}
