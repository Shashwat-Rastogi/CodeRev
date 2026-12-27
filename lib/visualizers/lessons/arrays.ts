import { arr, aux, chars, lesson, plural, range, show } from '../trace';

const entries = (map: Map<string | number, unknown>) => [...map].map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`);

const twoSum = lesson({
  slug: 'two-sum',
  focus: 'Remember every value already seen, so each new value can look up the partner it needs',
  code: ['seen = {}', 'for i, value in enumerate(nums):', '  need = target - value', '  if need in seen: return [seen[need], i]', '  seen[value] = i', 'return []'],
  time: 'O(n)', space: 'O(n)',
  sample: { nums: [11, 15, 2, 7], target: 9 },
  inputText: 'nums = [11, 15, 2, 7], target = 9',
  outputText: (r: number[]) => `indices ${show(r)}`,
  trace(t, { nums, target }): number[] {
    const seen = new Map<number, number>();
    const view = (i: number, active: number[] = [i]) => arr(nums, { active, done: range(0, i), pointers: { i }, aux: [aux('seen (value: index)', entries(seen))] });
    t.step(1, 'empty map', `We need two values that add up to ${target}. The map of seen values starts empty.`, arr(nums, { aux: [aux('seen (value: index)', [])] }), { target });
    for (let i = 0; i < nums.length; i += 1) {
      const need = target - nums[i];
      const match = seen.get(need);
      t.step(3, `need ${need}`, `nums[${i}] = ${nums[i]}, so its partner must be ${target} - ${nums[i]} = ${need}. ${match === undefined ? `${need} is not in the map yet.` : `${need} is in the map, at index ${match}.`}`, view(i), { target, value: nums[i], need });
      if (match !== undefined) {
        t.step(4, 'pair found', `nums[${match}] + nums[${i}] = ${nums[match]} + ${nums[i]} = ${target}.`, view(i, [match, i]), { target, answer: show([match, i]) });
        return [match, i];
      }
      seen.set(nums[i], i);
      t.step(5, `store ${nums[i]}`, `Store ${nums[i]} with index ${i} so that a later value can find it.`, view(i), { target, 'map size': seen.size });
    }
    t.step(6, 'no pair', `Every value was checked and no two add up to ${target}.`, arr(nums, { done: range(0, nums.length) }), { target });
    return [];
  },
});

const containsDuplicate = lesson({
  slug: 'contains-duplicate',
  focus: 'A set of the values seen so far answers "have I met this before?" in constant time',
  code: ['seen = set()', 'for value in nums:', '  if value in seen: return true', '  seen.add(value)', 'return false'],
  time: 'O(n)', space: 'O(n)',
  sample: [1, 2, 3, 1],
  inputText: 'nums = [1, 2, 3, 1]',
  outputText: (r: boolean) => String(r),
  trace(t, nums): boolean {
    const seen: number[] = [];
    const view = (i: number, hit?: number) => arr(nums, { active: hit === undefined ? [i] : [hit, i], done: range(0, i), pointers: { i }, aux: [aux('seen', seen, hit === undefined ? [] : [hit])] });
    t.step(1, 'empty set', 'Nothing has been seen yet.', arr(nums, { aux: [aux('seen', [])] }), { size: 0 });
    for (let i = 0; i < nums.length; i += 1) {
      const hit = seen.indexOf(nums[i]);
      if (hit >= 0) {
        t.step(3, `${nums[i]} repeats`, `${nums[i]} is already in the set (first seen at index ${hit}), so the array has a duplicate.`, view(i, hit), { value: nums[i], 'in seen': true });
        return true;
      }
      t.step(3, `check ${nums[i]}`, `Is ${nums[i]} in the set? No, this is its first appearance.`, view(i), { value: nums[i], 'in seen': false });
      seen.push(nums[i]);
      t.step(4, `add ${nums[i]}`, `Add ${nums[i]} to the set.`, view(i), { value: nums[i], size: seen.length });
    }
    t.step(5, 'all distinct', 'The scan finished without meeting a value twice.', arr(nums, { done: range(0, nums.length), aux: [aux('seen', seen)] }), { size: seen.length });
    return false;
  },
});

const validAnagram = lesson({
  slug: 'valid-anagram',
  focus: 'Count the letters of s, then spend those counts on t: an anagram spends every one exactly',
  code: ['if len(s) != len(t): return false', 'for c in s: count[c] += 1', 'for c in t:', '  if count[c] == 0: return false', '  count[c] -= 1', 'return true'],
  time: 'O(n)', space: 'O(k) for k distinct letters',
  sample: { s: 'anagram', t: 'nagaram' },
  inputText: 's = "anagram", t = "nagaram"',
  outputText: (r: boolean) => String(r),
  trace(tr, { s, t }): boolean {
    if (s.length !== t.length) {
      tr.step(1, 'lengths differ', `s has ${plural(s.length, 'letter')} and t has ${t.length}, so they cannot be anagrams.`, arr(chars(s), { aux: [aux('t', chars(t))] }), { 's length': s.length, 't length': t.length });
      return false;
    }
    tr.step(1, 'same length', `Both words have ${plural(s.length, 'letter')}, so they might be anagrams.`, arr(chars(s), { aux: [aux('t', chars(t))] }), { length: s.length });
    const count = new Map<string, number>();
    for (let i = 0; i < s.length; i += 1) {
      count.set(s[i], (count.get(s[i]) || 0) + 1);
      tr.step(2, `count "${s[i]}"`, `s[${i}] = "${s[i]}", so its count becomes ${count.get(s[i])}.`, arr(chars(s), { active: [i], done: range(0, i), pointers: { s: i }, aux: [aux('count', entries(count), [[...count.keys()].indexOf(s[i])])] }), { letter: s[i], count: count.get(s[i])! });
    }
    for (let i = 0; i < t.length; i += 1) {
      const left = count.get(t[i]) || 0;
      if (left === 0) {
        tr.step(4, `no "${t[i]}" left`, `t[${i}] = "${t[i]}", but no "${t[i]}" remains from s. The words are not anagrams.`, arr(chars(t), { active: [i], done: range(0, i), pointers: { t: i }, aux: [aux('count', entries(count))] }), { letter: t[i], count: 0 });
        return false;
      }
      count.set(t[i], left - 1);
      tr.step(5, `spend "${t[i]}"`, `t[${i}] = "${t[i]}" uses one up: its count goes from ${left} to ${left - 1}.`, arr(chars(t), { active: [i], done: range(0, i), pointers: { t: i }, aux: [aux('count', entries(count), [[...count.keys()].indexOf(t[i])])] }), { letter: t[i], count: left - 1 });
    }
    tr.step(6, 'all counts zero', 'Every letter of s was used exactly once by t.', arr(chars(t), { done: range(0, t.length), aux: [aux('count', entries(count))] }), { answer: true });
    return true;
  },
});

const groupAnagrams = lesson({
  slug: 'group-anagrams',
  focus: 'Sorting the letters gives every anagram the same key, so a map can gather them',
  code: ['groups = {}', 'for word in words:', '  key = sorted(word)', '  groups[key].append(word)', 'return groups.values()'],
  time: 'O(n · k log k)', space: 'O(n · k)',
  sample: ['eat', 'tea', 'tan', 'ate', 'nat', 'bat'],
  inputText: 'words = ["eat", "tea", "tan", "ate", "nat", "bat"]',
  outputText: (r: string[][]) => show(r),
  trace(t, words): string[][] {
    const groups = new Map<string, string[]>();
    const view = (i: number, key?: string) => arr(words, { active: [i], done: range(0, i), pointers: { word: i }, aux: [aux('groups (key: words)', entries(groups), key !== undefined && groups.has(key) ? [[...groups.keys()].indexOf(key)] : [])] });
    t.step(1, 'empty map', 'Start with no groups.', arr(words, { aux: [aux('groups (key: words)', [])] }), { words: words.length });
    words.forEach((word, i) => {
      const key = [...word].sort().join('');
      const known = groups.has(key);
      t.step(3, `key "${key}"`, `Sorting the letters of "${word}" gives "${key}". ${known ? 'That key already has a group.' : 'That key is new.'}`, view(i, key), { word, key });
      groups.set(key, [...(groups.get(key) || []), word]);
      t.step(4, `file "${word}"`, known ? `Add "${word}" to the "${key}" group, which now holds ${plural(groups.get(key)!.length, 'word')}.` : `Open a new "${key}" group with "${word}".`, view(i, key), { word, key, groups: groups.size });
    });
    t.step(5, plural(groups.size, 'group'), `Each map entry is one set of anagrams: ${plural(groups.size, 'group')} in total.`, arr(words, { done: range(0, words.length), aux: [aux('groups (key: words)', entries(groups))] }), { groups: groups.size });
    return [...groups.values()];
  },
});

const moveZeroes = lesson({
  slug: 'move-zeroes',
  focus: 'write marks where the next non-zero value belongs; read goes looking for one',
  code: ['write = 0', 'for read in range(n):', '  if nums[read] != 0:', '    swap(nums[write], nums[read])', '    write += 1', 'return nums'],
  time: 'O(n)', space: 'O(1)',
  sample: [0, 1, 0, 3, 12],
  inputText: 'nums = [0, 1, 0, 3, 12]',
  outputText: (r: number[]) => show(r),
  trace(t, nums): number[] {
    let write = 0;
    t.step(1, 'write = 0', 'Everything left of write is non-zero and in its final place. Right now that is nothing.', arr(nums, { pointers: { write } }), { write });
    for (let read = 0; read < nums.length; read += 1) {
      const value = nums[read];
      if (value === 0) {
        t.step(3, 'skip a zero', `nums[${read}] is 0, so only read moves on. write stays at ${write}.`, arr(nums, { active: [read], done: range(0, write), pointers: { write, read } }), { read, write, value });
        continue;
      }
      t.step(3, `found ${value}`, `nums[${read}] = ${value} is non-zero. It belongs at index ${write}.`, arr(nums, { active: [read, write], done: range(0, write), pointers: { write, read } }), { read, write, value });
      [nums[write], nums[read]] = [nums[read], nums[write]];
      t.step(4, read === write ? `${value} stays` : `swap ${write} and ${read}`, read === write ? `read and write are both ${read}, so ${value} is already in place. write moves to ${write + 1}.` : `Swap index ${write} with index ${read}: ${value} moves forward and the zero moves back. write moves to ${write + 1}.`, arr(nums, { active: [write, read], done: range(0, write), pointers: { write, read } }), { read, write: write + 1 });
      write += 1;
    }
    t.step(6, 'zeros at the end', `The first ${plural(write, 'position')} hold the non-zero values in their original order, and the rest are zeros.`, arr(nums, { done: range(0, write) }), { 'non-zero': write });
    return nums;
  },
});

const validPalindrome = lesson({
  slug: 'valid-palindrome',
  focus: 'Walk inward from both ends, skip anything that is not a letter or digit, and compare what is left',
  code: ['left = 0; right = n - 1', 'while left < right:', '  if s[left] is not alphanumeric: left += 1', '  elif s[right] is not alphanumeric: right -= 1', '  elif lower(s[left]) != lower(s[right]): return false', '  else: left += 1; right -= 1', 'return true'],
  time: 'O(n)', space: 'O(1)',
  sample: 'No lemon, no melon',
  inputText: 's = "No lemon, no melon"',
  outputText: (r: boolean) => String(r),
  trace(t, s): boolean {
    const cells = chars(s);
    const ok = (c: string) => /[a-z0-9]/i.test(c);
    let left = 0;
    let right = s.length - 1;
    const view = (active: number[]) => arr(cells, { active, done: [...range(0, left), ...range(right + 1, s.length)], pointers: { L: left, R: right } });
    t.step(1, 'both ends', 'Place one pointer on the first character and one on the last.', view(s ? [left, right] : []), { left, right });
    while (left < right) {
      if (!ok(s[left])) {
        t.step(3, 'skip on the left', `"${cells[left]}" at index ${left} is not a letter or digit, so left moves on.`, view([left]), { left, right });
        left += 1;
      } else if (!ok(s[right])) {
        t.step(4, 'skip on the right', `"${cells[right]}" at index ${right} is not a letter or digit, so right moves in.`, view([right]), { left, right });
        right -= 1;
      } else if (s[left].toLowerCase() !== s[right].toLowerCase()) {
        t.step(5, 'mismatch', `"${s[left]}" and "${s[right]}" differ, so this is not a palindrome.`, view([left, right]), { left, right });
        return false;
      } else {
        t.step(6, `"${s[left].toLowerCase()}" matches`, `Ignoring case, "${s[left]}" equals "${s[right]}". Move both pointers inward.`, view([left, right]), { left, right });
        left += 1;
        right -= 1;
      }
    }
    t.step(7, 'pointers met', 'Every compared pair matched, so the text reads the same both ways.', arr(cells, { done: range(0, s.length) }), { left, right });
    return true;
  },
});

const validTriangle = lesson({
  slug: 'valid-triangle-number',
  focus: 'With sides sorted and the largest fixed, one successful pair proves a whole run of pairs',
  code: ['sort(nums); count = 0', 'for k from n - 1 down to 2:', '  left = 0; right = k - 1', '  while left < right:', '    if nums[left] + nums[right] > nums[k]:', '      count += right - left; right -= 1', '    else: left += 1', 'return count'],
  time: 'O(n²)', space: 'O(1)',
  sample: [4, 2, 3, 2, 5],
  inputText: 'nums = [4, 2, 3, 2, 5]',
  outputText: (r: number) => plural(r, 'triangle'),
  trace(t, nums): number {
    nums.sort((a, b) => a - b);
    let count = 0;
    t.step(1, 'sort the sides', `Sorted: ${show(nums)}. Now a triple is a triangle exactly when its two smaller sides add up to more than the largest.`, arr(nums), { count });
    for (let k = nums.length - 1; k >= 2; k -= 1) {
      let left = 0;
      let right = k - 1;
      while (left < right) {
        const sum = nums[left] + nums[right];
        const view = arr(nums, { active: [left, right, k], dim: range(k + 1, nums.length), pointers: { L: left, R: right, k } });
        if (sum > nums[k]) {
          count += right - left;
          t.step(6, `+${right - left}`, `${nums[left]} + ${nums[right]} = ${sum} > ${nums[k]}. Any left side from index ${left} to ${right - 1} works with this right side, so add ${right - left}.`, view, { sum, largest: nums[k], count });
          right -= 1;
        } else {
          t.step(7, 'too short', `${nums[left]} + ${nums[right]} = ${sum} is not more than ${nums[k]}. A longer left side is needed.`, view, { sum, largest: nums[k], count });
          left += 1;
        }
      }
    }
    t.step(8, `count = ${count}`, `Every choice of largest side has been tried: ${plural(count, 'valid triangle')}.`, arr(nums, { done: range(0, nums.length) }), { count });
    return count;
  },
});

const sortColors = lesson({
  slug: 'sort-colors',
  focus: 'Three pointers keep 0s on the left, 2s on the right, and shrink the unknown part between them',
  code: ['low = 0; mid = 0; high = n - 1', 'while mid <= high:', '  if nums[mid] == 0: swap(low, mid); low += 1; mid += 1', '  elif nums[mid] == 1: mid += 1', '  else: swap(mid, high); high -= 1', 'return nums'],
  time: 'O(n)', space: 'O(1)',
  sample: [2, 0, 2, 1, 1, 0],
  inputText: 'nums = [2, 0, 2, 1, 1, 0]',
  outputText: (r: number[]) => show(r),
  trace(t, nums): number[] {
    let low = 0;
    let mid = 0;
    let high = nums.length - 1;
    const view = (active: number[]) => arr(nums, { active, done: [...range(0, low), ...range(high + 1, nums.length)], pointers: { low, mid, high } });
    t.step(1, 'all unknown', 'Everything from mid to high is still unsorted.', view([]), { low, mid, high });
    while (mid <= high) {
      const value = nums[mid];
      const at = mid;
      if (value === 0) {
        const to = low;
        [nums[low], nums[mid]] = [nums[mid], nums[low]];
        low += 1;
        mid += 1;
        t.step(3, '0 goes left', `nums[${at}] was 0. ${to === at ? `It is already at low (${to})` : `Swap it with index ${to}`}, then move low and mid forward.`, view([to, at]), { low, mid, high });
      } else if (value === 1) {
        mid += 1;
        t.step(4, '1 stays', `nums[${at}] is 1, which belongs in the middle. Only mid moves.`, view([at]), { low, mid, high });
      } else {
        const to = high;
        [nums[mid], nums[high]] = [nums[high], nums[mid]];
        high -= 1;
        t.step(5, '2 goes right', `nums[${at}] was 2. ${to === at ? `It is already at high (${to})` : `Swap it with index ${to}`}, then pull high in. mid stays, because the value that arrived is unchecked.`, view([at, to]), { low, mid, high });
      }
    }
    t.step(6, 'sorted', 'mid has passed high, so nothing is left to sort.', arr(nums, { done: range(0, nums.length) }), { low, mid, high });
    return nums;
  },
});

const permutationInString = lesson({
  slug: 'permutation-in-string',
  focus: 'A permutation of s1 is any window of the same length with the same letter counts',
  code: ['need = counts(s1); k = len(s1)', 'window = counts(s2[0:k])', 'for right in range(k - 1, len(s2)):', '  if right >= k: add s2[right]; remove s2[right - k]', '  if window == need: return true', 'return false'],
  time: 'O(n)', space: 'O(1) (26 letters)',
  sample: { s1: 'ab', s2: 'eidbaooo' },
  inputText: 's1 = "ab", s2 = "eidbaooo"',
  outputText: (r: boolean) => String(r),
  trace(t, { s1, s2 }): boolean {
    const k = s1.length;
    const counts = (text: string) => entries(new Map([...new Set(text)].sort().map((c) => [c, [...text].filter((x) => x === c).length])));
    const need = counts(s1);
    t.step(1, 'count s1', `Any permutation of "${s1}" has ${plural(k, 'letter')} with counts ${need.join(', ')}.`, arr(chars(s2), { aux: [aux('need', need)] }), { k });
    if (k > s2.length) {
      t.step(6, 'too short', `s2 has only ${plural(s2.length, 'letter')}, so no window of ${k} fits.`, arr(chars(s2), { aux: [aux('need', need)] }), { k });
      return false;
    }
    for (let right = k - 1; right < s2.length; right += 1) {
      const left = right - k + 1;
      const window = counts(s2.slice(left, right + 1));
      const match = window.join() === need.join();
      const view = arr(chars(s2), { active: range(left, right + 1), pointers: { L: left, R: right }, aux: [aux('need', need), aux('window', window)] });
      t.step(left === 0 ? 2 : 4, left === 0 ? 'first window' : `+${s2[right]} −${s2[left - 1]}`, `${left === 0 ? `The first window is "${s2.slice(0, k)}".` : `Slide by one: "${s2[right]}" enters and "${s2[left - 1]}" leaves, giving "${s2.slice(left, right + 1)}".`} ${match ? 'Its counts match.' : 'Its counts do not match.'}`, view, { window: s2.slice(left, right + 1), match });
      if (match) {
        t.step(5, 'match', `"${s2.slice(left, right + 1)}" is a permutation of "${s1}", at indices ${left} to ${right}.`, view, { window: s2.slice(left, right + 1), answer: true });
        return true;
      }
    }
    t.step(6, 'no match', 'No window has the right counts.', arr(chars(s2), { dim: range(0, s2.length), aux: [aux('need', need)] }), { answer: false });
    return false;
  },
});

const slidingWindowMaximum = lesson({
  slug: 'sliding-window-maximum',
  focus: 'Keep indices whose values decrease: the front is always the maximum of the window',
  code: ['deque = []; answer = []', 'for i, value in enumerate(nums):', '  if deque[0] <= i - k: deque.popleft()', '  while nums[deque[-1]] <= value: deque.pop()', '  deque.append(i)', '  if i >= k - 1: answer.append(nums[deque[0]])', 'return answer'],
  time: 'O(n)', space: 'O(k)',
  sample: { nums: [1, 3, -1, -3, 5, 3, 6, 7], k: 3 },
  inputText: 'nums = [1, 3, -1, -3, 5, 3, 6, 7], k = 3',
  outputText: (r: number[]) => show(r),
  trace(t, { nums, k }): number[] {
    const deque: number[] = [];
    const answer: number[] = [];
    const rows = () => [aux('deque (index: value)', deque.map((i) => `${i}: ${nums[i]}`), deque.length ? [0] : []), aux('answer', answer)];
    t.step(1, 'empty deque', `Windows hold ${plural(k, 'value')}. The deque and the answer start empty.`, arr(nums, { aux: rows() }), { k });
    for (let i = 0; i < nums.length; i += 1) {
      const notes: string[] = [];
      if (deque.length && deque[0] <= i - k) notes.push(`Index ${deque.shift()} left the window, so it leaves the front.`);
      const popped: number[] = [];
      while (deque.length && nums[deque[deque.length - 1]] <= nums[i]) popped.push(nums[deque.pop()!]);
      if (popped.length) notes.push(`${popped.join(' and ')} can never be a maximum again, because ${nums[i]} is at least as large and stays longer.`);
      deque.push(i);
      const lo = Math.max(0, i - k + 1);
      t.step(popped.length ? 4 : 5, `add ${nums[i]}`, `${notes.length ? `${notes.join(' ')} Append` : 'Nothing has to leave the deque. Append'} index ${i} (value ${nums[i]}).`, arr(nums, { active: range(lo, i + 1), pointers: { L: lo, i }, aux: rows() }), { i, value: nums[i], front: nums[deque[0]] });
      if (i >= k - 1) {
        answer.push(nums[deque[0]]);
        t.step(6, `max = ${nums[deque[0]]}`, `The window [${lo}..${i}] is full. Its maximum is at the front of the deque: ${nums[deque[0]]}.`, arr(nums, { active: [deque[0]], done: range(lo, i + 1), pointers: { L: lo, i }, aux: rows() }), { window: `${lo}..${i}`, max: nums[deque[0]] });
      }
    }
    t.step(7, 'done', `${plural(answer.length, 'window')} produced ${plural(answer.length, 'maximum')}.`.replace('maximums', 'maxima'), arr(nums, { aux: rows() }), { windows: answer.length });
    return answer;
  },
});

const subarraySum = lesson({
  slug: 'subarray-sum-equals-k',
  focus: 'A subarray sums to k exactly when two prefix sums differ by k',
  code: ['seen = {0: 1}; prefix = 0; count = 0', 'for value in nums:', '  prefix += value', '  count += seen.get(prefix - k, 0)', '  seen[prefix] += 1', 'return count'],
  time: 'O(n)', space: 'O(n)',
  sample: { nums: [1, 2, 3, -3, 3], k: 3 },
  inputText: 'nums = [1, 2, 3, -3, 3], k = 3',
  outputText: (r: number) => plural(r, 'subarray'),
  trace(t, { nums, k }): number {
    const seen = new Map<number, number>([[0, 1]]);
    let prefix = 0;
    let count = 0;
    const rows = (key?: number) => [aux('seen (prefix sum: times)', entries(seen), key !== undefined && seen.has(key) ? [[...seen.keys()].indexOf(key)] : [])];
    t.step(1, 'empty prefix', 'The empty prefix has sum 0, and it has been seen once.', arr(nums, { aux: rows() }), { k, count });
    nums.forEach((value, i) => {
      prefix += value;
      const found = seen.get(prefix - k) || 0;
      count += found;
      t.step(4, `look up ${prefix - k}`, `Adding ${value} makes the prefix sum ${prefix}. Prefix ${prefix - k} was seen ${plural(found, 'time')}, so ${found === 0 ? `no subarray ending here sums to ${k}` : `${plural(found, 'subarray')} ending at index ${i} sum${found === 1 ? 's' : ''} to ${k}`}.`, arr(nums, { active: [i], done: range(0, i), pointers: { i }, aux: rows(prefix - k) }), { prefix, 'prefix - k': prefix - k, count });
      seen.set(prefix, (seen.get(prefix) || 0) + 1);
      t.step(5, `store ${prefix}`, `Prefix sum ${prefix} has now been seen ${plural(seen.get(prefix)!, 'time')}.`, arr(nums, { active: [i], done: range(0, i), pointers: { i }, aux: rows(prefix) }), { prefix, count });
    });
    t.step(6, `count = ${count}`, `In total, ${plural(count, 'subarray')} sum${count === 1 ? 's' : ''} to ${k}.`, arr(nums, { done: range(0, nums.length), aux: rows() }), { k, count });
    return count;
  },
});

const binarySearch = lesson({
  slug: 'binary-search',
  focus: 'Every comparison with the middle value throws away half of a sorted range',
  code: ['left = 0; right = n - 1', 'while left <= right:', '  mid = (left + right) // 2', '  if nums[mid] == target: return mid', '  if nums[mid] < target: left = mid + 1', '  else: right = mid - 1', 'return -1'],
  time: 'O(log n)', space: 'O(1)',
  sample: { nums: [-1, 0, 3, 5, 9, 12, 17, 20], target: 12 },
  inputText: 'nums = [-1, 0, 3, 5, 9, 12, 17, 20], target = 12',
  outputText: (r: number) => (r < 0 ? '-1 (not found)' : `index ${r}`),
  trace(t, { nums, target }): number {
    let left = 0;
    let right = nums.length - 1;
    const outside = () => [...range(0, left), ...range(right + 1, nums.length)];
    t.step(1, 'whole array', `Search for ${target}. The range starts as the whole array.`, arr(nums, { pointers: { L: left, R: right } }), { target, left, right });
    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      t.step(3, `mid = ${mid}`, `The middle of ${left}..${right} is index ${mid}, which holds ${nums[mid]}.`, arr(nums, { active: [mid], dim: outside(), pointers: { L: left, mid, R: right } }), { target, left, mid, right });
      if (nums[mid] === target) {
        t.step(4, 'found', `nums[${mid}] is ${target}. Return ${mid}.`, arr(nums, { active: [mid], dim: outside(), pointers: { mid } }), { target, answer: mid });
        return mid;
      }
      if (nums[mid] < target) {
        left = mid + 1;
        t.step(5, 'keep the right half', `${nums[mid]} < ${target}, so index ${mid} and everything left of it is too small. left becomes ${left}.`, arr(nums, { dim: outside(), pointers: { L: left, R: right } }), { target, left, right });
      } else {
        right = mid - 1;
        t.step(6, 'keep the left half', `${nums[mid]} > ${target}, so index ${mid} and everything right of it is too large. right becomes ${right}.`, arr(nums, { dim: outside(), pointers: { L: left, R: right } }), { target, left, right });
      }
    }
    t.step(7, 'not found', `left passed right, so ${target} is not in the array.`, arr(nums, { dim: range(0, nums.length) }), { target, answer: -1 });
    return -1;
  },
});

const splitArray = lesson({
  slug: 'split-array-largest-sum',
  focus: 'Binary search the answer itself: is a limit big enough to split the array into k parts?',
  code: ['lo = max(nums); hi = sum(nums)', 'while lo < hi:', '  mid = (lo + hi) // 2', '  parts = greedy_parts(nums, limit = mid)', '  if parts <= k: hi = mid', '  else: lo = mid + 1', 'return lo'],
  time: 'O(n log(sum))', space: 'O(1)',
  sample: { nums: [7, 2, 5, 10, 8], k: 2 },
  inputText: 'nums = [7, 2, 5, 10, 8], k = 2',
  outputText: (r: number) => `smallest largest sum = ${r}`,
  trace(t, { nums, k }): number {
    let lo = Math.max(...nums);
    let hi = nums.reduce((a, b) => a + b, 0);
    const split = (limit: number) => {
      const parts: number[][] = [[]];
      let sum = 0;
      for (const value of nums) {
        if (sum + value > limit) {
          parts.push([]);
          sum = 0;
        }
        parts[parts.length - 1].push(value);
        sum += value;
      }
      return parts;
    };
    const rows = (parts: number[][]) => [aux('parts (sum)', parts.map((p) => `${p.join(' + ')} = ${p.reduce((a, b) => a + b, 0)}`))];
    t.step(1, `${lo} to ${hi}`, `The answer is at least the largest value (${lo}) and at most the total (${hi}).`, arr(nums), { k, lo, hi });
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      const parts = split(mid);
      t.step(4, `try ${mid}`, `Fill parts from the left without going over ${mid}: that takes ${plural(parts.length, 'part')}.`, arr(nums, { aux: rows(parts) }), { lo, hi, limit: mid, parts: parts.length });
      if (parts.length <= k) {
        hi = mid;
        t.step(5, `${mid} works`, `${parts.length} is within the allowed ${k}, so ${mid} is enough. Try smaller: hi becomes ${hi}.`, arr(nums, { aux: rows(parts) }), { lo, hi, k });
      } else {
        lo = mid + 1;
        t.step(6, `${mid} is too small`, `${parts.length} parts is more than ${k}, so the limit must be larger: lo becomes ${lo}.`, arr(nums, { aux: rows(parts) }), { lo, hi, k });
      }
    }
    t.step(7, `answer = ${lo}`, `lo and hi met at ${lo}. No smaller limit fits in ${plural(k, 'part')}.`, arr(nums, { done: range(0, nums.length), aux: rows(split(lo)) }), { k, answer: lo });
    return lo;
  },
});

const kClosest = lesson({
  slug: 'find-k-closest-elements',
  focus: 'The answer is a window of k neighbours, so binary search where that window starts',
  code: ['left = 0; right = n - k', 'while left < right:', '  mid = (left + right) // 2', '  if x - arr[mid] > arr[mid + k] - x: left = mid + 1', '  else: right = mid', 'return arr[left : left + k]'],
  time: 'O(log(n − k) + k)', space: 'O(1)',
  sample: { nums: [1, 3, 4, 6, 7, 9, 12, 15], k: 3, x: 8 },
  inputText: 'arr = [1, 3, 4, 6, 7, 9, 12, 15], k = 3, x = 8',
  outputText: (r: number[]) => show(r),
  trace(t, { nums, k, x }): number[] {
    let left = 0;
    let right = nums.length - k;
    t.step(1, `starts 0..${right}`, `A window of ${k} can start anywhere from index 0 to ${right}.`, arr(nums, { pointers: { left, right } }), { x, k, left, right });
    while (left < right) {
      const mid = Math.floor((left + right) / 2);
      const a = x - nums[mid];
      const b = nums[mid + k] - x;
      t.step(3, `window at ${mid}`, `Compare starting at ${mid} with starting one later. That choice is between keeping ${nums[mid]} and keeping ${nums[mid + k]}.`, arr(nums, { active: [mid, mid + k], done: range(mid + 1, mid + k), pointers: { mid, 'mid+k': mid + k } }), { x, left, mid, right });
      if (a > b) {
        left = mid + 1;
        t.step(4, 'move right', `x - ${nums[mid]} = ${a} is more than ${nums[mid + k]} - x = ${b}. ${nums[mid + k]} is closer, so the window starts after ${mid}.`, arr(nums, { dim: range(0, left), pointers: { left, right } }), { x, left, right });
      } else {
        right = mid;
        t.step(5, 'stay left', `x - ${nums[mid]} = ${a} is not more than ${nums[mid + k]} - x = ${b}. Keep ${nums[mid]}, so the window starts at ${mid} or earlier.`, arr(nums, { dim: range(mid + k, nums.length), pointers: { left, right } }), { x, left, right });
      }
    }
    const result = nums.slice(left, left + k);
    t.step(6, `start = ${left}`, `The window starts at index ${left}: ${show(result)} are the ${k} closest to ${x}.`, arr(nums, { active: range(left, left + k) }), { x, k, start: left });
    return result;
  },
});

export const arrayLessons = [twoSum, containsDuplicate, validAnagram, groupAnagrams, moveZeroes, validPalindrome, validTriangle, sortColors, permutationInString, slidingWindowMaximum, subarraySum, binarySearch, splitArray, kClosest];
