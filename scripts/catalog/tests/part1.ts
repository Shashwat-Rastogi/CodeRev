import { tests as t } from './random';

const MAX = 2 ** 31 - 1;
const MIN = -(2 ** 31);
const AZ = 'abcdefghijklmnopqrstuvwxyz';
const LETTERS = AZ + AZ.toUpperCase();

t('two-sum', (r) => {
  for (;;) {
    const nums = r.a(r.i(2, 9), -12, 12); const target = r.i(-15, 15);
    let pairs = 0;
    nums.forEach((x, i) => nums.slice(i + 1).forEach((y) => { if (x + y === target) pairs += 1; }));
    if (pairs === 1) return [nums, target];
  }
}, [[[0, 4, 3, 0], 0], [[-1e9, 5, 1e9], 0], [[3, 2, 4], 6], [[3, 3], 6], [[1, 5, 9, 2, 8], 17]],
[['@join(@range(9998,0,2),[999999001,1000001])', '1000999002'], ['@join([7],@range(9998,100,2),[8])', '15']]);
t('add-two-numbers', (r) => { const n = () => { const l = r.a(r.i(1, 7), 0, 9); if (l.length > 1 && l.at(-1) === 0) l[l.length - 1] = 9; return l; }; return [n(), n()]; },
  [[[0], [0]], [[9, 9, 9, 9, 9, 9, 9], [9, 9, 9, 9]], [[5], [5]], [[1], [9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9]]],
  [['@fill(100,9)', '[1]'], ['@join(@ints(99,0,9,3),[7])', '@join(@ints(99,0,9,4),[8])']]);
t('longest-substring-without-repeating-characters', (r) => [r.s(r.i(1, 14), r.p(['ab', 'abc', 'abcdef', 'aB 1!']))],
  [['abba'], ['tmmzuxt'], ['    '], ['dvdf'], ['aabaab!bb']], [[`@repeat(1100,"${LETTERS}0123456789!#$%&()*+,-./:;<=>?~")`], ['@text(100000,"abcdefghijklmnopqrstuvwxyz0123456789 ",5)']]);
t('median-of-two-sorted-arrays', (r) => { const a = r.up(r.i(0, 7), -9, 9); return [a, r.up(r.i(a.length ? 0 : 1, 7), -9, 9)]; },
  [[[], [1]], [[], [2, 3]], [[1, 2], [3, 4, 5, 6]], [[100], [1, 2, 3, 4]], [[1, 1, 1], [1, 1]], [[-1000000], [1000000]]],
  [['@sorted(@ints(1000,-1000000,1000000,1))', '@sorted(@ints(999,-1000000,1000000,2))']]);
t('longest-palindromic-substring', (r) => {
  const n = r.i(1, 12);
  const isPal = (x: string) => x === [...x].reverse().join('');
  for (;;) {
    const s = r.s(n, r.p(['ab', 'abc', 'aA1']));
    for (let len = n; len > 0; len -= 1) {
      const found = new Set(r.times(n - len + 1, (i) => s.slice(i, i + len)).filter(isPal));
      if (found.size === 1) return [s];
      if (found.size) break;
    }
    if (r.b(0.1)) return ['a'.repeat(n)];
  }
}, [['bb'], ['Aa1aA'], ['forgeeksskeegfor']], [['@repeat(1000,"a")'], ['@join(@repeat(450,"a"),"bcb",@repeat(450,"a"))']]);
t('zigzag-conversion', (r) => [r.s(r.i(1, 20), LETTERS + ',.'), r.i(1, 7)], [['A', 1], ['AB', 1], ['ABC', 2], ['ABCD', 10]], [['@text(1000,"ABCDEFabcdef,.",3)', '37'], ['@text(1000,"ABCDEFabcdef,.",3)', '1000']]);
t('reverse-integer', (r) => [r.b(0.3) ? r.i(MIN, MAX) : r.i(-9999, 9999)], [[0], [MAX], [MIN], [1534236469], [-1563847412], [120], [-10], [1463847412], [2147483641], [-2147483412], [1000000003]]);
t('string-to-integer-atoi', (r) => [r.s(r.i(0, 3), ' +-0') + r.s(r.i(0, 6), '0123456789') + r.s(r.i(0, 4), ' a.-+5')],
  [[''], ['   -42'], ['+-12'], ['-91283472332'], ['91283472332'], ['2147483648'], ['-2147483648'], ['-2147483649'], ['  0000000000012345678'], ['3.14'], ['+1'], ['-'], ['00000-42a1234'], ['20000000000000000000'], ['words 987'], ['  +  413']]);
t('palindrome-number', (r) => { const x = String(r.i(1, 999)); return [r.b() ? Number(x + [...x].reverse().join('').slice(r.i(0, 1))) : r.i(-200, 99999)]; }, [[0], [-121], [10], [MAX], [2147447412], [1000021], [MIN], [11], [1001]]);
t('regular-expression-matching', (r) => {
  const s = r.s(r.i(1, 8), 'ab'); let p = '';
  for (let k = r.i(1, 6); k > 0; k -= 1) p += r.p('ab.') + (r.b(0.45) ? '*' : '');
  return [s, r.b(0.4) ? [...s].map((c) => (r.b(0.3) ? '.' : r.b(0.3) ? `${c}*` : c)).join('').slice(0, 18) : p];
}, [['aab', 'c*a*b'], ['aa', 'a'], ['ab', '.*c'], ['mississippi', 'mis*is*p*.'], ['aaa', 'ab*a*c*a'], ['a', 'ab*'], ['bbbba', '.*a*a']],
[['@repeat(20,"a")', '"a*a*a*a*a*a*a*a*a*b"'], ['"aaaaaaaaaaaaaaaaaaab"', '"a*a*a*a*a*a*a*a*a*a*"']]);
t('container-with-most-water', (r) => [r.a(r.i(2, 10), 0, 12)], [[[1, 1]], [[0, 0]], [[1, 2, 4, 3]], [[1, 8, 100, 2, 100, 4, 8, 3, 7]]], [['@ints(100000,0,10000,5)'], ['@fill(100000,10000)']]);
t('integer-to-roman', (r) => [r.i(1, 3999)], [[1], [4], [9], [40], [90], [400], [900], [3999], [1994], [3888], [444]]);
const roman = (x: number) => { let out = ''; for (const [v, s] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const) while (x >= v) { out += s; x -= v; } return out; };
t('roman-to-integer', (r) => [roman(r.i(1, 3999))], [1, 4, 9, 40, 90, 400, 900, 3999, 1994, 3888, 444].map((x) => [roman(x)]));
t('longest-common-prefix', (r) => { const base = r.s(r.i(0, 5), 'ab'); return [r.times(r.i(1, 5), () => r.b(0.8) ? base + r.s(r.i(0, 3), 'ab') : base.slice(0, r.i(0, 5)))]; }, [[['']], [['a']], [['ab', 'a']], [['', 'b']], [['flower', 'flow', 'flight']], [['aaa', 'aa', 'aaa']]], [['@fill(200,"abcabcabcabcabcabcabcabcabcabcabcabcabcabcabc")']]);
t('3sum', (r) => [r.a(r.i(3, 10), -5, 5)], [[[0, 0, 0]], [[1, 2, -2, -1]], [[-2, 0, 0, 2, 2]], [[-1, 0, 1, 2, -1, -4]], [[1, 1, -2]], [[-4, -2, -2, -2, 0, 1, 2, 2, 2, 3, 3, 4, 4, 6, 6]]], [['@ints(1500,1,100000,3)'], ['@fill(3000,0)'], ['@join(@ints(1500,40000,100000,3),[-80001,1,80000])']]);
t('3sum-closest', (r) => {
  for (;;) {
    const n = r.a(r.i(3, 8), -15, 15); const target = r.i(-30, 30); const sums = new Set<number>(); let best = Infinity;
    n.forEach((a, i) => n.slice(i + 1).forEach((b, j) => n.slice(i + j + 2).forEach((c) => { const d = Math.abs(a + b + c - target); if (d < best) { best = d; sums.clear(); } if (d === best) sums.add(a + b + c); })));
    if (sums.size === 1) return [n, target];
  }
}, [[[0, 0, 0], 1], [[1, 1, 1, 0], -100], [[1, 1, 1, 1], 0], [[1000, 1000, 1000], -10000]], [['@scale(@ints(500,-300,300,4),3)', '1']]);
t('letter-combinations-of-a-phone-number', (r) => [r.s(r.i(1, 3), '23456789')], [['2'], ['7'], ['79'], ['99']]);
t('4sum', (r) => [r.a(r.i(1, 9), -4, 4), r.i(-6, 6)], [[[2, 2, 2, 2, 2], 8], [[1e9, 1e9, 1e9, 1e9], -294967296], [[0, 0, 0, 0], 0], [[1, 0, -1, 0, -2, 2], 0], [[-1e9, -1e9, 1e9, -1e9, -1e9], 294967296], [[1, -2, -5, -4, -3, 3, 3, 5], -11]], [['@ints(200,1,1000000000,8)', '4']]);
t('remove-nth-node-from-end-of-list', (r) => { const l = r.a(r.i(1, 8), 0, 9); return [l, r.i(1, l.length)]; }, [[[1], 1], [[1, 2], 1], [[1, 2], 2], [[1, 2, 3, 4, 5], 5]], [['@ints(30,0,100,2)', '30']]);
t('valid-parentheses', (r) => {
  const make = (k: number): string => k === 0 ? '' : r.b() ? make(k - 1) + r.p(['()', '[]', '{}']) : (() => { const p = r.p(['()', '[]', '{}']); return p[0] + make(k - 1) + p[1]; })();
  let s = make(r.i(1, 5)); if (r.b(0.45)) { const at = r.i(0, s.length - 1); s = s.slice(0, at) + r.p('()[]{}') + s.slice(at + r.i(0, 1)); } return [s];
}, [['('], [')'], ['(]'], ['([)]'], ['(('], ['){'], ['()[]{}'], ['{[]}']], [['@join(@repeat(5000,"("),@repeat(5000,")"))'], ['@join(@repeat(5000,"["),@repeat(4999,"]"))']]);
t('merge-two-sorted-lists', (r) => [r.up(r.i(0, 6), -9, 9), r.up(r.i(0, 6), -9, 9)], [[[], []], [[], [0]], [[5], [1, 2, 4]], [[1, 1], [1, 1]], [[-100], [100]]], [['@sorted(@ints(50,-100,100,1))', '@sorted(@ints(50,-100,100,2))']]);
t('generate-parentheses', (r) => [r.i(1, 6)], [[1], [3], [5], [6]]);
t('merge-k-sorted-lists', (r) => [r.times(r.i(0, 5), () => r.up(r.i(0, 5), -9, 9))], [[[]], [[[]]], [[[], [], []]], [[[1]]], [[[2], [1], [0]]]], [['@zip(@ints(10000,-10000,10000,6))']]);
t('swap-nodes-in-pairs', (r) => [r.a(r.i(0, 9), 0, 20)], [[[]], [[1]], [[1, 2, 3]]], [['@ints(99,0,100,6)']]);
t('reverse-nodes-in-k-group', (r) => { const l = r.a(r.i(1, 11), 0, 20); return [l, r.i(1, Math.min(l.length, 5))]; }, [[[1], 1], [[1, 2, 3, 4], 2], [[1, 2, 3, 4, 5], 5], [[1, 2, 3, 4, 5, 6, 7, 8], 3]], [['@ints(5000,0,1000,6)', '7'], ['@ints(4999,0,1000,6)', '2500']]);
t('remove-duplicates-from-sorted-array', (r) => [r.up(r.i(1, 12), -3, 4)], [[[1]], [[1, 1]], [[1, 2]], [[-100, -100, 100]]], [['@sorted(@ints(30000,-100,100,3))']]);
t('remove-element', (r) => [r.a(r.i(0, 10), 0, 4), r.i(0, 5)], [[[], 0], [[1], 1], [[2, 2, 2], 2], [[4, 5], 5], [[3, 2, 2, 3], 3]], [['@ints(100,0,3,3)', '2']]);
t('find-the-index-of-the-first-occurrence-in-a-string', (r) => [r.s(r.i(1, 12), 'ab'), r.s(r.i(1, 4), 'ab')], [['a', 'a'], ['a', 'aa'], ['mississippi', 'issip'], ['mississippi', 'issipi'], ['aaab', 'ab'], ['abc', 'c']], [['@join(@repeat(9999,"a"),"b")', '@join(@repeat(4999,"a"),"b")'], ['@repeat(10000,"a")', '@join(@repeat(4999,"a"),"b")']]);
t('divide-two-integers', (r) => [r.b(0.3) ? r.i(MIN, MAX) : r.i(-200, 200), r.p([1, 2, 3, 7, -1, -2, -5, 10, 97, r.i(1, MAX), r.i(MIN, -1)])],
  [[MIN, -1], [MIN, 1], [MIN, 2], [MAX, 1], [0, 5], [MIN, MIN], [MAX, MIN], [MIN, MAX], [7, -3], [1, -1], [-7, -7], [MAX, 2], [-1010369383, MIN], [MIN, -3]]);
t('substring-with-concatenation-of-all-words', (r) => { const k = r.i(1, 2); const words = r.w(r.i(1, 3), k, k, 'ab'); return [r.b() ? r.s(r.i(1, 14), 'ab') : r.times(r.i(1, 7), () => r.p(words)).join(''), words]; },
  [['barfoofoobarthefoobarman', ['bar', 'foo', 'the']], ['wordgoodgoodgoodbestword', ['word', 'good', 'best', 'good']], ['aaaaaaaa', ['aa', 'aa', 'aa']], ['a', ['ab']]], [['@repeat(10000,"a")', '@join(@fill(100,"aa"),["ab"])'], ['@text(10000,"ab",4)', '["aaaa","bbbb","abab"]']]);
t('next-permutation', (r) => [r.a(r.i(1, 7), 0, 5)], [[[1]], [[3, 2, 1]], [[1, 1]], [[1, 3, 2]], [[2, 3, 1]], [[5, 1, 1]], [[1, 5, 1]], [[2, 2, 7, 5, 4, 3, 2, 2, 1]]], [['@join([1],@reversed(@range(99,1)))']]);
t('longest-valid-parentheses', (r) => [r.s(r.i(0, 14), '()')], [[''], ['('], ['()'], ['(()'], [')()())'], ['()(()'], ['(()())'], ['((()))())'], [')(((((()())()()))()(()))(']], [['@join(@repeat(15000,"("),@repeat(15000,")"))'], ['@text(30000,"()",9)'], ['@repeat(30000,"(")']]);
const rotate = <T>(items: T[], k: number) => [...items.slice(k), ...items.slice(0, k)];
t('search-in-rotated-sorted-array', (r) => { const s = r.ud(r.i(1, 9), -10, 20); const n = rotate(s, r.i(0, s.length - 1)); return [n, r.b(0.7) ? r.p(n) : r.i(-12, 22)]; }, [[[1], 1], [[1], 0], [[3, 1], 1], [[1, 3], 3], [[5, 1, 3], 5], [[5, 1, 3], 3], [[4, 5, 6, 7, 0, 1, 2], 3]], [['@join(@range(60000,40000),@range(40000,0))', '39999']]);
t('find-first-and-last-position-of-element-in-sorted-array', (r) => { const n = r.up(r.i(0, 10), 0, 5); return [n, r.i(-1, 6)]; }, [[[], 0], [[1], 1], [[2, 2], 2], [[2, 2], 3], [[1, 2, 3], 3], [[1, 1, 2], 1], [[5, 7, 7, 8, 8, 10], 8]], [['@fill(100000,7)', '7'], ['@range(100000,0)', '99999']]);
t('search-insert-position', (r) => [r.ud(r.i(1, 8), -9, 12), r.i(-11, 14)], [[[1], 0], [[1], 1], [[1], 2], [[1, 3], 2], [[1, 3, 5, 6], 7]], [['@range(10000,-10000,2)', '9999']]);
const SOLVED = ['123456789', '456789123', '789123456', '214365897', '365897214', '897214365', '531642978', '642978531', '978531642'];
t('valid-sudoku', (r) => {
  const map = r.perm(9, 1); const b = SOLVED.map((row) => [...row].map((c) => (r.b(0.4) ? String(map[Number(c) - 1]) : '.')));
  if (r.b(0.65)) { const y = r.i(0, 8); const x = r.i(0, 8); b[y][x] = String(r.i(1, 9)); }
  return [b];
}, [[Array.from({ length: 9 }, () => Array(9).fill('.'))], [Array.from({ length: 9 }, (_x, i) => [...(i === 3 ? '5........' : i === 5 ? '.5.......' : '.........')])], [Array.from({ length: 9 }, (_x, i) => [...(i === 0 ? '5........' : i === 8 ? '5........' : '.........')])], [Array.from({ length: 9 }, (_x, i) => [...(i === 4 ? '1.......1' : '.........')])], [Array.from({ length: 9 }, (_x, i) => [...(i === 2 ? '..7......' : i === 3 ? '...7.....' : '.........')])]]);
t('sudoku-solver', (r) => {
  // Blank out cells while the puzzle keeps one solution.
  const map = r.perm(9, 1); const b = SOLVED.map((row) => [...row].map((c) => String(map[Number(c) - 1])));
  const count = (): number => {
    let best: [number, number, string[]] | null = null;
    for (let y = 0; y < 9; y += 1) for (let x = 0; x < 9; x += 1) if (b[y][x] === '.') {
      const free = [...'123456789'].filter((d) => !b[y].includes(d) && !b.some((row) => row[x] === d) && !b.slice(y - (y % 3), y - (y % 3) + 3).some((row) => row.slice(x - (x % 3), x - (x % 3) + 3).includes(d)));
      if (!best || free.length < best[2].length) best = [y, x, free];
    }
    if (!best) return 1;
    let total = 0;
    for (const d of best[2]) { b[best[0]][best[1]] = d; total += count(); if (total > 1) break; }
    b[best[0]][best[1]] = '.';
    return total;
  };
  for (const cell of r.perm(81).slice(0, r.i(20, 48))) { const y = Math.floor(cell / 9); const keep = b[y][cell % 9]; b[y][cell % 9] = '.'; if (count() > 1) b[y][cell % 9] = keep; }
  return [b];
});
t('count-and-say', (r) => [r.i(1, 15)], [[1], [3], [5], [12], [20], [25]]);
t('combination-sum', (r) => [r.d(r.i(1, 5), 2, 9), r.i(1, 14)], [[[2], 1], [[2], 2], [[2, 3, 5], 8], [[7, 3, 2], 18]], [['@range(8,5)', '30']]);
t('combination-sum-ii', (r) => [r.a(r.i(1, 8), 1, 6), r.i(1, 12)], [[[1], 1], [[1], 2], [[2, 2, 2], 4], [[10, 1, 2, 7, 6, 1, 5], 8], [[2, 5, 2, 1, 2], 5]], [['@fill(100,1)', '30'], ['@fill(100,1)', '27']]);
t('first-missing-positive', (r) => [r.a(r.i(1, 9), -3, 9)], [[[1]], [[2]], [[0]], [[1, 1]], [[1, 2, 0]], [[3, 4, -1, 1]], [[7, 8, 9]], [[MAX, MIN, 1, 2]], [[2, 1]]], [['@perm(100000,1,3)'], ['@join(@perm(50000,1,3),@ints(50000,50002,2000000000,4))']]);
t('trapping-rain-water', (r) => [r.a(r.i(1, 12), 0, 7)], [[[5]], [[2, 0, 2]], [[4, 2, 0, 3, 2, 5]], [[5, 4, 1, 2]], [[0, 0]]], [['@ints(20000,0,100000,4)'], ['@join([100000],@fill(19998,0),[100000])']]);
t('multiply-strings', (r) => { const n = () => r.b(0.1) ? '0' : String(r.i(1, 10 ** r.i(1, 9))); return [n(), n()]; }, [['0', '0'], ['9', '9'], ['99', '99'], ['123456789', '987654321'], ['1', '0'], ['1000', '1000']], [['@repeat(200,"9")', '@repeat(200,"9")'], ['@join("7",@text(199,"0123456789",3))', '@join("3",@text(150,"0123456789",4))']]);
t('wildcard-matching', (r) => { const s = r.s(r.i(0, 8), 'ab'); return [s, r.b(0.5) ? r.s(r.i(0, 7), 'ab?**') : [...s].map((c) => r.b(0.2) ? '*' : r.b(0.2) ? '?' : c).join('')]; }, [['', ''], ['', '*'], ['', '?'], ['a', ''], ['adceb', '*a*b'], ['acdcb', 'a*c?b'], ['aa', '*'], ['abcabczzzde', '*abc???de*']], [['@repeat(1000,"a")', '@join(@repeat(300,"*a"),"b")'], ['@text(2000,"ab",4)', '@join(@repeat(500,"*ab"),"*")']]);
t('jump-game-ii', (r) => { const n = r.i(1, 11); return [r.times(n, (i) => i === n - 1 ? r.i(0, 4) : r.i(1, 4))]; }, [[[0]], [[1, 2]], [[2, 3, 0, 1, 4]], [[5, 1, 1, 1, 1]], [[1, 1, 1]], [[7, 0, 9, 6, 9, 6, 1, 7, 9, 0, 1, 2, 9, 0, 3]]], [['@fill(10000,1)'], ['@fill(10000,1000)'], ['@ints(10000,1,1000,2)']]);
t('permutations', (r) => [r.d(r.i(1, 5), -10, 10)], [[[0]], [[0, 1]], [[1, 2, 3]], [[1, 2, 3, 4, 5]]]);
t('permutations-ii', (r) => [r.a(r.i(1, 5), 0, 2)], [[[0]], [[1, 1]], [[1, 1, 2]], [[3, 3, 0, 3]], [[1, 1, 1, 1, 1, 2, 2]]]);
t('rotate-image', (r) => { const n = r.i(1, 5); return [r.g(n, n, -20, 20)]; }, [[[[1]]], [[[1, 2], [3, 4]]]], [['@grid(20,20,-1000,1000,3)']]);
t('group-anagrams', (r) => [r.w(r.i(1, 8), 0, 3, 'abc')], [[['']], [['a']], [['', '']], [['ab', 'ba', 'abb', 'bab', 'aab']], [['ddddddddddg', 'dgggggggggg']], [['bdddddddddd', 'bbbbbbbbbbc']]], [['@uniqueWords(260,5,5,"abcdefgh",4)']]);
t('powx-n', (r) => [r.p([0.5, 2, -2, 1.5, -1.25, 3, 0.9, 1.1]), r.i(-8, 8)], [[2, 10], [2, -2], [1, MIN], [-1, MIN], [-1, MAX], [0.00001, MAX], [2, 0], [0, 5], [1, MAX], [-3, 3], [0.99999, 948688]], [['0.9999999', '2147483647']]);
t('n-queens', (r) => [r.i(1, 6)], [[1], [2], [4], [5], [6]]);
t('n-queens-ii', (r) => [r.i(1, 8)], [[1], [2], [3], [4], [6], [7], [8], [9]]);
t('maximum-subarray', (r) => [r.a(r.i(1, 11), -9, 7)], [[[-1]], [[1]], [[-2, -1]], [[5, 4, -1, 7, 8]], [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], [[0]]], [['@ints(100000,-10000,10000,9)'], ['@fill(100000,10000)'], ['@fill(100000,-10000)']]);
t('spiral-matrix', (r) => [r.g(r.i(1, 5), r.i(1, 5), -20, 20)], [[[[1]]], [[[1, 2, 3]]], [[[1], [2], [3]]], [[[1, 2], [3, 4]]], [[[1, 2, 3, 4], [5, 6, 7, 8]]]], [['@grid(10,10,-100,100,3)']]);
t('jump-game', (r) => [r.a(r.i(1, 10), 0, 3)], [[[0]], [[0, 1]], [[1, 0]], [[2, 0, 0]], [[3, 2, 1, 0, 4]], [[2, 3, 1, 1, 4]]], [['@join(@reversed(@range(9999,0)),[0])'], ['@fill(10000,1)'], ['@fill(10000,10000)']]);
t('merge-intervals', (r) => [r.times(r.i(1, 7), () => { const a = r.i(0, 15); return [a, a + r.i(0, 5)]; })], [[[[1, 1]]], [[[1, 4], [4, 5]]], [[[1, 4], [0, 4]]], [[[1, 4], [2, 3]]], [[[1, 4], [0, 0]]], [[[1, 2], [3, 4]]]], [['@intervals(10000,0,10000,2,4)'], ['@join(@intervals(9999,0,10000,10,4),[[0,10000]])']]);
t('insert-interval', (r) => { const points = r.ud(r.i(0, 5) * 2, 0, 25); const iv = []; for (let i = 0; i + 1 < points.length; i += 2) iv.push([points[i], points[i + 1]]); const a = r.i(0, 25); return [iv, [a, a + r.i(0, 9)]]; },
  [[[], [5, 7]], [[[1, 5]], [2, 3]], [[[1, 5]], [6, 8]], [[[3, 5]], [1, 2]], [[[1, 5]], [0, 9]], [[[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8]], [[[1, 3], [6, 9]], [3, 6]]], [['@zip(@range(10000,0,10),@range(10000,5,10))', '[3,99990]']]);
t('length-of-last-word', (r) => [' '.repeat(r.i(0, 2)) + r.w(r.i(1, 4), 1, 5, 'abXY').join(' '.repeat(r.i(1, 2))) + ' '.repeat(r.i(0, 2))], [['a'], ['a '], ['   fly me   to   the moon  '], ['day']], [['@join("ab ",@repeat(9000,"x"),"   ")']]);
t('spiral-matrix-ii', (r) => [r.i(1, 9)], [[1], [2], [3], [4], [5], [20]]);
t('permutation-sequence', (r) => { const n = r.i(1, 6); return [n, r.i(1, [1, 1, 2, 6, 24, 120, 720][n])]; }, [[1, 1], [3, 3], [3, 6], [4, 9], [9, 1], [9, 362880], [9, 219601], [8, 5041]]);
t('rotate-list', (r) => [r.a(r.i(0, 7), -9, 9), r.i(0, 16)], [[[], 0], [[], 5], [[1], 99], [[1, 2], 2], [[0, 1, 2], 4], [[1, 2, 3], 2000000000]], [['@ints(500,-100,100,3)', '1999999999']]);
t('unique-paths', (r) => [r.i(1, 9), r.i(1, 9)], [[1, 1], [1, 100], [100, 1], [3, 7], [10, 10], [16, 16], [23, 12]], [['17', '17'], ['51', '9']]);
t('unique-paths-ii', (r) => [r.g(r.i(1, 5), r.i(1, 5), 0, 3).map((row) => row.map((x) => (x === 1 ? 1 : 0)))], [[[[1]]], [[[0]]], [[[0, 1]]], [[[1, 0]]], [[[0, 0], [1, 1], [0, 0]]], [[[0, 0, 0], [0, 1, 0], [0, 0, 0]]]], [['@grid(16,16,0,0,1)']]);
t('minimum-path-sum', (r) => [r.g(r.i(1, 5), r.i(1, 5), 0, 9)], [[[[5]]], [[[1, 2, 3]]], [[[1], [2], [3]]], [[[1, 3, 1], [1, 5, 1], [4, 2, 1]]]], [['@grid(200,200,0,200,4)']]);
t('valid-number', (r) => [r.b(0.5) ? r.s(r.i(1, 6), '01.e+-') : `${r.p(['', '+', '-'])}${r.p(['1', '12', '.5', '3.', '4.2', '.', ''])}${r.p(['', 'e3', 'E-7', 'e+10', 'e', 'e1.5', 'x'])}` || '0'],
  ['0', 'e', '.', '2', '0089', '-0.1', '+3.14', '4.', '-.9', '2e10', '-90E3', '3e+7', '+6e-1', '53.5e93', '-123.456e789', 'abc', '1a', '1e', 'e3', '99e2.5', '--6', '-+3', '95a54e53', '.e1', '+.', '46.e3', '6+1', 'inf', '.1.', '0e', '1E9', '4e+', 'Infinity', 'nan', '+E3', '0..'].map((x) => [x]));
t('plus-one', (r) => { const d = r.a(r.i(1, 6), 0, 9); if (d.length > 1 && !d[0]) d[0] = 1; for (let i = d.length - 1, k = r.i(0, 3); i > 0 && k > 0; i -= 1, k -= 1) d[i] = 9; return [d]; }, [[[0]], [[9]], [[9, 9]], [[1, 9]], [[8, 9, 9]], [[9, 8, 7, 6, 5, 4, 3, 2, 1, 0]], [[7, 2, 8, 5, 0, 9, 1, 2, 9, 5, 3, 6, 6, 7, 3, 2, 8, 4, 3, 7, 9, 5, 7, 7, 4, 7, 4, 9, 4, 7, 0, 1, 1, 1, 7, 4, 0, 0, 6]]], [['@fill(100,9)']]);
t('add-binary', (r) => { const n = () => r.b(0.15) ? '0' : `1${r.s(r.i(0, 7), '01')}`; return [n(), n()]; }, [['0', '0'], ['1', '1'], ['11', '1'], ['1010', '1011'], ['1111', '1111'], ['100', '110010']], [['@repeat(6000,"1")', '"1"'], ['@join("1",@text(8999,"01",3))', '@join("1",@text(6500,"01",5))']]);
t('text-justification', (r) => { const w = r.i(5, 14); return [r.w(r.i(1, 9), 1, Math.min(5, w), 'abcd.'), w]; },
  [[['a'], 1], [['a'], 3], [['a', 'b', 'c'], 3], [['This', 'is', 'an', 'example', 'of', 'text', 'justification.'], 16], [['What', 'must', 'be', 'acknowledgment', 'shall', 'be'], 16], [['ab', 'cd'], 5], [['abcd', 'ef'], 4], [['a', 'b', 'c', 'd', 'e'], 1]], [['@words(100,1,8,"abcdefgh",3)', '37']]);
t('sqrtx', (r) => [r.b() ? r.i(0, 200) : r.i(0, MAX)], [[0], [1], [2], [3], [4], [8], [MAX], [2147395600], [2147395599], [1000000], [46340 * 46340 + 1]]);
t('climbing-stairs', (r) => [r.i(1, 45)], [[1], [2], [3], [4], [10], [40], [41], [42], [43], [44], [45]]);
t('simplify-path', (r) => ['/' + r.times(r.i(0, 7), () => r.p(['a', 'b', '..', '.', '', '...', '..a', '_x'])).join('/') + (r.b(0.3) ? '/' : '')], [['/'], ['/../'], ['/home//foo/'], ['/...'], ['/a/./b/../../c/'], ['/a/../../b/../c//.//'], ['/a//b////c/d//././/..'], ['/..hidden'], ['/a/..']], [['@repeat(600,"/a/b")'], ['@join(@repeat(900,"/a"),@repeat(390,"/.."))']]);
t('edit-distance', (r) => [r.s(r.i(0, 8), 'abc'), r.s(r.i(0, 8), 'abc')], [['', ''], ['', 'a'], ['abc', ''], ['a', 'a'], ['horse', 'ros'], ['intention', 'execution'], ['ab', 'ba'], ['sea', 'eat']], [['@text(500,"abcd",1)', '@text(500,"abcd",2)']]);
t('set-matrix-zeroes', (r) => [r.g(r.i(1, 5), r.i(1, 5), -1, 6)], [[[[0]]], [[[1]]], [[[1, 0]]], [[[1], [0]]], [[[0, 1, 2, 0], [3, 4, 5, 2], [1, 3, 1, 5]]], [[[1, 1, 1], [0, 1, 2]]], [[[1, 0, 3]]], [[[MIN, 5], [0, MAX], [-1, 3]]]], [['@grid(200,200,0,900,7)']]);
t('search-a-2d-matrix', (r) => { const c = r.i(1, 5); const m = r.i(1, 4); const v = r.ud(c * m, -20, 40); const g = r.times(Math.floor(v.length / c), (i) => v.slice(i * c, i * c + c)); return [g, r.b(0.6) ? r.p(r.p(g)) : r.i(-22, 42)]; }, [[[[1]], 1], [[[1]], 2], [[[1, 3]], 3], [[[1], [3]], 3], [[[1], [3]], 2], [[[1, 3, 5, 7], [10, 11, 16, 20], [23, 30, 34, 60]], 13]]);
t('sort-colors', (r) => [r.a(r.i(1, 12), 0, 2)], [[[0]], [[2, 0]], [[1, 0]], [[2, 0, 1]], [[1, 1, 1]], [[2, 2, 0, 0]]], [['@ints(300,0,2,3)']]);
t('minimum-window-substring', (r) => {
  for (;;) {
    const s = r.s(r.i(1, 11), 'abC'); const x = r.s(r.i(1, 4), 'abC'); const need = [...x].sort();
    const has = (w: string) => { const l = [...w]; return need.every((c) => { const i = l.indexOf(c); if (i < 0) return false; l.splice(i, 1); return true; }); };
    let count = 0;
    for (let n = x.length; n <= s.length && !count; n += 1) for (let i = 0; i + n <= s.length; i += 1) if (has(s.slice(i, i + n))) count += 1;
    if (count <= 1) return [s, x];
  }
}, [['a', 'a'], ['a', 'aa'], ['a', 'b'], ['ADOBECODEBANC', 'ABC'], ['aaab', 'aab'], ['bba', 'ab'], ['abc', 'cba'], ['aA', 'A']], [['@join("x",@repeat(99997,"a"),"yz")', '"xyz"'], ['@repeat(50000,"ab")', '@join(@repeat(50000,"a"),"c")']]);
t('combinations', (r) => { const n = r.i(1, 7); return [n, r.i(1, n)]; }, [[1, 1], [4, 2], [5, 5], [6, 1], [7, 3]]);
t('subsets', (r) => [r.d(r.i(1, 6), -10, 10)], [[[0]], [[1, 2, 3]], [[9, 0, 3, 5, 7]], [[1, 2, 3, 4, 5, 6, 7]]]);
t('word-search', (r) => {
  const h = r.i(1, 4); const w = r.i(1, 4); const b = r.gs(h, w, 'ABC'); if (r.b(0.3)) return [b, r.s(r.i(1, 7), 'ABC')];
  let y = r.i(0, h - 1); let x = r.i(0, w - 1); let word = b[y][x]; const used = new Set([`${y},${x}`]);
  for (let k = r.i(0, 8); k > 0; k -= 1) { const [dy, dx] = r.p([[0, 1], [1, 0], [0, -1], [-1, 0]]); const at = `${y + dy},${x + dx}`; if (!b[y + dy]?.[x + dx] || (used.has(at) && r.b(0.8))) continue; y += dy; x += dx; used.add(at); word += b[y][x]; }
  return [b, word];
}, [[[['a']], 'a'], [[['a']], 'b'], [[['a', 'a']], 'aaa'], [[['A', 'B', 'C', 'E'], ['S', 'F', 'C', 'S'], ['A', 'D', 'E', 'E']], 'ABCCED'], [[['A', 'B', 'C', 'E'], ['S', 'F', 'C', 'S'], ['A', 'D', 'E', 'E']], 'ABCB'], [[['a', 'b'], ['c', 'd']], 'abcd'], [[['A', 'B', 'C', 'E'], ['S', 'F', 'E', 'S'], ['A', 'D', 'E', 'E']], 'ABCESEEEFS']], [['@fill(4,["A","A","A","A"])', '"AAAAAAAAAAAAAAB"']]);
t('remove-duplicates-from-sorted-array-ii', (r) => [r.up(r.i(1, 13), -2, 3)], [[[1]], [[1, 1]], [[1, 1, 1]], [[1, 1, 1, 2, 2, 3]], [[0, 0, 1, 1, 1, 1, 2, 3, 3]], [[1, 1, 1, 1, 1, 1]]], [['@sorted(@ints(30000,-10000,10000,3))'], ['@fill(30000,5)']]);
t('search-in-rotated-sorted-array-ii', (r) => { const s = r.up(r.i(1, 9), 0, 5); return [rotate(s, r.i(0, s.length - 1)), r.i(-1, 6)]; }, [[[1], 0], [[1, 0, 1, 1, 1], 0], [[1, 1, 1, 0, 1], 0], [[2, 5, 6, 0, 0, 1, 2], 3], [[1, 1, 1, 1], 2], [[3, 1, 1], 3], [[1, 1, 3, 1], 3]], [['@join(@fill(2500,1),[0],@fill(2499,1))', '0']]);
t('remove-duplicates-from-sorted-list-ii', (r) => [r.up(r.i(0, 10), -3, 5)], [[[]], [[1]], [[1, 1]], [[1, 1, 2]], [[1, 2, 2]], [[1, 1, 1, 2, 3]], [[1, 2, 3, 3, 4, 4, 5]], [[1, 1, 2, 2]]], [['@sorted(@ints(300,-100,100,3))']]);
t('remove-duplicates-from-sorted-list', (r) => [r.up(r.i(0, 10), -3, 5)], [[[]], [[1]], [[1, 1]], [[1, 1, 1]], [[1, 2, 2]], [[0, 0, 0, 0]]], [['@sorted(@ints(300,-100,100,3))']]);
t('largest-rectangle-in-histogram', (r) => [r.a(r.i(1, 11), 0, 7)], [[[0]], [[5]], [[2, 4]], [[4, 2]], [[2, 1, 5, 6, 2, 3]], [[1, 2, 3, 4, 5]], [[5, 4, 3, 2, 1]], [[2, 1, 2]], [[3, 6, 5, 7, 4, 8, 1, 0]]], [['@fill(100000,10000)'], ['@ints(100000,0,10000,6)'], ['@join(@range(50000,0,0),@range(10000,0),@reversed(@range(10000,0)))']]);
t('maximal-rectangle', (r) => [r.gs(r.i(1, 5), r.i(1, 6), r.p(['01', '0111']))], [[[['0']]], [[['1']]], [[['1', '1']]], [[['1'], ['1']]], [[['0', '1'], ['1', '0']]], [[['1', '0', '1', '0', '0'], ['1', '0', '1', '1', '1'], ['1', '1', '1', '1', '1'], ['1', '0', '0', '1', '0']]]], [['@letterGrid(200,200,"0111111111111111",3)'], ['@fill(200,@fill(200,"1"))']]);
t('partition-list', (r) => [r.a(r.i(0, 9), -4, 6), r.i(-5, 7)], [[[], 0], [[1], 0], [[1], 2], [[2, 1], 2], [[1, 4, 3, 2, 5, 2], 3], [[3, 3], 3]], [['@ints(200,-100,100,3)', '7']]);
t('scramble-string', (r) => {
  const scramble = (s: string): string => { if (s.length < 2) return s; const k = r.i(1, s.length - 1); const a = scramble(s.slice(0, k)); const b = scramble(s.slice(k)); return r.b() ? a + b : b + a; };
  const s = r.s(r.i(1, 8), 'abcde'); return [s, r.b(0.6) ? scramble(s) : r.sh([...s]).join('')];
}, [['a', 'a'], ['a', 'b'], ['great', 'rgeat'], ['abcde', 'caebd'], ['abcd', 'bdac'], ['abca', 'caba'.replace('caba', 'caab')]], [['"abcdefghijklmnopqrstuvwxyzabcd"', '"dcbazyxwvutsrqponmlkjihgfedcba"'], ['"aabbaabbaabbaabbaabbaabbaabbcc"', '"aabbaabbcaabbaabbaabbcaabbaabb"']]);
t('merge-sorted-array', (r) => { const m = r.i(0, 6); const n = r.i(m ? 0 : 1, 6); return [[...r.up(m, -9, 9), ...Array(n).fill(0)], m, r.up(n, -9, 9), n]; }, [[[1], 1, [], 0], [[0], 0, [1], 1], [[2, 0], 1, [1], 1], [[1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3], [[4, 5, 6, 0, 0, 0], 3, [1, 2, 3], 3], [[-1, 0, 0, 0], 2, [-1, 0], 2], [[0, 0, 3, 0, 0, 0], 3, [-1, 1, 1], 3]]);
t('gray-code', (r) => [r.i(1, 8)], [[1], [2], [3], [4], [8], [9]]);
t('subsets-ii', (r) => [r.a(r.i(1, 6), 0, 3)], [[[0]], [[1, 1]], [[1, 2, 2]], [[4, 4, 4, 1, 4]], [[2, 1, 2, 1, 3]]]);
t('decode-ways', (r) => [r.b(0.5) ? r.s(r.i(1, 10), '0123') : r.s(r.i(1, 10), '123456789')], [['0'], ['1'], ['10'], ['06'], ['27'], ['226'], ['100'], ['2101'], ['301'], ['11106'], ['26'], ['230'], ['1123']], [['@repeat(45,"1")'], ['@join(@repeat(44,"1"),"0")'], ['@join(@repeat(43,"2"),@repeat(50,"7"))']]);
t('reverse-linked-list-ii', (r) => { const l = r.a(r.i(1, 9), -20, 20); const a = r.i(1, l.length); return [l, a, r.i(a, l.length)]; }, [[[5], 1, 1], [[3, 5], 1, 2], [[1, 2, 3, 4, 5], 2, 4], [[1, 2, 3], 2, 3], [[1, 2, 3], 1, 3], [[1, 2, 3], 1, 2]], [['@ints(500,-500,500,3)', '2', '499']]);
t('restore-ip-addresses', (r) => [r.b(0.3) ? r.s(r.i(1, 14), '0123456789') : r.s(r.i(4, 9), '0125')], [['25525511135'], ['0000'], ['101023'], ['010010'], ['1'], ['255255255255'], ['256256256256'], ['2552552552551'], ['11111111111111111111'], ['99999999']]);
t('binary-tree-inorder-traversal', (r) => [r.t(r.i(0, 10), -9, 9)], [[[]], [[1]], [[1, null, 2, 3]]], [['@tree(100,-100,100,4)']]);
t('unique-binary-search-trees-ii', (r) => [r.i(1, 5)], [[1], [3], [4], [5]]);
t('unique-binary-search-trees', (r) => [r.i(1, 19)], [[1], [2], [3], [5], [10], [18], [19]]);
t('interleaving-string', (r) => {
  const a = r.s(r.i(0, 7), 'ab'); const b = r.s(r.i(0, 7), 'ab'); if (r.b(0.15)) return [a, b, r.s(r.i(0, 12), 'ab')];
  let i = 0; let j = 0; let c = ''; while (i < a.length || j < b.length) c += j >= b.length || (i < a.length && r.b()) ? a[i++] : b[j++];
  if (r.b(0.4) && c.length > 1) { const k = r.i(0, c.length - 2); c = c.slice(0, k) + c[k + 1] + c[k] + c.slice(k + 2); } return [a, b, c];
}, [['', '', ''], ['', 'b', 'b'], ['a', '', 'c'], ['aabcc', 'dbbca', 'aadbbcbcac'], ['aabcc', 'dbbca', 'aadbbbaccc'], ['a', 'b', 'a'], ['', '', 'a'], ['db', 'b', 'cbb']], [['@repeat(100,"a")', '@join(@repeat(99,"a"),"b")', '@join("b",@repeat(199,"a"))'], ['@repeat(50,"ab")', '@repeat(50,"ab")', '@repeat(100,"ab")']]);
t('validate-binary-search-tree', (r) => { const tree = r.bst(r.i(1, 9), -12, 12); if (r.b(0.55)) { const at = r.i(0, tree.length - 1); if (tree[at] !== null) tree[at] = r.i(-12, 12); } return [tree]; }, [[[0]], [[2, 1, 3]], [[1, 1]], [[5, 1, 4, null, null, 3, 6]], [[5, 4, 6, null, null, 3, 7]], [[MAX]], [[MIN, null, MAX]], [[2, 2, 2]], [[1, null, 1]], [[32, 26, 47, 19, null, null, 56, null, 27]]], [['@searchTree(@distinct(8000,-2000000000,2000000000,4))'], ['@chain(@range(900,1),"right")']]);
t('recover-binary-search-tree', (r) => { const tree = r.bst(r.i(2, 9), -12, 20); const at = tree.flatMap((x, i) => (x === null ? [] : [i])); const [a, b] = r.sh(at); [tree[a], tree[b]] = [tree[b], tree[a]]; return [tree]; }, [[[1, 3, null, null, 2]], [[3, 1, 4, null, null, 2]], [[0, 1]], [[2, null, 1]], [[1, 2, 3]], [[MAX, null, MIN]]]);
t('symmetric-tree', (r) => {
  const rows = [[r.i(0, 3) as number | null]]; for (let d = r.i(0, 3); d > 0; d -= 1) { const half = rows.at(-1)!.length === 1 ? 1 : rows.at(-1)!.length; const prev = rows.at(-1)!; const left = Array.from({ length: half }, (_x, i) => (prev[prev.length === 1 ? 0 : Math.floor(i / 2)] === null || r.b(0.25) ? null : r.i(0, 2))); rows.push([...left, ...[...left].reverse()]); }
  const heap = rows.flat(); if (r.b(0.45)) { const i = r.i(0, heap.length - 1); if (heap[i] !== null) heap[i] = r.i(0, 3); }
  const out: Array<number | null> = []; const q = [0]; for (const i of q) { const v = i < heap.length ? heap[i] : null; out.push(v); if (v !== null) q.push(2 * i + 1, 2 * i + 2); } while (out.length && out.at(-1) === null) out.pop(); return [out];
}, [[[1]], [[1, 2, 2, 3, 4, 4, 3]], [[1, 2, 2, null, 3, null, 3]], [[1, 2, 3]], [[1, 2]], [[1, 2, 2, 2, null, 2]], [[2, 3, 3, 4, 5, 5, 4, null, null, 8, 9, null, null, 9, 8]]], [['@fill(1000,5)'], ['@fill(511,5)']]);
t('binary-tree-level-order-traversal', (r) => [r.t(r.i(0, 11), -9, 9)], [[[]], [[1]], [[3, 9, 20, null, null, 15, 7]]], [['@tree(2000,-1000,1000,4)'], ['@chain(@range(900,1),"left")']]);
t('binary-tree-zigzag-level-order-traversal', (r) => [r.t(r.i(0, 14), -9, 9)], [[[]], [[1]], [[1, 2]], [[1, 2, 3, 4, null, null, 5]], [[3, 9, 20, null, null, 15, 7]]], [['@tree(2000,-100,100,4)']]);
t('maximum-depth-of-binary-tree', (r) => [r.t(r.i(0, 11), -9, 9)], [[[]], [[0]], [[1, null, 2]], [[3, 9, 20, null, null, 15, 7]]], [['@tree(10000,-100,100,4)'], ['@chain(@fill(900,1),"left")']]);
const walk = (r: { b: () => boolean; i: (a: number, b: number) => number }, values: number[]) => {
  const pre: number[] = []; const ino: number[] = []; const post: number[] = []; let at = 0;
  const go = (n: number) => { if (!n) return; const v = values[at++]; const left = r.i(0, n - 1); pre.push(v); go(left); ino.push(v); go(n - 1 - left); post.push(v); };
  go(values.length); return { pre, ino, post };
};
t('construct-binary-tree-from-preorder-and-inorder-traversal', (r) => { const { pre, ino } = walk(r, r.d(r.i(1, 9), -20, 20)); return [pre, ino]; }, [[[-1], [-1]], [[1, 2], [2, 1]], [[1, 2], [1, 2]], [[1, 2, 3], [3, 2, 1]]], [['@range(900,0)', '@reversed(@range(900,0))'], ['@range(900,0)', '@range(900,0)']]);
t('construct-binary-tree-from-inorder-and-postorder-traversal', (r) => { const { ino, post } = walk(r, r.d(r.i(1, 9), -20, 20)); return [ino, post]; }, [[[-1], [-1]], [[2, 1], [2, 1]], [[1, 2], [2, 1]], [[9, 3, 15, 20, 7], [9, 15, 7, 20, 3]]], [['@range(900,0)', '@reversed(@range(900,0))'], ['@range(900,0)', '@range(900,0)']]);
t('binary-tree-level-order-traversal-ii', (r) => [r.t(r.i(0, 11), -9, 9)], [[[]], [[1]], [[3, 9, 20, null, null, 15, 7]]], [['@tree(2000,-1000,1000,4)']]);
t('convert-sorted-array-to-binary-search-tree', (r) => [r.ud(r.i(1, 12), -20, 20)], [[[0]], [[1, 3]], [[-10, -3, 0, 5, 9]], [[1, 2, 3, 4, 5, 6, 7]]], [['@range(500,-1000,3)']]);
t('convert-sorted-list-to-binary-search-tree', (r) => [r.ud(r.i(0, 12), -20, 20)], [[[]], [[0]], [[1, 3]], [[-10, -3, 0, 5, 9]]], [['@range(500,-1000,3)']]);
t('balanced-binary-tree', (r) => [r.b(0.5) ? r.t(r.i(0, 8), -9, 9) : r.a(r.i(1, 9), 0, 9)], [[[]], [[1]], [[1, 2, 2, 3, 3, null, null, 4, 4]], [[1, 2, 2, 3, null, null, 3, 4, null, null, 4]], [[1, null, 2, null, 3]], [[1, 2, 3, 4, 5, 6, null, 8]]], [['@ints(5000,-10000,10000,3)'], ['@chain(@range(900,0),"left")']]);
t('minimum-depth-of-binary-tree', (r) => [r.t(r.i(0, 11), -9, 9)], [[[]], [[1]], [[2, null, 3, null, 4, null, 5, null, 6]], [[3, 9, 20, null, null, 15, 7]], [[1, 2]]], [['@tree(20000,-1000,1000,4)'], ['@chain(@range(900,0),"right")']]);
t('path-sum', (r) => { const tree = r.t(r.i(0, 9), -4, 6); return [tree, r.i(-6, 14)]; }, [[[], 0], [[1], 1], [[1, 2], 1], [[1, 2, 3], 5], [[1, 2], 0], [[5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1], 22], [[-2, null, -3], -5], [[1, -2, -3, 1, 3, -2, null, -1], -1]], [['@tree(5000,-1000,1000,4)', '997']]);
t('path-sum-ii', (r) => [r.t(r.i(0, 11), -2, 3), r.i(-3, 7)], [[[], 0], [[1], 1], [[1, 2], 1], [[1, 2, 3], 5], [[5, 4, 8, 11, null, 13, 4, 7, 2, null, null, 5, 1], 22], [[1, 1, 1, 1, 1, 1, 1], 3]], [['@tree(5000,-1000,1000,4)', '90']]);
t('flatten-binary-tree-to-linked-list', (r) => [r.t(r.i(0, 10), -9, 9)], [[[]], [[0]], [[1, 2, 5, 3, 4, null, 6]]], [['@tree(2000,-100,100,4)']]);
t('distinct-subsequences', (r) => [r.s(r.i(1, 11), 'abc'), r.s(r.i(1, 4), 'abc')], [['a', 'a'], ['a', 'b'], ['rabbbit', 'rabbit'], ['babgbag', 'bag'], ['a', 'aa'], ['aaaa', 'aa']], [['@repeat(333,"abc")', '"abc"'], ['@repeat(1000,"a")', '@repeat(998,"a")']]);
t('populating-next-right-pointers-in-each-node', (r) => [r.full(r.i(0, 4), -9, 9)], [[[]], [[1]], [[1, 2, 3]], [[1, 2, 3, 4, 5, 6, 7]]], [['@ints(4095,-1000,1000,3)']]);
t('populating-next-right-pointers-in-each-node-ii', (r) => [r.t(r.i(0, 12), -9, 9)], [[[]], [[1]], [[1, 2, 3, 4, 5, null, 7]], [[1, 2, 3, 4, null, null, 5, 6, null, null, 7]]], [['@tree(6000,-100,100,3)']]);
t('pascals-triangle', (r) => [r.i(1, 20)], [[1], [2], [3], [5], [10], [30]]);
t('pascals-triangle-ii', (r) => [r.i(0, 33)], [[0], [1], [2], [3], [30], [33]]);
t('triangle', (r) => [r.times(r.i(1, 6), (i) => r.a(i + 1, -9, 9))], [[[[-10]]], [[[1], [2, 3]]], [[[2], [3, 4], [6, 5, 7], [4, 1, 8, 3]]], [[[-1], [2, 3], [1, -1, -3]]]]);
t('best-time-to-buy-and-sell-stock', (r) => [r.a(r.i(1, 10), 0, 12)], [[[1]], [[1, 2]], [[2, 1]], [[7, 1, 5, 3, 6, 4]], [[7, 6, 4, 3, 1]], [[2, 4, 1]], [[3, 3]]], [['@ints(100000,0,10000,2)'], ['@reversed(@sorted(@ints(100000,0,10000,3)))']]);
t('best-time-to-buy-and-sell-stock-ii', (r) => [r.a(r.i(1, 10), 0, 12)], [[[1]], [[7, 1, 5, 3, 6, 4]], [[1, 2, 3, 4, 5]], [[5, 4, 3]], [[1, 1, 2]]], [['@ints(30000,0,10000,2)']]);
t('best-time-to-buy-and-sell-stock-iii', (r) => [r.a(r.i(1, 11), 0, 12)], [[[1]], [[3, 3, 5, 0, 0, 3, 1, 4]], [[1, 2, 3, 4, 5]], [[7, 6, 4, 3, 1]], [[1, 2, 4, 2, 5, 7, 2, 4, 9, 0]], [[6, 1, 3, 2, 4, 7]]], [['@ints(60000,0,100000,2)']]);
t('binary-tree-maximum-path-sum', (r) => [r.t(r.i(1, 9), -9, 7)], [[[-3]], [[1, 2, 3]], [[2, -1]], [[-10, 9, 20, null, null, 15, 7]], [[-1, -2, -3]], [[1, -2, 3]], [[5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1]]], [['@tree(30000,-1000,1000,3)']]);
t('valid-palindrome', (r) => { const h = r.s(r.i(0, 5), 'aB1'); const p = h + r.s(r.i(0, 1), 'aB1') + [...h].reverse().join(''); const mess = [...(r.b(0.35) ? r.s(r.i(1, 6), 'aB1') : p)].map((c) => (r.b(0.25) ? c + r.p(' ,:!') : c)).map((c) => (r.b(0.3) ? c.toUpperCase() : c)).join(''); return [mess || ' ']; }, [[' '], ['0P'], ['a.'], ['.,'], ['A man, a plan, a canal: Panama'], ['race a car'], ['ab_a'], ['`l;`` 1o1 ??;l`'], ['a_A'], ['9,8']], [['@join(@repeat(100000,"a"),@repeat(100000,"A"))'], ['@join(@repeat(66666,"a, "),"b")']]);
t('word-ladder-ii', (r) => { const n = r.i(2, 3); const w = r.uw(r.i(2, 12), n, n, 'abc'); const begin = r.s(n, 'abc'); let end = r.b(0.8) ? r.p(w) : r.s(n, 'abc'); while (end === begin) end = r.s(n, 'abc'); return [begin, end, w]; }, [['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log', 'cog']], ['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log']], ['a', 'c', ['a', 'b', 'c']], ['red', 'tax', ['ted', 'tex', 'red', 'tax', 'tad', 'den', 'rex', 'pee']]], [['"aaaaa"', '"zzzzz"', '@uniqueWords(110,5,5,"abz",4)']]);
t('word-ladder', (r) => { const n = r.i(2, 4); const w = r.uw(r.i(1, 14), n, n, 'abc'); const begin = r.s(n, 'abc'); let end = r.b(0.8) ? r.p(w) : r.s(n, 'abc'); while (end === begin) end = r.s(n, 'abc'); return [begin, end, w]; }, [['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log', 'cog']], ['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log']], ['a', 'c', ['a', 'b', 'c']], ['hot', 'dog', ['hot', 'dog']]], [['"aaaaa"', '"ggggg"', '@join(@uniqueWords(4999,5,5,"abcdef",4),["fffgf","ffggf","fgggf","ggggf","ggggg"])']]);
t('longest-consecutive-sequence', (r) => [r.a(r.i(0, 12), -5, 12)], [[[]], [[1]], [[0, 0]], [[100, 4, 200, 1, 3, 2]], [[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], [[1, 0, 1, 2]], [[-1e9, 1e9]]], [['@perm(100000,-50000,3)'], ['@scale(@perm(100000,0,3),2)'], ['@join(@fill(50000,0),@range(50000,0))']]);
t('sum-root-to-leaf-numbers', (r) => [r.t(r.i(1, 8), 0, 9)], [[[0]], [[1, 2, 3]], [[4, 9, 0, 5, 1]], [[1, 0]], [[0, 1]], [[1, null, 5]]], [['@ints(63,0,9,3)']]);
t('surrounded-regions', (r) => [r.gs(r.i(1, 6), r.i(1, 6), 'XO')], [[[['X']]], [[['O']]], [[['X', 'X', 'X', 'X'], ['X', 'O', 'O', 'X'], ['X', 'X', 'O', 'X'], ['X', 'O', 'X', 'X']]], [[['O', 'O', 'O'], ['O', 'O', 'O'], ['O', 'O', 'O']]], [[['X', 'X', 'X'], ['X', 'O', 'X'], ['X', 'X', 'X']]]], [['@letterGrid(200,200,"XXO",3)'], ['@letterGrid(200,200,"XO",3)']]);
t('palindrome-partitioning', (r) => [r.s(r.i(1, 7), 'ab')], [['a'], ['aab'], ['aaa'], ['abcba'], ['efe']], [['"aaaaaaa"']]);
t('palindrome-partitioning-ii', (r) => [r.s(r.i(1, 12), r.p(['ab', 'abc']))], [['a'], ['ab'], ['aab'], ['aaaa'], ['ababbbabbababa'], ['cabababcbc']], [['@text(1200,"ab",3)'], ['@repeat(1200,"a")']]);
t('clone-graph', (r) => { const n = r.i(1, 7); const adj: number[][] = r.times(n, () => []); const all = [...r.te(n, 1), ...r.ge(n, r.i(0, 4), 1)]; for (const [a, b] of all) if (!adj[a - 1].includes(b)) { adj[a - 1].push(b); adj[b - 1].push(a); } return [adj.map((l) => l.sort((x, y) => x - y))]; }, [[[]], [[[]]], [[[2, 4], [1, 3], [2, 4], [1, 3]]], [[[2], [1]]]]);
t('gas-station', (r) => { for (;;) { const n = r.i(1, 7); const gas = r.a(n, 0, 6); const cost = r.a(n, 0, 6); let ok = 0; for (let s = 0; s < n; s += 1) { let g = 0; let k = 0; for (; k < n; k += 1) { g += gas[(s + k) % n] - cost[(s + k) % n]; if (g < 0) break; } if (k === n) ok += 1; } if (ok === 1 || (ok === 0 && r.b(0.35))) return [gas, cost]; } }, [[[1, 2, 3, 4, 5], [3, 4, 5, 1, 2]], [[2, 3, 4], [3, 4, 3]], [[5], [4]], [[1], [2]], [[3, 1, 1], [1, 2, 2]], [[5, 1, 2, 3, 4], [4, 4, 1, 5, 1]]], [['@join(@fill(99999,0),[9999])', '@fill(100000,1)'], ['@fill(100000,1)', '@join(@fill(99999,1),[2])'], ['@join(@fill(50000,1),@fill(50000,3))', '@fill(100000,2)']]);
t('candy', (r) => [r.a(r.i(1, 11), 0, 6)], [[[0]], [[1, 0, 2]], [[1, 2, 2]], [[1, 3, 2, 2, 1]], [[1, 2, 87, 87, 87, 2, 1]], [[1, 6, 10, 8, 7, 3, 2]], [[1, 3, 4, 5, 2]]], [['@range(20000,0)'], ['@reversed(@range(20000,0))'], ['@ints(20000,0,20000,3)']]);
t('single-number', (r) => { const v = r.d(r.i(1, 6), -9, 9); return [r.sh([v[0], ...v.slice(1), ...v.slice(1)])]; }, [[[1]], [[2, 2, 1]], [[4, 1, 2, 1, 2]], [[-1]], [[0, 5, 5]]], [['@shuffle(@join(@range(14999,1),@range(14999,1),[-777]),4)']]);
t('single-number-ii', (r) => { const v = r.d(r.i(1, 5), -9, 9); return [r.sh([v[0], ...v.slice(1), ...v.slice(1), ...v.slice(1)])]; }, [[[5]], [[2, 2, 3, 2]], [[0, 1, 0, 1, 0, 1, 99]], [[MIN]], [[MAX, 1, 1, 1]], [[-2, -2, 1, -2]], [[MIN, -1, -1, -1]]], [['@shuffle(@join(@range(9999,1),@range(9999,1),@range(9999,1),[-777]),4)']]);
t('copy-list-with-random-pointer', (r) => { const n = r.i(0, 7); return [r.times(n, () => [r.i(-9, 9), r.b(0.25) ? null : r.i(0, n - 1)])]; }, [[[]], [[[7, null]]], [[[1, 0]]], [[[1, 1], [2, 1]]], [[[3, null], [3, 0], [3, null]]]], [['@table(1000,[[-10000,10000],[0,999]],4)']]);
t('word-break', (r) => { const w = r.uw(r.i(1, 4), 1, 4, 'ab'); return [r.b(0.7) ? r.times(r.i(1, 5), () => r.p(w)).join('') + (r.b(0.3) ? r.p('ab') : '') : r.s(r.i(1, 10), 'ab'), w]; }, [['a', ['a']], ['a', ['b']], ['leetcode', ['leet', 'code']], ['applepenapple', ['apple', 'pen']], ['catsandog', ['cats', 'dog', 'sand', 'and', 'cat']], ['cars', ['car', 'ca', 'rs']], ['aaaaaaa', ['aaaa', 'aaa']]], [['@join(@repeat(299,"a"),"b")', '["a","aa","aaa","aaaa","aaaaa","aaaaaa","aaaaaaa","aaaaaaaa"]']]);
t('word-break-ii', (r) => { const w = r.uw(r.i(1, 5), 1, 3, 'ab'); return [r.times(r.i(1, 5), () => r.p(w)).join('').slice(0, 11) || 'a', w]; }, [['a', ['a']], ['a', ['b']], ['catsanddog', ['cat', 'cats', 'and', 'sand', 'dog']], ['pineapplepenapple', ['apple', 'pen', 'applepen', 'pine', 'pineapple']], ['catsandog', ['cats', 'dog', 'sand', 'and', 'cat']]], [['"aaaaaaaaaaaaaaaaaaab"', '["a","aa","aaa","aaaa","aaaaa","aaaaaa","aaaaaaa","aaaaaaaa","aaaaaaaaa","aaaaaaaaaa"]']]);
t('linked-list-cycle', (r) => { const l = r.a(r.i(0, 8), -3, 3); return [l, l.length ? r.i(-1, l.length - 1) : -1]; }, [[[], -1], [[1], -1], [[1], 0], [[1, 2], 0], [[1, 1, 1, 1], -1], [[1, 2, 3], 2]], [['@fill(10000,5)', '-1'], ['@range(10000,0)', '9999']]);
t('linked-list-cycle-ii', (r) => { const l = r.a(r.i(0, 9), -3, 3); return [l, l.length ? r.i(-1, l.length - 1) : -1]; }, [[[], -1], [[1], -1], [[1, 2], 0], [[1, 1, 1, 1], -1], [[3, 2, 0, -4], 1], [[1, 2, 3], 2]], [['@fill(10000,5)', '-1'], ['@range(10000,0)', '7777']]);
t('reorder-list', (r) => [r.a(r.i(1, 9), 1, 20)], [[[1]], [[1, 2]], [[1, 2, 3]], [[1, 2, 3, 4]], [[1, 2, 3, 4, 5]]], [['@ints(50000,1,1000,3)']]);
t('binary-tree-preorder-traversal', (r) => [r.t(r.i(0, 10), -9, 9)], [[[]], [[1]], [[1, null, 2, 3]]], [['@tree(100,-100,100,4)']]);
t('binary-tree-postorder-traversal', (r) => [r.t(r.i(0, 10), -9, 9)], [[[]], [[1]], [[1, null, 2, 3]]], [['@tree(100,-100,100,4)']]);
t('lru-cache', (r) => r.calls('LRUCache', [r.i(1, 4)], r.i(4, 18), (add) => (r.b(0.55) ? add('put', r.i(0, 6), r.i(0, 99)) : add('get', r.i(0, 6)))), [[['LRUCache', 'put', 'put', 'put', 'put', 'get', 'get'], [[2], [2, 1], [1, 1], [2, 3], [4, 1], [1], [2]]], [['LRUCache', 'put', 'get', 'put', 'get', 'get'], [[1], [2, 1], [2], [3, 2], [2], [3]]]], [['@calls("LRUCache",[3000],40000,5,[["put",[[0,10000],[0,100000]]],["get",[[0,10000]]]])']]);
t('insertion-sort-list', (r) => [r.a(r.i(1, 9), -20, 20)], [[[1]], [[2, 1]], [[1, 1]], [[4, 2, 1, 3]], [[-1, 5, 3, 4, 0]]], [['@ints(1000,-5000,5000,4)']]);
t('sort-list', (r) => [r.a(r.i(0, 10), -20, 20)], [[[]], [[1]], [[2, 1]], [[4, 2, 1, 3]], [[3, 3, 1, 1]]], [['@ints(50000,-100000,100000,4)'], ['@reversed(@range(50000,0))']]);
t('max-points-on-a-line', (r) => [r.uniq(r.i(1, 9), () => [r.i(-3, 3), r.i(-3, 3)])], [[[[0, 0]]], [[[0, 0], [1, 1]]], [[[1, 1], [2, 2], [3, 3]]], [[[0, 0], [0, 5], [0, -3]]], [[[2, 3], [3, 3], [-5, 3]]], [[[1, 1], [3, 2], [5, 3], [4, 1], [2, 3], [1, 4]]], [[[0, 0], [10000, 9999], [9999, 9998]]], [[[-10000, -9999], [-9999, -9998], [0, 1], [5, 7]]]], [['@uniqueRows(@table(300,[[-10000,10000],[-10000,10000]],3))']]);
t('evaluate-reverse-polish-notation', (r) => {
  for (;;) {
    const out: string[] = []; const st: number[] = []; let ok = true;
    const k = r.i(1, 7); let nums = k; while (nums > 0 || st.length > 1) {
      if (nums > 0 && (st.length < 2 || r.b())) { const x = r.i(-20, 20); st.push(x); out.push(String(x)); nums -= 1; } else { const b = st.pop()!; const a = st.pop()!; const op = r.p('+-*/'); if (op === '/' && b === 0) { ok = false; break; } const v = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : Math.trunc(a / b); if (Math.abs(v) > 1e9) { ok = false; break; } st.push(v); out.push(op); }
    }
    if (ok) return [out];
  }
}, [[['18']], [['2', '1', '+', '3', '*']], [['4', '13', '5', '/', '+']], [['10', '6', '9', '3', '+', '-11', '*', '/', '*', '17', '+', '5', '+']], [['7', '-3', '/']], [['-7', '2', '/']]], [['@join(["1"],@repeat(4999,["3","+"]))']]);
t('reverse-words-in-a-string', (r) => [' '.repeat(r.i(0, 2)) + r.times(r.i(1, 5), () => r.s(r.i(1, 4), 'aB1') + ' '.repeat(r.i(1, 3))).join('').slice(0, r.b() ? undefined : -1)], [['a'], ['  hello world  '], ['a good   example'], ['the sky is blue'], [' x ']], [['@repeat(2500,"ab  ")'], ['@joined(@words(1500,1,6,"abcdefXYZ09",3)," ")']]);
t('maximum-product-subarray', (r) => [r.a(r.i(1, 9), -4, 4)], [[[-2]], [[0]], [[2, 3, -2, 4]], [[-2, 0, -1]], [[-2, 3, -4]], [[2, -5, -2, -4, 3]], [[0, 2]], [[-3, -1, -1]], [[-1, -2, -3, 0]]], [['@ints(20000,-1,1,3)'], ['@fill(20000,-1)'], ['@repeat(4000,[2,-3,0,-1,1])']]);
t('find-minimum-in-rotated-sorted-array', (r) => { const s = r.ud(r.i(1, 9), -20, 20); return [rotate(s, r.i(0, s.length - 1))]; }, [[[1]], [[2, 1]], [[1, 2]], [[3, 4, 5, 1, 2]], [[2, 3, 1]], [[11, 13, 15, 17]]], [['@join(@range(4000,0),@range(1000,-1000))']]);
t('find-minimum-in-rotated-sorted-array-ii', (r) => { const s = r.up(r.i(1, 9), -3, 3); return [rotate(s, r.i(0, s.length - 1))]; }, [[[1]], [[1, 1]], [[1, 3, 5]], [[2, 2, 2, 0, 1]], [[3, 1, 3]], [[3, 3, 1, 3]], [[1, 1, 1, 0, 1]], [[10, 1, 10, 10, 10]]], [['@join(@fill(4000,7),[3],@fill(999,7))']]);
t('min-stack', (r) => { let size = 0; return r.calls('MinStack', [], r.i(3, 16), (add) => { if (!size || r.b(0.5)) { size += 1; add('push', r.i(-5, 5)); } else { const m = r.p(['pop', 'top', 'getMin', 'getMin']); if (m === 'pop') size -= 1; add(m); } }); }, [[['MinStack', 'push', 'push', 'push', 'getMin', 'pop', 'top', 'getMin'], [[], [-2], [0], [-3], [], [], [], []]], [['MinStack', 'push', 'push', 'getMin', 'getMin', 'push', 'getMin', 'getMin', 'top', 'getMin', 'pop', 'getMin'], [[], [MIN], [MAX], [], [], [MIN], [], [], [], [], [], []]]], [['@join(["MinStack"],@fill(10000,"push"),@repeat(9000,["getMin","pop"]))', '@join([[]],@zip(@ints(10000,-2147483648,2147483647,3)),@fill(18000,[]))']]);
t('intersection-of-two-linked-lists', (r) => { const common = r.a(r.i(0, 4), 1, 9); const a = [...r.a(r.i(common.length ? 0 : 1, 4), 1, 9), ...common]; const b = [...r.a(r.i(common.length ? 0 : 1, 4), 1, 9), ...common]; return [a, b, common.length]; }, [[[1], [1], 0], [[4, 1, 8, 4, 5], [5, 6, 1, 8, 4, 5], 3], [[1, 2], [2], 1], [[2, 6, 4], [1, 5], 0]], [['@join(@fill(15000,7),@range(15000,1))', '@range(15000,1)', '15000'], ['@fill(30000,7)', '@fill(29999,7)', '0']]);
t('find-peak-element', (r) => { const l = [r.i(0, 9)]; for (let k = r.i(0, 8); k > 0; k -= 1) { let x = r.i(0, 9); while (x === l.at(-1)) x = r.i(0, 9); l.push(x); } return [l]; }, [[[1]], [[1, 2]], [[2, 1]], [[1, 2, 3, 1]], [[1, 2, 1, 3, 5, 6, 4]], [[MIN, MIN + 1]], [[MIN]]], [['@range(1000,0)'], ['@reversed(@range(1000,0))']]);
t('maximum-gap', (r) => [r.a(r.i(1, 9), 0, 30)], [[[10]], [[1, 1]], [[3, 6, 9, 1]], [[1, 10000000]], [[1, 1, 1, 1, 1, 5, 5, 5, 5, 5]], [[0, 1e9]]], [['@ints(100000,0,1000000000,3)'], ['@shuffle(@range(100000,0,9),3)']]);
t('compare-version-numbers', (r) => { const v = () => r.times(r.i(1, 4), () => '0'.repeat(r.i(0, 2)) + r.i(0, 2)).join('.'); return [v(), v()]; }, [['1.2', '1.10'], ['1.01', '1.001'], ['1.0', '1.0.0.0'], ['1', '1.1'], ['0.1', '1.1'], ['1.0.1', '1'], ['2147483647', '2147483646'], ['1.1', '1.0.9']], [['@join("1",@repeat(249,".0"))', '"1"']]);
t('fraction-to-recurring-decimal', (r) => [r.i(-60, 60), r.p([1, 2, 3, 6, 7, 8, 9, 11, 12, 13, 99, -4, -7, 333])], [[1, 2], [2, 1], [4, 333], [1, 5], [0, -5], [-50, 8], [7, -12], [1, 6], [-1, MIN], [MIN, -1], [MIN, 1], [1, 90], [-22, -2]], [['1', '1009']]);
t('two-sum-ii-input-array-is-sorted', (r) => { for (;;) { const n = r.up(r.i(2, 9), -12, 12); const target = r.i(-20, 20); const pairs: number[] = []; n.forEach((x, i) => n.slice(i + 1).forEach((y) => { if (x + y === target) pairs.push(x); })); if (pairs.length === 1) return [n, target]; } }, [[[2, 7, 11, 15], 9], [[2, 3, 4], 6], [[-1, 0], -1], [[0, 0, 3, 4], 0], [[5, 25, 75], 100]], [['@join([-1000,-999],@fill(29996,0),[500,998])', '-1']]);
