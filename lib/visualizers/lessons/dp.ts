import { arr, aux, chars, grid, inf, lesson, plural, range, show } from '../trace';

const climbingStairs = lesson({
  slug: 'climbing-stairs',
  focus: 'The last move was one step or two, so ways(i) = ways(i − 1) + ways(i − 2)',
  code: ['ways[0] = 1; ways[1] = 1', 'for i from 2 to n:', '  ways[i] = ways[i - 1] + ways[i - 2]', 'return ways[n]'],
  time: 'O(n)', space: 'O(n), or O(1) keeping only two values',
  sample: 6,
  inputText: 'n = 6',
  outputText: (r: number) => plural(r, 'way'),
  trace(t, n): number {
    const ways = [1, 1].slice(0, n + 1);
    const view = (active: number[]) => arr(range(0, n + 1).map((i) => ways[i] ?? '·'), { active, done: range(0, ways.length).filter((i) => !active.includes(i)) });
    t.step(1, 'base cases', 'There is one way to stand at the bottom, and one way to reach step 1.', view(range(0, ways.length)), { n });
    for (let i = 2; i <= n; i += 1) {
      ways[i] = ways[i - 1] + ways[i - 2];
      t.step(3, `step ${i}`, `Arrive at step ${i} from step ${i - 1} (${ways[i - 1]} ways) or step ${i - 2} (${ways[i - 2]} ways): ${ways[i - 1]} + ${ways[i - 2]} = ${ways[i]}.`, view([i - 2, i - 1, i]), { i, 'ways[i]': ways[i] });
    }
    t.step(4, `ways = ${ways[n]}`, `There are ${plural(ways[n], 'way')} to climb ${plural(n, 'step')}.`, view([n]), { n, answer: ways[n] });
    return ways[n];
  },
});

const houseRobber = lesson({
  slug: 'house-robber',
  focus: 'At each house choose: skip it, or rob it and add the best from two houses back',
  code: ['prev2 = 0; prev1 = 0', 'for money in nums:', '  current = max(prev1, prev2 + money)', '  prev2 = prev1; prev1 = current', 'return prev1'],
  time: 'O(n)', space: 'O(1)',
  sample: [2, 7, 9, 3, 1],
  inputText: 'nums = [2, 7, 9, 3, 1]',
  outputText: (r: number) => `maximum loot = ${r}`,
  trace(t, nums): number {
    let prev2 = 0;
    let prev1 = 0;
    const best: number[] = [];
    const rows = () => [aux('best up to each house', best, best.length ? [best.length - 1] : [])];
    t.step(1, 'no houses', 'Before the first house, the best loot is 0.', arr(nums, { aux: rows() }), { prev2, prev1 });
    nums.forEach((money, i) => {
      const rob = prev2 + money;
      const current = Math.max(prev1, rob);
      best.push(current);
      t.step(3, `house ${i}: ${rob > prev1 ? 'rob' : 'skip'}`, `Rob it: ${prev2} + ${money} = ${rob}. Skip it: ${prev1}. ${rob > prev1 ? 'Robbing' : 'Skipping'} is ${rob === prev1 ? 'just as good' : 'better'}, so the best is ${current}.`, arr(nums, { active: [i], done: range(0, i), pointers: { i }, aux: rows() }), { rob, skip: prev1, best: current });
      prev2 = prev1;
      prev1 = current;
      t.step(4, 'shift', `Move on: prev2 = ${prev2} and prev1 = ${prev1}.`, arr(nums, { done: range(0, i + 1), pointers: { i }, aux: rows() }), { prev2, prev1 });
    });
    t.step(5, `loot = ${prev1}`, `The most that can be taken without robbing two neighbours is ${prev1}.`, arr(nums, { done: range(0, nums.length), aux: rows() }), { answer: prev1 });
    return prev1;
  },
});

const coinChange = lesson({
  slug: 'coin-change',
  focus: 'The fewest coins for an amount is one coin plus the fewest for what is left',
  code: ['dp[0] = 0; every other dp = infinity', 'for amount from 1 to target:', '  for coin in coins that fit:', '    dp[amount] = min(dp[amount], 1 + dp[amount - coin])', 'return dp[target], or -1 if it is infinity'],
  time: 'O(target · coins)', space: 'O(target)',
  sample: { coins: [1, 2, 5], amount: 11 },
  inputText: 'coins = [1, 2, 5], amount = 11',
  outputText: (r: number) => (r < 0 ? '-1 (impossible)' : plural(r, 'coin')),
  trace(t, { coins, amount: target }): number {
    const dp = Array<number>(target + 1).fill(Infinity);
    dp[0] = 0;
    const rows = [aux('coins', coins)];
    t.step(1, 'dp[0] = 0', 'Making 0 takes no coins. Nothing else is known yet.', arr(dp.map(inf), { active: [0], aux: rows }), { target });
    for (let amount = 1; amount <= target; amount += 1) {
      const fits = coins.filter((c) => c <= amount);
      for (const coin of fits) dp[amount] = Math.min(dp[amount], 1 + dp[amount - coin]);
      t.step(4, `dp[${amount}] = ${inf(dp[amount])}`, fits.length === 0 ? `No coin fits into ${amount}, so it cannot be made.` : `${fits.map((c) => `Coin ${c}: 1 + dp[${amount - c}] = ${inf(1 + dp[amount - c])}`).join('. ')}. The smallest is ${inf(dp[amount])}.`, arr(dp.map(inf), { active: [amount], done: fits.map((c) => amount - c), aux: [aux('coins', coins, range(0, coins.length).filter((i) => coins[i] <= amount))] }), { amount, 'dp[amount]': inf(dp[amount]) });
    }
    const answer = dp[target] === Infinity ? -1 : dp[target];
    t.step(5, `answer = ${answer}`, answer < 0 ? `dp[${target}] is still infinity: these coins cannot make ${target}.` : `${target} can be made with ${plural(answer, 'coin')} and no fewer.`, arr(dp.map(inf), { active: [target], aux: rows }), { target, answer });
    return answer;
  },
});

const decodeWays = lesson({
  slug: 'decode-ways',
  focus: 'Each position can end with a one-digit letter (1–9) or a two-digit letter (10–26)',
  code: ['dp[0] = 1', 'for i from 1 to n:', '  if s[i-1] != "0": dp[i] += dp[i-1]', '  if 10 <= s[i-2:i] <= 26: dp[i] += dp[i-2]', 'return dp[n]'],
  time: 'O(n)', space: 'O(n)',
  sample: '22612',
  inputText: 's = "22612"',
  outputText: (r: number) => plural(r, 'decoding'),
  trace(t, s): number {
    const n = s.length;
    const dp: number[] = [1];
    const view = (active: number[]) => arr(range(0, n + 1).map((i) => dp[i] ?? '·'), { active, labels: ['start', ...s], done: range(0, dp.length).filter((i) => !active.includes(i)) });
    t.step(1, 'dp[0] = 1', 'dp[i] counts the ways to decode the first i digits. The empty text has one way.', view([0]), { i: 0 });
    for (let i = 1; i <= n; i += 1) {
      const one = s[i - 1] !== '0' ? dp[i - 1] : 0;
      const pair = i >= 2 ? Number(s.slice(i - 2, i)) : 0;
      const two = pair >= 10 && pair <= 26 ? dp[i - 2] : 0;
      dp[i] = one;
      t.step(3, `digit ${s[i - 1]}`, s[i - 1] === '0' ? '"0" is not a letter on its own, so nothing is added.' : `"${s[i - 1]}" is a letter on its own, so add dp[${i - 1}] = ${one}.`, view(s[i - 1] === '0' ? [i] : [i - 1, i]), { i, 'dp[i]': dp[i] });
      if (i >= 2) {
        dp[i] += two;
        t.step(4, `pair ${s.slice(i - 2, i)}`, pair >= 10 && pair <= 26 ? `"${s.slice(i - 2, i)}" is between 10 and 26, so add dp[${i - 2}] = ${two}. dp[${i}] = ${dp[i]}.` : `"${s.slice(i - 2, i)}" is not between 10 and 26, so dp[${i}] stays ${dp[i]}.`, view(two ? [i - 2, i] : [i]), { i, 'dp[i]': dp[i] });
      }
    }
    t.step(5, `ways = ${dp[n]}`, `The whole text "${s}" can be decoded in ${plural(dp[n], 'way')}.`, view([n]), { answer: dp[n] });
    return dp[n];
  },
});

const wordBreak = lesson({
  slug: 'word-break',
  focus: 'A prefix can be segmented if a shorter one can, and the piece between them is a word',
  code: ['dp[0] = true', 'for end from 1 to n:', '  for start from 0 to end - 1:', '    if dp[start] and s[start:end] in words: dp[end] = true', 'return dp[n]'],
  time: 'O(n² · word length)', space: 'O(n)',
  sample: { s: 'catsand', words: ['cat', 'cats', 'and', 'sand'] },
  inputText: 's = "catsand", words = ["cat", "cats", "and", "sand"]',
  outputText: (r: boolean) => String(r),
  trace(t, { s, words }): boolean {
    const n = s.length;
    const dp: boolean[] = [true];
    const view = (active: number[]) => arr(range(0, n + 1).map((i) => (dp[i] === undefined ? '·' : dp[i] ? 'T' : 'F')), { active, done: range(0, dp.length).filter((i) => dp[i] && !active.includes(i)), labels: ['start', ...s], aux: [aux('words', words)] });
    t.step(1, 'dp[0] = T', 'dp[i] says whether the first i letters can be split into words. The empty text can.', view([0]), { length: n });
    for (let end = 1; end <= n; end += 1) {
      const starts = range(0, end).filter((start) => dp[start] && words.includes(s.slice(start, end)));
      dp[end] = starts.length > 0;
      const tried = range(0, end).filter((start) => dp[start]).map((start) => `"${s.slice(start, end)}"`);
      t.step(4, `dp[${end}] = ${dp[end] ? 'T' : 'F'}`, dp[end] ? `"${s.slice(starts[0], end)}" is a word and dp[${starts[0]}] is true, so "${s.slice(0, end)}" can be split.` : `From each position that is true, the piece ending here is ${tried.join(' or ')}. ${tried.length === 1 ? 'It is not a word.' : 'None is a word.'}`, view(dp[end] ? [starts[0], end] : [end]), { end, prefix: s.slice(0, end), 'dp[end]': dp[end] });
    }
    t.step(5, dp[n] ? 'can split' : 'cannot split', dp[n] ? `dp[${n}] is true: the whole text can be split into words.` : `dp[${n}] is false: no split covers the whole text.`, view([n]), { answer: dp[n] });
    return dp[n];
  },
});

const lis = lesson({
  slug: 'longest-increasing-subsequence',
  focus: 'For each length, remember the smallest value a subsequence of that length can end with',
  code: ['tails = []', 'for value in nums:', '  pos = first index with tails[pos] >= value', '  if pos == len(tails): tails.append(value)', '  else: tails[pos] = value', 'return len(tails)'],
  time: 'O(n log n)', space: 'O(n)',
  sample: [10, 9, 2, 5, 3, 7, 101, 18],
  inputText: 'nums = [10, 9, 2, 5, 3, 7, 101, 18]',
  outputText: (r: number) => `length = ${r}`,
  trace(t, nums): number {
    const tails: number[] = [];
    const rows = (active: number[] = []) => [aux('tails (position = length − 1)', tails, active)];
    t.step(1, 'no tails', 'tails[k] will hold the smallest possible last value of an increasing subsequence of length k + 1.', arr(nums, { aux: rows() }), { length: 0 });
    nums.forEach((value, i) => {
      let pos = tails.findIndex((x) => x >= value);
      if (pos < 0) pos = tails.length;
      const old = tails[pos];
      tails[pos] = value;
      t.step(old === undefined ? 4 : 5, old === undefined ? `append ${value}` : `${old} → ${value}`, old === undefined ? (pos === 0 ? `${value} starts the first subsequence.` : `${value} is larger than every tail, so it extends the longest subsequence to length ${tails.length}.`) : old === value ? `${value} is already the tail for length ${pos + 1}, so nothing changes.` : `${value} replaces ${old}: a subsequence of length ${pos + 1} can now end with a smaller value, which is easier to extend.`, arr(nums, { active: [i], done: range(0, i), pointers: { i }, aux: rows([pos]) }), { value, pos, length: tails.length });
    });
    t.step(6, `length = ${tails.length}`, `The longest increasing subsequence has length ${tails.length}. (tails itself is not always a real subsequence; only its length counts.)`, arr(nums, { done: range(0, nums.length), aux: rows() }), { length: tails.length });
    return tails.length;
  },
});

const maximalSquare = lesson({
  slug: 'maximal-square',
  focus: 'dp[r][c] is the side of the largest all-ones square whose bottom-right corner is (r, c)',
  code: ['for each cell (r, c):', '  if matrix[r][c] == 0: dp[r][c] = 0', '  elif r == 0 or c == 0: dp[r][c] = 1', '  else: dp[r][c] = 1 + min(up, left, diagonal)', '  side = max(side, dp[r][c])', 'return side * side'],
  time: 'O(m · n)', space: 'O(m · n)',
  sample: [[1, 0, 1, 0, 0], [1, 0, 1, 1, 1], [1, 1, 1, 1, 1], [1, 0, 0, 1, 0]],
  inputText: 'matrix = [[1,0,1,0,0], [1,0,1,1,1], [1,1,1,1,1], [1,0,0,1,0]]',
  outputText: (r: number) => `area = ${r}`,
  trace(t, matrix): number {
    const rows = matrix.length;
    const cols = matrix[0].length;
    const dp: (number | undefined)[][] = matrix.map((r) => r.map(() => undefined));
    let side = 0;
    let corner: [number, number] = [0, 0];
    const at = (r: number, c: number) => r * cols + c;
    const view = (active: number[], done: number[] = []) => grid(dp.map((r) => r.map((v) => v ?? '')), { notes: matrix, active, done });
    t.step(1, 'empty table', 'The small number in each corner is the input. The large number will be dp.', view([]), { side });
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const up = r ? dp[r - 1][c]! : 0;
        const left = c ? dp[r][c - 1]! : 0;
        const diag = r && c ? dp[r - 1][c - 1]! : 0;
        const inner = r > 0 && c > 0 && matrix[r][c] === 1;
        const value = matrix[r][c] === 0 ? 0 : inner ? 1 + Math.min(up, left, diag) : 1;
        dp[r][c] = value;
        const improved = value > side;
        if (improved) {
          side = value;
          corner = [r, c];
        }
        t.step(matrix[r][c] === 0 ? 2 : inner ? 4 : 3, `dp[${r}][${c}] = ${value}`, `${matrix[r][c] === 0 ? `The input at (${r}, ${c}) is 0, so no square can end here.` : inner ? `up ${up}, left ${left}, diagonal ${diag}: 1 + min = ${value}.` : 'On the top or left edge, a 1 can only make a square of side 1.'}${improved ? ` That is the largest side so far.` : ''}`, view([at(r, c)], inner ? [at(r - 1, c), at(r, c - 1), at(r - 1, c - 1)] : []), { cell: `(${r}, ${c})`, 'dp[r][c]': value, side });
      }
    }
    const square = side ? range(corner[0] - side + 1, corner[0] + 1).flatMap((r) => range(corner[1] - side + 1, corner[1] + 1).map((c) => at(r, c))) : [];
    t.step(6, `area = ${side * side}`, side ? `The largest side is ${side}, so the area is ${side} × ${side} = ${side * side}. The square is highlighted.` : 'There is no 1 in the matrix, so the area is 0.', view(square), { side, area: side * side });
    return side * side;
  },
});

const uniquePaths = lesson({
  slug: 'unique-paths',
  focus: 'You enter a cell only from above or from the left, so add those two counts',
  code: ['first row = 1; first column = 1', 'for r from 1 to m - 1:', '  for c from 1 to n - 1:', '    dp[r][c] = dp[r-1][c] + dp[r][c-1]', 'return dp[m-1][n-1]'],
  time: 'O(m · n)', space: 'O(m · n)',
  sample: { m: 3, n: 7 },
  inputText: 'm = 3, n = 7',
  outputText: (r: number) => plural(r, 'path'),
  trace(t, { m, n }): number {
    const dp: (number | string)[][] = range(0, m).map((r) => range(0, n).map((c) => (r === 0 || c === 0 ? 1 : '')));
    t.step(1, 'edges = 1', 'Along the top row and left column there is only one way: keep going straight.', grid(dp, { done: range(0, m * n).filter((i) => i < n || i % n === 0) }), { m, n });
    for (let r = 1; r < m; r += 1) {
      for (let c = 1; c < n; c += 1) {
        const up = Number(dp[r - 1][c]);
        const left = Number(dp[r][c - 1]);
        dp[r][c] = up + left;
        t.step(4, `(${r}, ${c}) = ${dp[r][c]}`, `${up} from above + ${left} from the left = ${dp[r][c]}.`, grid(dp, { active: [r * n + c], done: [(r - 1) * n + c, r * n + c - 1] }), { cell: `(${r}, ${c})`, up, left, paths: dp[r][c] });
      }
    }
    const answer = Number(dp[m - 1][n - 1]);
    t.step(5, `paths = ${answer}`, `The bottom-right cell holds the total: ${plural(answer, 'path')}.`, grid(dp, { active: [m * n - 1] }), { answer });
    return answer;
  },
});

const editDistance = lesson({
  slug: 'edit-distance',
  focus: 'Each cell is the cheapest way to turn a prefix of one word into a prefix of the other',
  code: ['dp[r][0] = r; dp[0][c] = c', 'for each r, c:', '  if a[r-1] == b[c-1]: dp[r][c] = dp[r-1][c-1]', '  else: dp[r][c] = 1 + min(replace, delete, insert)', 'return dp[m][n]'],
  time: 'O(m · n)', space: 'O(m · n)',
  sample: { a: 'horse', b: 'ros' },
  inputText: 'a = "horse", b = "ros"',
  outputText: (r: number) => plural(r, 'edit'),
  trace(t, { a, b }): number {
    const cols = b.length + 1;
    const dp: (number | string)[][] = range(0, a.length + 1).map((r) => range(0, cols).map((c) => (r === 0 ? c : c === 0 ? r : '')));
    const labels = { rowLabels: ['""', ...a], colLabels: ['""', ...b] };
    t.step(1, 'empty prefixes', 'Turning a prefix into nothing takes one deletion per letter, and building one from nothing takes one insertion per letter.', grid(dp, { ...labels, done: range(0, (a.length + 1) * cols).filter((i) => i < cols || i % cols === 0) }), { a, b });
    for (let r = 1; r <= a.length; r += 1) {
      for (let c = 1; c <= b.length; c += 1) {
        const diag = Number(dp[r - 1][c - 1]);
        const up = Number(dp[r - 1][c]);
        const left = Number(dp[r][c - 1]);
        const same = a[r - 1] === b[c - 1];
        const best = Math.min(diag, up, left);
        dp[r][c] = same ? diag : 1 + best;
        const how = best === diag ? `replace "${a[r - 1]}" with "${b[c - 1]}"` : best === up ? `delete "${a[r - 1]}"` : `insert "${b[c - 1]}"`;
        t.step(same ? 3 : 4, `"${a[r - 1]}" vs "${b[c - 1]}"`, same ? `The letters match, so no edit is needed: copy the diagonal, ${diag}.` : `The letters differ. Replace costs 1 + ${diag}, delete 1 + ${up}, insert 1 + ${left}. Cheapest: ${how}, total ${dp[r][c]}.`, grid(dp, { ...labels, active: [r * cols + c], done: same ? [(r - 1) * cols + c - 1] : [(r - 1) * cols + c - 1, (r - 1) * cols + c, r * cols + c - 1] }), { from: a.slice(0, r), to: b.slice(0, c), cost: dp[r][c] });
      }
    }
    const answer = Number(dp[a.length][b.length]);
    t.step(5, `distance = ${answer}`, `The last cell covers both whole words: ${plural(answer, 'edit')} turn${answer === 1 ? 's' : ''} "${a}" into "${b}".`, grid(dp, { ...labels, active: [a.length * cols + b.length] }), { answer });
    return answer;
  },
});

export const dpLessons = [climbingStairs, houseRobber, coinChange, decodeWays, wordBreak, lis, maximalSquare, uniquePaths, editDistance];
