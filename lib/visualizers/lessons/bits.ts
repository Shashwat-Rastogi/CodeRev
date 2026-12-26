import { arr, aux, bitsView, lesson, plural, range, show } from '../trace';

const bin = (n: number, width: number) => (n >>> 0).toString(2).padStart(width, '0').slice(-width);
const widthFor = (values: number[]) => Math.max(4, ...values.map((v) => (v >>> 0).toString(2).length));
/** Columns (from the left) that hold a 1. */
const ones = (bits: string) => range(0, bits.length).filter((i) => bits[i] === '1');

const singleNumber = lesson({
  slug: 'single-number',
  focus: 'XOR cancels equal values, so only the unpaired one survives',
  code: ['answer = 0', 'for value in nums:', '  answer = answer ^ value', 'return answer'],
  time: 'O(n)', space: 'O(1)',
  sample: [4, 1, 2, 1, 2],
  inputText: 'nums = [4, 1, 2, 1, 2]',
  outputText: (r: number) => String(r),
  trace(t, nums): number {
    const width = widthFor(nums);
    let answer = 0;
    t.step(1, 'answer = 0', 'Start from 0. XOR with 0 changes nothing.', bitsView([{ label: 'answer', bits: bin(0, width) }], { aux: [aux('nums', nums)] }), { answer });
    nums.forEach((value, i) => {
      const before = answer;
      answer ^= value;
      const row = bin(value, width);
      t.step(3, `^ ${value}`, `${before} ^ ${value} = ${answer}. Every 1 in ${value} flips that bit of the answer.`, bitsView([{ label: 'answer', bits: bin(before, width) }, { label: `^ ${value}`, bits: row }, { label: 'new answer', bits: bin(answer, width) }], { active: ones(row), aux: [aux('nums', nums, [i])] }), { value, answer });
    });
    t.step(4, `single = ${answer}`, `Every value that appears twice has cancelled itself. ${answer} is left.`, bitsView([{ label: 'answer', bits: bin(answer, width) }], { active: ones(bin(answer, width)), aux: [aux('nums', nums, range(0, nums.length).filter((i) => nums[i] === answer))] }), { answer });
    return answer;
  },
});

const missingNumber = lesson({
  slug: 'missing-number',
  focus: 'XOR every index with every value: matching pairs cancel and the missing number stays',
  code: ['answer = n', 'for i, value in enumerate(nums):', '  answer = answer ^ i ^ value', 'return answer'],
  time: 'O(n)', space: 'O(1)',
  sample: [3, 0, 1, 4],
  inputText: 'nums = [3, 0, 1, 4]',
  outputText: (r: number) => `missing = ${r}`,
  trace(t, nums): number {
    const n = nums.length;
    const width = widthFor([n]);
    let answer = n;
    t.step(1, `answer = ${n}`, `The numbers should be 0 to ${n}. The indices cover 0 to ${n - 1}, so start with ${n} itself.`, bitsView([{ label: 'answer', bits: bin(n, width) }], { aux: [aux('nums', nums)] }), { n, answer });
    nums.forEach((value, i) => {
      const before = answer;
      answer = answer ^ i ^ value;
      t.step(3, `^ ${i} ^ ${value}`, `${before} ^ ${i} ^ ${value} = ${answer}.${i === value ? ' The index and the value are equal, so they cancel at once.' : ''}`, bitsView([{ label: 'answer', bits: bin(before, width) }, { label: `^ index ${i}`, bits: bin(i, width) }, { label: `^ value ${value}`, bits: bin(value, width) }, { label: 'new answer', bits: bin(answer, width) }], { active: ones(bin(before ^ answer, width)), aux: [aux('nums', nums, [i])] }), { i, value, answer });
    });
    t.step(4, `missing = ${answer}`, `Every number that is present was XORed twice and vanished. Only ${answer} was XORed once.`, bitsView([{ label: 'answer', bits: bin(answer, width) }], { active: ones(bin(answer, width)), aux: [aux('nums', nums)] }), { answer });
    return answer;
  },
});

const sumOfTwo = lesson({
  slug: 'sum-of-two-integers',
  focus: 'XOR adds without carrying, AND finds the carries; repeat until no carry is left',
  code: ['while b != 0:', '  carry = (a & b) << 1', '  a = a ^ b', '  b = carry', 'return a'],
  time: 'O(1) (at most 32 rounds)', space: 'O(1)',
  sample: { a: 5, b: 7 },
  inputText: 'a = 5, b = 7',
  outputText: (r: number) => `sum = ${r}`,
  trace(t, input): number {
    let { a, b } = input;
    const width = a < 0 || b < 0 ? 32 : Math.max(4, widthFor([a + b, a, b]));
    t.step(1, `${a} + ${b}`, 'Add the two numbers without using +.', bitsView([{ label: 'a', bits: bin(a, width) }, { label: 'b', bits: bin(b, width) }]), { a, b });
    let round = 0;
    while (b !== 0) {
      round += 1;
      const carry = (a & b) << 1;
      const sum = a ^ b;
      t.step(2, `round ${round}: carry`, `Columns where both bits are 1 produce a carry. a & b = ${a & b}, shifted left one place = ${carry}.`, bitsView([{ label: 'a', bits: bin(a, width) }, { label: 'b', bits: bin(b, width) }, { label: 'carry', bits: bin(carry, width) }], { active: ones(bin(a & b, width)) }), { a, b, carry });
      t.step(3, `round ${round}: add`, `a ^ b = ${sum} is the sum with carries ignored. It becomes a, and the carry ${carry} becomes b.`, bitsView([{ label: 'a', bits: bin(a, width) }, { label: 'b', bits: bin(b, width) }, { label: 'a ^ b', bits: bin(sum, width) }], { active: ones(bin(sum, width)) }), { a: sum, b: carry });
      a = sum;
      b = carry;
    }
    t.step(5, `sum = ${a}`, `No carry is left, so a holds the full sum: ${a}.`, bitsView([{ label: 'a', bits: bin(a, width) }, { label: 'b', bits: bin(0, width) }], { active: ones(bin(a, width)) }), { a, b: 0 });
    return a;
  },
});

const hammingWeight = lesson({
  slug: 'number-of-1-bits',
  focus: 'n & (n − 1) removes the lowest 1, so the number of rounds is the number of 1s',
  code: ['count = 0', 'while n != 0:', '  n = n & (n - 1)', '  count += 1', 'return count'],
  time: 'O(number of 1s)', space: 'O(1)',
  sample: 180,
  inputText: 'n = 180 (binary 10110100)',
  outputText: (r: number) => plural(r, 'set bit'),
  trace(t, input): number {
    let n = input >>> 0;
    const width = Math.max(8, widthFor([n]));
    let count = 0;
    t.step(1, 'count = 0', `${n} in binary is ${bin(n, width)}.`, bitsView([{ label: 'n', bits: bin(n, width) }]), { n, count });
    while (n !== 0) {
      const next = (n & (n - 1)) >>> 0;
      count += 1;
      const low = width - 1 - Math.round(Math.log2((n ^ next) >>> 0));
      t.step(3, `clear bit ${width - 1 - low}`, `Subtracting 1 flips the lowest 1 and every 0 to its right. ANDing with n clears that 1: ${n} becomes ${next}. count = ${count}.`, bitsView([{ label: 'n', bits: bin(n, width) }, { label: 'n − 1', bits: bin(n - 1, width) }, { label: 'n & (n − 1)', bits: bin(next, width) }], { active: [low] }), { n: next, count });
      n = next;
    }
    t.step(5, `count = ${count}`, `n is 0 after ${plural(count, 'round')}, so there were ${plural(count, 'set bit')}.`, bitsView([{ label: 'n', bits: bin(0, width) }]), { n, count });
    return count;
  },
});

const reverseBits = lesson({
  slug: 'reverse-bits',
  focus: 'Take bits off the right end of n and push them onto the right end of the answer',
  code: ['answer = 0', 'repeat 32 times:', '  answer = (answer << 1) | (n & 1)', '  n = n >> 1', 'return answer'],
  time: 'O(1) (32 rounds)', space: 'O(1)',
  sample: 43261596,
  inputText: 'n = 00000010100101000001111010011100 (43261596)',
  outputText: (r: number) => `${r} (${bin(r, 32)})`,
  trace(t, input): number {
    let n = input >>> 0;
    let answer = 0;
    t.step(1, 'answer = 0', 'Bits will leave n from the right and enter the answer from the right, so their order flips.', bitsView([{ label: 'n', bits: bin(n, 32) }, { label: 'answer', bits: bin(answer, 32) }]), { round: 0, answer });
    for (let round = 1; round <= 32; round += 1) {
      const bit = n & 1;
      answer = ((answer << 1) | bit) >>> 0;
      n >>>= 1;
      t.step(3, `bit ${round - 1} is ${bit}`, `Round ${round}: the lowest bit of n is ${bit}. Shift the answer left and put ${bit} at its right end, then drop that bit from n.`, bitsView([{ label: 'n', bits: bin(n, 32) }, { label: 'answer', bits: bin(answer, 32) }], { active: [31] }), { round, bit, answer });
    }
    t.step(5, 'reversed', `After 32 rounds, bit i of the input sits at bit 31 − i. The answer is ${answer}.`, bitsView([{ label: 'input', bits: bin(input, 32) }, { label: 'answer', bits: bin(answer, 32) }]), { answer });
    return answer;
  },
});

const countingBits = lesson({
  slug: 'counting-bits',
  focus: 'Remove the highest 1 from a number and you get a smaller number that is already counted',
  code: ['dp[0] = 0; offset = 1', 'for value from 1 to n:', '  if value == offset * 2: offset = value', '  dp[value] = 1 + dp[value - offset]', 'return dp'],
  time: 'O(n)', space: 'O(n)',
  sample: 8,
  inputText: 'n = 8',
  outputText: (r: number[]) => show(r),
  trace(t, n): number[] {
    const width = widthFor([n]);
    const dp: number[] = [0];
    let offset = 1;
    const view = (active: number[]) => arr(range(0, n + 1).map((i) => dp[i] ?? '·'), { active, done: range(0, dp.length).filter((i) => !active.includes(i)), labels: range(0, n + 1).map((i) => bin(i, width)) });
    t.step(1, 'dp[0] = 0', 'Zero has no 1 bits. The caption under each cell is its index in binary.', view([0]), { offset });
    for (let value = 1; value <= n; value += 1) {
      const doubled = value === offset * 2;
      if (doubled) offset = value;
      dp[value] = 1 + dp[value - offset];
      t.step(doubled ? 3 : 4, `dp[${value}] = ${dp[value]}`, `${doubled ? `${value} is a new power of two, so offset becomes ${value}. ` : ''}${bin(value, width)} without its highest 1 is ${value} - ${offset} = ${value - offset}, so dp[${value}] = 1 + dp[${value - offset}] = ${dp[value]}.`, view([value - offset, value]), { value, offset, 'dp[value]': dp[value] });
    }
    t.step(5, 'table full', `Every number from 0 to ${n} has its count of 1 bits.`, view([]), { n });
    return dp;
  },
});

export const bitLessons = [singleNumber, missingNumber, sumOfTwo, hammingWeight, reverseBits, countingBits];
