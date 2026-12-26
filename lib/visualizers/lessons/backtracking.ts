import { treeLayout } from '../layout';
import { aux, DIRS, graph, grid, lesson, plural, range, show, type Trace } from '../trace';
import type { AuxRow } from '../types';

/** A search tree that grows as the recursion runs. */
class SearchTree {
  readonly labels: string[] = [];
  readonly children: number[][] = [];
  private edges: [number, number][] = [];
  private done: number[] = [];
  private dead: number[] = [];
  private path: number[] = [];

  constructor(private t: Trace) {}

  enter(label: string) {
    const id = this.labels.length;
    this.labels.push(label);
    this.children.push([]);
    const parent = this.path[this.path.length - 1];
    if (parent !== undefined) {
      this.children[parent].push(id);
      this.edges.push([parent, id]);
    }
    this.path.push(id);
    return id;
  }

  leave() {
    this.path.pop();
  }

  solved(id: number) {
    this.done.push(id);
  }

  failed(id: number) {
    this.dead.push(id);
  }

  step(line: number, phase: string, text: string, rows: AuxRow[], state: Record<string, string | number | boolean>) {
    const path = new Set(this.path);
    this.t.step(line, phase, text, graph(this.labels, this.edges, {
      active: this.path,
      done: this.done.filter((i) => !path.has(i)),
      dim: this.dead.filter((i) => !path.has(i)),
      activeEdges: this.edges.flatMap(([a, b], i) => (path.has(a) && path.has(b) ? [i] : [])),
      aux: rows,
    }), state);
  }

  /** Positions come from the finished tree, so nodes never move as it grows. */
  finish() {
    const layout = treeLayout(this.children);
    for (const frame of this.t.frames) frame.layout = layout.slice(0, frame.nodes!.length);
  }
}

const generateParentheses = lesson({
  slug: 'generate-parentheses',
  focus: 'Add "(" while any are left, and add ")" only when it closes something',
  code: ['search(path, open, close):', '  if len(path) == 2n: save path; return', '  if open < n: search(path + "(", open + 1, close)', '  if close < open: search(path + ")", open, close + 1)', 'return saved'],
  time: 'O(Catalan(n) · n)', space: 'O(n)',
  sample: 3,
  inputText: 'n = 3',
  outputText: (r: string[]) => show(r),
  trace(t, n): string[] {
    const tree = new SearchTree(t);
    const saved: string[] = [];
    const search = (path: string, open: number, close: number) => {
      const id = tree.enter(path ? path[path.length - 1] : 'start');
      if (path.length === 2 * n) {
        saved.push(path);
        tree.solved(id);
        tree.step(2, `save ${path}`, `${path} uses all ${plural(n, 'pair')}. Save it and go back to the last open choice.`, [aux('path', [path]), aux('saved', saved, [saved.length - 1])], { open, close, saved: saved.length });
      } else {
        const text = !path ? `Start with nothing. Each level of the tree adds one bracket.` : path[path.length - 1] === '(' ? `Add "(": ${open} of ${n} are now open.` : `Add ")": allowed because it closes an open bracket. ${close} closed, ${open} opened.`;
        tree.step(!path ? 1 : path[path.length - 1] === '(' ? 3 : 4, path || 'start', text, [aux('path', path ? [path] : []), aux('saved', saved)], { open, close, saved: saved.length });
        if (open < n) search(`${path}(`, open + 1, close);
        if (close < open) search(`${path})`, open, close + 1);
      }
      tree.leave();
    };
    search('', 0, 0);
    tree.step(5, `${saved.length} saved`, `Every branch is finished: ${plural(saved.length, 'valid string')}.`, [aux('saved', saved)], { n, saved: saved.length });
    tree.finish();
    return saved;
  },
});

const palindromePartitioning = lesson({
  slug: 'palindrome-partitioning',
  focus: 'Cut off a palindrome from the front, then solve the rest the same way',
  code: ['search(start, path):', '  if start == n: save path; return', '  for end from start + 1 to n:', '    if s[start:end] is a palindrome:', '      search(end, path + [s[start:end]])', 'return saved'],
  time: 'O(n · 2ⁿ)', space: 'O(n)',
  sample: 'aabb',
  inputText: 's = "aabb"',
  outputText: (r: string[][]) => show(r),
  trace(t, s): string[][] {
    const tree = new SearchTree(t);
    const saved: string[][] = [];
    const rows = (path: string[]) => [aux('pieces', path), aux('saved', saved.map((p) => p.join(' | ')))];
    const search = (start: number, path: string[]) => {
      const id = tree.enter(path.length ? path[path.length - 1] : 'start');
      const rest = s.slice(start);
      if (start === s.length) {
        saved.push(path);
        tree.solved(id);
        tree.step(2, `save ${path.join(' | ')}`, `The whole text is used up, and every piece is a palindrome. Save ${show(path)}.`, rows(path), { start, saved: saved.length });
      } else {
        const ends = range(start + 1, s.length + 1);
        const isPal = (end: number) => { const x = s.slice(start, end); return x === [...x].reverse().join(''); };
        const good = ends.filter(isPal).map((e) => show(s.slice(start, e)));
        const bad = ends.filter((e) => !isPal(e)).map((e) => show(s.slice(start, e)));
        tree.step(path.length ? 5 : 1, path.length ? `cut ${show(path[path.length - 1])}` : 'start', `${show(rest)} is left. Palindromes at its front: ${good.join(', ')}.${bad.length ? ` Not palindromes: ${bad.join(', ')}.` : ''}`, rows(path), { start, rest, saved: saved.length });
        for (const end of ends) if (isPal(end)) search(end, [...path, s.slice(start, end)]);
      }
      tree.leave();
    };
    search(0, []);
    tree.step(6, `${saved.length} saved`, `Every cut has been tried: ${plural(saved.length, 'partition')}.`, rows([]), { saved: saved.length });
    tree.finish();
    return saved;
  },
});

const combinationSum = lesson({
  slug: 'combination-sum',
  focus: 'Never go back to an earlier candidate, so each combination appears in only one order',
  code: ['search(start, remaining, path):', '  if remaining == 0: save path; return', '  for i from start while candidates[i] <= remaining:', '    search(i, remaining - candidates[i], path + [candidates[i]])', 'return saved'],
  time: 'O(size of the search tree)', space: 'O(target / smallest candidate)',
  sample: { candidates: [2, 3, 6, 7], target: 7 },
  inputText: 'candidates = [2, 3, 6, 7], target = 7',
  outputText: (r: number[][]) => show(r),
  trace(t, { candidates, target }): number[][] {
    candidates.sort((a, b) => a - b);
    const tree = new SearchTree(t);
    const saved: number[][] = [];
    const rows = (path: number[]) => [aux('path', path), aux('saved', saved.map(show))];
    const search = (start: number, remaining: number, path: number[]) => {
      const last = path[path.length - 1];
      const id = tree.enter(last === undefined ? 'start' : `+${last}`);
      const choices = candidates.slice(start).filter((c) => c <= remaining);
      if (remaining === 0) {
        saved.push(path);
        tree.solved(id);
        tree.step(2, `save ${show(path)}`, `${path.join(' + ') || '0'} = ${target}. Save it.`, rows(path), { remaining, saved: saved.length });
      } else if (!choices.length) {
        tree.failed(id);
        tree.step(3, 'dead end', `${remaining} is left, but the smallest candidate still allowed is ${candidates[start] ?? 'none'}. Go back.`, rows(path), { remaining, saved: saved.length });
      } else {
        tree.step(last === undefined ? 1 : 4, last === undefined ? `target ${target}` : `add ${last}`, `${remaining} is left. Candidates that fit from here on: ${choices.join(', ')}.`, rows(path), { remaining, saved: saved.length });
        candidates.forEach((c, i) => { if (i >= start && c <= remaining) search(i, remaining - c, [...path, c]); });
      }
      tree.leave();
    };
    search(0, target, []);
    tree.step(5, `${saved.length} saved`, `Every branch is finished: ${plural(saved.length, 'combination')}.`, rows([]), { target, saved: saved.length });
    tree.finish();
    return saved;
  },
});

const subsets = lesson({
  slug: 'subsets',
  focus: 'For every value, one branch leaves it out and one puts it in',
  code: ['search(i, path):', '  if i == n: save path; return', '  search(i + 1, path)              # leave nums[i] out', '  search(i + 1, path + [nums[i]])  # put nums[i] in', 'return saved'],
  time: 'O(n · 2ⁿ)', space: 'O(n)',
  sample: [1, 2, 3],
  inputText: 'nums = [1, 2, 3]',
  outputText: (r: number[][]) => show(r),
  trace(t, nums): number[][] {
    const tree = new SearchTree(t);
    const saved: number[][] = [];
    const rows = (path: number[]) => [aux('path', path), aux('saved', saved.map(show))];
    const search = (i: number, path: number[], took: boolean | null) => {
      const id = tree.enter(took === null ? 'start' : took ? `+${nums[i - 1]}` : `no ${nums[i - 1]}`);
      if (i === nums.length) {
        saved.push(path);
        tree.solved(id);
        tree.step(2, `save ${show(path)}`, `${took === null ? '' : took ? `Put ${nums[i - 1]} in. ` : `Leave ${nums[i - 1]} out. `}Every value has been decided, so save ${show(path)}.`, rows(path), { i, saved: saved.length });
      } else {
        tree.step(took === null ? 1 : took ? 4 : 3, took === null ? 'start' : took ? `take ${nums[i - 1]}` : `skip ${nums[i - 1]}`, `${took === null ? 'Start with an empty path.' : took ? `Put ${nums[i - 1]} in.` : `Leave ${nums[i - 1]} out.`} Next decide about ${nums[i]}.`, rows(path), { i, saved: saved.length });
        search(i + 1, path, false);
        search(i + 1, [...path, nums[i]], true);
      }
      tree.leave();
    };
    search(0, [], null);
    tree.step(5, `${saved.length} subsets`, `${plural(nums.length, 'value')}, two choices each: ${saved.length} subsets.`, rows([]), { saved: saved.length });
    tree.finish();
    return saved;
  },
});

const permutations = lesson({
  slug: 'permutations',
  focus: 'Fill one position at a time with any value not used yet',
  code: ['search(path):', '  if len(path) == n: save path; return', '  for value in nums:', '    if value is not used: use it; search(path + [value]); free it', 'return saved'],
  time: 'O(n · n!)', space: 'O(n)',
  sample: [1, 2, 3],
  inputText: 'nums = [1, 2, 3]',
  outputText: (r: number[][]) => show(r),
  trace(t, nums): number[][] {
    const tree = new SearchTree(t);
    const saved: number[][] = [];
    const rows = (path: number[]) => [aux('path', path), aux('saved', saved.map(show))];
    const search = (path: number[]) => {
      const last = path[path.length - 1];
      const id = tree.enter(last === undefined ? 'start' : String(last));
      const left = nums.filter((x) => !path.includes(x));
      if (!left.length) {
        saved.push(path);
        tree.solved(id);
        tree.step(2, `save ${show(path)}`, `All positions are filled. Save ${show(path)}, then go back and free ${last ?? 'nothing'}.`, rows(path), { filled: path.length, saved: saved.length });
      } else {
        tree.step(last === undefined ? 1 : 4, last === undefined ? 'start' : `use ${last}`, `${last === undefined ? 'No position is filled.' : `Put ${last} in position ${path.length - 1}.`} Values still free: ${left.join(', ')}.`, rows(path), { filled: path.length, saved: saved.length });
        for (const value of left) search([...path, value]);
      }
      tree.leave();
    };
    search([]);
    tree.step(5, `${saved.length} saved`, `Every order has been built: ${plural(saved.length, 'permutation')}.`, rows([]), { saved: saved.length });
    tree.finish();
    return saved;
  },
});

const nQueens = lesson({
  slug: 'n-queens',
  focus: 'Place one queen per row; if a row has no safe square, move the queen in the row above',
  code: ['search(row):', '  if row == n: save board; return', '  for col in range(n):', '    if col and both diagonals are free:', '      place queen; search(row + 1); remove queen', 'return saved'],
  time: 'O(n!)', space: 'O(n)',
  sample: 4,
  inputText: 'n = 4',
  outputText: (r: string[][]) => `${plural(r.length, 'board')}: ${r.map((b) => b.join(' / ')).join('  and  ')}`,
  trace(t, n): string[][] {
    const queens: number[] = [];
    const saved: string[][] = [];
    const attacked = (row: number, col: number) => queens.some((c, r) => c === col || Math.abs(c - col) === row - r);
    const safe = (row: number) => range(0, n).filter((col) => !attacked(row, col));
    const cells = () => range(0, n).map((r) => range(0, n).map((c) => (queens[r] === c ? 'Q' : r >= queens.length && attacked(r, c) ? '×' : '')));
    const flat = () => queens.map((c, r) => r * n + c);
    const view = (active: number[], dim: number[] = []) => grid(cells(), { active, dim, done: flat().filter((i) => !active.includes(i)), rowLabels: range(0, n).map(String), colLabels: range(0, n).map(String), aux: [aux('saved (queen column in each row)', saved.map((b) => b.map((row) => row.indexOf('Q')).join(' ')))] });
    t.step(1, 'empty board', `Place ${n} queens so that none attacks another. × marks a square that is under attack.`, view([]), { row: 0, saved: 0 });
    const search = (row: number) => {
      if (row === n) {
        saved.push(queens.map((c) => '.'.repeat(c) + 'Q' + '.'.repeat(n - c - 1)));
        t.step(2, `save board ${saved.length}`, `All ${n} rows have a queen. Save this board, then keep searching for more.`, view(flat()), { row, saved: saved.length });
        return;
      }
      const options = safe(row);
      if (!options.length) {
        t.step(3, `row ${row} is stuck`, `Every square in row ${row} is under attack. Go back and move the queen in row ${row - 1}.`, view([], range(row * n, row * n + n)), { row, saved: saved.length });
        return;
      }
      for (const col of options) {
        queens.push(col);
        t.step(5, `(${row}, ${col})`, `Column ${col} is free in row ${row}, and so are its diagonals. Place a queen there.`, view([row * n + col]), { row, col, saved: saved.length });
        search(row + 1);
        queens.pop();
      }
    };
    search(0);
    t.step(6, `${saved.length} saved`, `Every option has been tried: ${plural(saved.length, 'board')}.`, view([]), { n, saved: saved.length });
    return saved;
  },
});

const wordSearch = lesson({
  slug: 'word-search',
  focus: 'Follow matching neighbours, never reuse a cell on the current path, and step back when stuck',
  code: ['for each cell: if search(cell, 0): return true', 'search(cell, k):', '  if cell is outside, used, or != word[k]: return false', '  if k is the last letter: return true', '  mark cell as used', '  if search(any neighbour, k + 1): return true', '  unmark cell; return false', 'return false'],
  time: 'O(m · n · 3ᴸ)', space: 'O(L) for a word of length L',
  sample: { board: ['ABCE', 'SFCS', 'ADEE'], word: 'ABCCED' },
  inputText: 'board = ["ABCE", "SFCS", "ADEE"], word = "ABCCED"',
  outputText: (r: boolean) => String(r),
  trace(t, { board, word }): boolean {
    const rows = board.length;
    const cols = board[0].length;
    const cells = board.map((r) => [...r]);
    const path: number[] = [];
    const view = (active: number[], dim: number[] = []) => grid(cells, { active, dim, done: path.filter((i) => !active.includes(i)), aux: [aux('word', [...word], path.length ? [path.length - 1] : [])] });
    const at = (i: number) => `(${Math.floor(i / cols)}, ${i % cols})`;
    t.step(1, `find ${word}`, `Look for "${word[0]}" and try to spell the word from there.`, view([]), { matched: 0 });
    const search = (r: number, c: number, k: number): boolean => {
      if (r < 0 || c < 0 || r >= rows || c >= cols || path.includes(r * cols + c) || cells[r][c] !== word[k]) return false;
      const i = r * cols + c;
      path.push(i);
      if (k === word.length - 1) {
        t.step(4, `"${word[k]}" completes it`, `"${word[k]}" at ${at(i)} is the last letter. The word is found.`, view([...path]), { matched: k + 1, answer: true });
        return true;
      }
      t.step(5, `"${word[k]}" at ${at(i)}`, `Letter ${k + 1} matches at ${at(i)}. Mark the cell as used and look for "${word[k + 1]}" next to it.`, view([i]), { matched: k + 1, next: word[k + 1] });
      for (const [dr, dc] of DIRS) if (search(r + dr, c + dc, k + 1)) return true;
      path.pop();
      t.step(7, `back from ${at(i)}`, `No unused neighbour of ${at(i)} continues the word with "${word[k + 1]}". Unmark it and step back.`, view([], [i]), { matched: k });
      return false;
    };
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) if (search(r, c, 0)) return true;
    t.step(8, 'not found', `No starting cell can spell "${word}".`, view([]), { answer: false });
    return false;
  },
});

export const backtrackingLessons = [generateParentheses, palindromePartitioning, combinationSum, subsets, permutations, nQueens, wordSearch];
