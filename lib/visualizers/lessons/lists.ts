import { aux, lesson, list, plural, range, show } from '../trace';

type Links = (number | null)[];
const chain = (n: number): Links => range(0, n).map((i) => (i + 1 < n ? i + 1 : null));
const names = (values: number[]) => values.map(String);
const text = (values: (number | string)[]) => (values.length ? values.join(' → ') : 'empty');
/** Pointers that may be null: null ones are left out of the drawing. */
const ptr = (p: Record<string, number | null>) => Object.fromEntries(Object.entries(p).filter(([, i]) => i !== null)) as Record<string, number>;

function follow(head: number | null, next: Links, values: number[]) {
  const out: number[] = [];
  for (let node = head; node !== null; node = next[node]) out.push(values[node]);
  return out;
}

const reverseList = lesson({
  slug: 'reverse-linked-list',
  focus: 'Turn one arrow around at a time, saving the next node first so the rest is not lost',
  code: ['prev = null; current = head', 'while current:', '  next = current.next', '  current.next = prev', '  prev = current; current = next', 'return prev'],
  time: 'O(n)', space: 'O(1)',
  sample: [1, 2, 3, 4, 5],
  inputText: '1 → 2 → 3 → 4 → 5',
  outputText: (r: number[]) => text(r),
  trace(t, values): number[] {
    const next = chain(values.length);
    const v = (i: number | null) => (i === null ? 'null' : String(values[i]));
    let prev: number | null = null;
    let current: number | null = values.length ? 0 : null;
    const view = (active: number[], saved?: number | null) => list(names(values), next, { active, done: prev === null ? [] : range(0, prev + 1), pointers: ptr({ prev, curr: current, ...(saved === undefined ? {} : { next: saved }) }) });
    t.step(1, 'prev = null', 'prev is the head of the reversed part. It starts as null because nothing is reversed.', view([]), { prev: v(prev), current: v(current) });
    while (current !== null) {
      const saved: number | null = next[current];
      t.step(3, `save ${v(saved)}`, saved === null ? `${v(current)} is the last node, so next is null.` : `Save next = ${v(saved)}. Without it, the rest of the list would be lost when the arrow turns.`, view([current], saved), { prev: v(prev), current: v(current), next: v(saved) });
      next[current] = prev;
      t.step(4, `${v(current)} → ${v(prev)}`, `Turn the arrow: ${v(current)} now points to ${v(prev)}.`, view([current], saved), { prev: v(prev), current: v(current), next: v(saved) });
      prev = current;
      current = saved;
      t.step(5, 'step forward', `prev moves to ${v(prev)} and current moves to ${v(current)}.`, view([]), { prev: v(prev), current: v(current) });
    }
    t.step(6, `head = ${v(prev)}`, prev === null ? 'The list was empty.' : `current is null, so every arrow has turned. ${v(prev)} is the new head.`, list(names(values), next, { done: range(0, values.length), pointers: ptr({ head: prev }) }), { head: v(prev) });
    return follow(prev, next, values);
  },
});

const swapPairs = lesson({
  slug: 'swap-nodes-in-pairs',
  focus: 'Three arrows change for each pair; a dummy node makes the first pair like all the others',
  code: ['dummy.next = head; prev = dummy', 'while prev.next and prev.next.next:', '  first = prev.next; second = first.next', '  first.next = second.next', '  second.next = first', '  prev.next = second; prev = first', 'return dummy.next'],
  time: 'O(n)', space: 'O(1)',
  sample: [1, 2, 3, 4],
  inputText: '1 → 2 → 3 → 4',
  outputText: (r: number[]) => text(r),
  trace(t, values): number[] {
    const nodes = ['dummy', ...names(values)];
    const next = chain(nodes.length);
    let prev = 0;
    const done: number[] = [];
    const v = (i: number | null) => (i === null ? 'null' : nodes[i]);
    const now = () => text(follow(next[0], next, [0, ...values]));
    const view = (active: number[], extra: Record<string, number> = {}) => list(nodes, next, { active, done, pointers: { prev, ...extra } });
    t.step(1, 'add a dummy', 'The dummy node sits before the head, so there is always a node in front of the pair.', view([]), { list: now() });
    while (next[prev] !== null && next[next[prev]!] !== null) {
      const first = next[prev]!;
      const second = next[first]!;
      const p = { first, second };
      t.step(3, `pair ${v(first)}, ${v(second)}`, `The next pair is ${v(first)} and ${v(second)}.`, view([first, second], p), { first: v(first), second: v(second) });
      next[first] = next[second];
      t.step(4, `${v(first)} → ${v(next[first])}`, `${v(first)} will come second, so it points past the pair to ${v(next[first])}.`, view([first, second], p), { first: v(first), second: v(second) });
      next[second] = first;
      t.step(5, `${v(second)} → ${v(first)}`, `${v(second)} now points back to ${v(first)}.`, view([first, second], p), { first: v(first), second: v(second) });
      next[prev] = second;
      const before = prev;
      prev = first;
      done.push(first, second);
      t.step(6, `${v(before)} → ${v(second)}`, `${v(before)} points to ${v(second)}, so the pair is swapped. prev moves to ${v(prev)}.`, view([]), { list: now() });
    }
    t.step(7, 'done', `${next[prev] === null ? 'No nodes are left.' : `Only ${v(next[prev])} is left, so it stays where it is.`} Follow the arrows from dummy: ${now()}.`, list(nodes, next, { done: range(1, nodes.length), pointers: { dummy: 0 } }), { list: now() });
    return follow(next[0], next, [0, ...values]);
  },
});

const reorderList = lesson({
  slug: 'reorder-list',
  focus: 'Find the middle, reverse the second half, then take nodes from the two halves in turn',
  code: ['slow, fast = head: find the middle', 'cut the list after slow', 'reverse the second half', 'while second:', '  link first → second → first.next', '  advance both', 'return head'],
  time: 'O(n)', space: 'O(1)',
  sample: [1, 2, 3, 4, 5],
  inputText: '1 → 2 → 3 → 4 → 5',
  outputText: (r: number[]) => text(r),
  trace(t, values): number[] {
    const n = values.length;
    const next = chain(n);
    const nodes = names(values);
    const v = (i: number | null) => (i === null ? 'null' : nodes[i]);
    if (n === 0) {
      t.step(7, 'empty', 'There is nothing to reorder.', list([], []), {});
      return [];
    }
    let slow = 0;
    let fast = 0;
    t.step(1, 'slow and fast', 'slow moves one node at a time and fast moves two.', list(nodes, next, { active: [0], pointers: { slow, fast } }), { slow: v(slow), fast: v(fast) });
    while (next[fast] !== null && next[next[fast]!] !== null) {
      slow = next[slow]!;
      fast = next[next[fast]!]!;
      t.step(1, `slow at ${v(slow)}`, `slow is at ${v(slow)} and fast is at ${v(fast)}.`, list(nodes, next, { active: [slow, fast], pointers: { slow, fast } }), { slow: v(slow), fast: v(fast) });
    }
    let current = next[slow];
    next[slow] = null;
    t.step(2, 'cut in two', `slow stopped at ${v(slow)}, the end of the first half. Cut the list there.`, list(nodes, next, { active: [slow], pointers: ptr({ first: 0, second: current }) }), { 'first half': text(follow(0, next, values)), 'second half': text(follow(current, next, values)) });
    let prev: number | null = null;
    while (current !== null) {
      const saved: number | null = next[current];
      next[current] = prev;
      t.step(3, `${v(current)} → ${v(prev)}`, `Reverse the second half: ${v(current)} now points to ${v(prev)}.`, list(nodes, next, { active: [current], pointers: ptr({ prev, curr: current, next: saved }) }), { reversed: text(follow(current, next, values)) });
      prev = current;
      current = saved;
    }
    let first: number | null = 0;
    let second: number | null = prev;
    const done: number[] = [];
    while (second !== null) {
      const firstNext: number | null = next[first!];
      const secondNext: number | null = next[second];
      next[first!] = second;
      next[second] = firstNext;
      done.push(first!, second);
      t.step(5, `${v(first)} → ${v(second)}`, `Place ${v(second)} right after ${v(first)}, ${firstNext === null ? 'which finishes the list' : `then continue to ${v(firstNext)}`}.`, list(nodes, next, { active: [first!, second], done, pointers: { first: first!, second } }), { list: text(follow(0, next, values)) });
      first = firstNext;
      second = secondNext;
    }
    t.step(7, 'reordered', `Follow the arrows from ${v(0)}: ${text(follow(0, next, values))}.`, list(nodes, next, { done: range(0, n), pointers: { head: 0 } }), { list: text(follow(0, next, values)) });
    return follow(0, next, values);
  },
});

const palindromeList = lesson({
  slug: 'palindrome-linked-list',
  focus: 'Reverse the second half so both halves can be read outside-in together',
  code: ['slow, fast = head: find the middle', 'reverse the list from slow', 'left = head; right = reversed head', 'while right:', '  if left.value != right.value: return false', '  left = left.next; right = right.next', 'return true'],
  time: 'O(n)', space: 'O(1)',
  sample: [1, 2, 3, 2, 1],
  inputText: '1 → 2 → 3 → 2 → 1',
  outputText: (r: boolean) => String(r),
  trace(t, values): boolean {
    const n = values.length;
    const nodes = names(values);
    const next = chain(n);
    let slow: number | null = n ? 0 : null;
    let fast: number | null = n ? 0 : null;
    const v = (i: number | null) => (i === null ? 'null' : nodes[i]);
    t.step(1, 'slow and fast', 'slow moves one node at a time and fast moves two.', list(nodes, next, { pointers: ptr({ slow, fast }) }), { slow: v(slow), fast: v(fast) });
    while (fast !== null && next[fast] !== null) {
      slow = next[slow!];
      fast = next[next[fast]!];
      t.step(1, `slow at index ${slow}`, `slow is on node ${slow} (value ${v(slow)}) and fast is ${fast === null ? 'past the end' : `on node ${fast}`}.`, list(nodes, next, { active: slow === null ? [] : [slow], pointers: ptr({ slow, fast }) }), { slow: v(slow), fast: v(fast) });
    }
    let prev: number | null = null;
    let current = slow;
    while (current !== null) {
      const saved: number | null = next[current];
      next[current] = prev;
      t.step(2, `turn node ${current}`, `Reverse from the middle: node ${current} (value ${v(current)}) now points to ${prev === null ? 'null' : `node ${prev}`}.`, list(nodes, next, { active: [current], pointers: ptr({ prev, curr: current, next: saved }) }), { current: v(current) });
      prev = current;
      current = saved;
    }
    let left: number | null = n ? 0 : null;
    let right = prev;
    const done: number[] = [];
    while (right !== null) {
      const same = values[left!] === values[right];
      t.step(same ? 6 : 5, same ? `${v(left)} = ${v(right)}` : `${v(left)} ≠ ${v(right)}`, same ? (left === right ? `Both pointers are on the middle node, value ${v(left)}.` : `The ends match: ${v(left)} and ${v(right)}. Move both inward.`) : `${v(left)} and ${v(right)} differ, so the list is not a palindrome.`, list(nodes, next, { active: [left!, right], done, pointers: { left: left!, right } }), { left: v(left), right: v(right) });
      if (!same) return false;
      done.push(left!, right);
      left = next[left!];
      right = next[right];
    }
    t.step(7, 'palindrome', 'Every pair matched, so the list reads the same both ways.', list(nodes, next, { done: range(0, n) }), { answer: true });
    return true;
  },
});

const listCycle = lesson({
  slug: 'linked-list-cycle',
  focus: 'On a loop, the fast pointer gains one node per step, so it must catch the slow one',
  code: ['slow = head; fast = head', 'while fast and fast.next:', '  slow = slow.next; fast = fast.next.next', '  if slow == fast: return true', 'return false'],
  time: 'O(n)', space: 'O(1)',
  sample: { values: [3, 2, 0, -4], pos: 1 },
  inputText: '3 → 2 → 0 → -4 → back to 2',
  outputText: (r: boolean) => (r ? 'true (there is a cycle)' : 'false (no cycle)'),
  trace(t, { values, pos }): boolean {
    const nodes = names(values);
    const next = chain(values.length);
    if (pos >= 0) next[values.length - 1] = pos;
    let slow: number | null = values.length ? 0 : null;
    let fast: number | null = values.length ? 0 : null;
    const v = (i: number | null) => (i === null ? 'null' : nodes[i]);
    const seen = new Set<number>();
    t.step(1, 'both at head', 'slow and fast start on the same node.', list(nodes, next, { pointers: ptr({ slow, fast }) }), { slow: v(slow), fast: v(fast) });
    let round = 0;
    while (fast !== null && next[fast] !== null) {
      round += 1;
      seen.add(slow!);
      slow = next[slow!];
      fast = next[next[fast]!];
      t.step(3, `round ${round}`, `slow takes one step to ${v(slow)}. fast takes two steps to ${v(fast)}.`, list(nodes, next, { active: Object.values(ptr({ slow, fast })), done: [...seen], pointers: ptr({ slow, fast }) }), { round, slow: v(slow), fast: v(fast) });
      if (slow === fast) {
        t.step(4, 'they meet', `Both pointers are on ${v(slow)}. That can only happen on a loop.`, list(nodes, next, { active: [slow!], done: [...seen], pointers: ptr({ slow, fast }) }), { round, answer: true });
        return true;
      }
    }
    t.step(5, 'end reached', 'fast ran off the end, so the list has no cycle.', list(nodes, next, { pointers: ptr({ slow }) }), { round, answer: false });
    return false;
  },
});

const mergeTwo = lesson({
  slug: 'merge-two-sorted-lists',
  focus: 'The smallest remaining value is always at the head of one of the two lists',
  code: ['tail = dummy', 'while a and b:', '  if a.value <= b.value: tail.next = a; a = a.next', '  else: tail.next = b; b = b.next', '  tail = tail.next', 'tail.next = a or b', 'return dummy.next'],
  time: 'O(m + n)', space: 'O(1)',
  sample: { a: [1, 2, 4], b: [1, 3, 4] },
  inputText: 'a = 1 → 2 → 4, b = 1 → 3 → 4',
  outputText: (r: number[]) => text(r),
  trace(t, input): number[] {
    const na = input.a.length;
    const all = [0, ...input.a, ...input.b];
    const nodes = ['dummy', ...names(input.a), ...names(input.b)];
    const next: Links = [null, ...input.a.map((_, i) => (i + 1 < na ? i + 2 : null)), ...input.b.map((_, i) => (i + 1 < input.b.length ? na + i + 2 : null))];
    const slots: [number, number][] = [[0, 0], ...input.a.map((_, i): [number, number] => [i + 1, 0]), ...input.b.map((_, i): [number, number] => [i + 1, 1])];
    let a: number | null = na ? 1 : null;
    let b: number | null = input.b.length ? na + 1 : null;
    let tail = 0;
    const done: number[] = [];
    const v = (i: number | null) => (i === null ? 'null' : nodes[i]);
    const merged = () => text(done.map((i) => all[i]));
    const view = (active: number[]) => list(nodes, next, { slots, active, done: done.filter((i) => !active.includes(i)), pointers: ptr({ a, b, tail }) });
    t.step(1, 'dummy node', 'List a is on top and list b is below. The dummy gives the result somewhere to start.', view([]), { a: v(a), b: v(b), merged: merged() });
    while (a !== null && b !== null) {
      const takeA = all[a] <= all[b];
      const pick: number = takeA ? a : b;
      const [x, y] = [v(a), v(b)];
      next[tail] = pick;
      if (takeA) a = next[a];
      else b = next[b];
      tail = pick;
      done.push(pick);
      t.step(takeA ? 3 : 4, `take ${v(pick)} from ${takeA ? 'a' : 'b'}`, `${x} ${takeA ? '≤' : '>'} ${y}, so link ${v(pick)} from list ${takeA ? 'a' : 'b'} and advance that list.`, view([pick]), { a: v(a), b: v(b), merged: merged() });
    }
    const rest = a ?? b;
    next[tail] = rest;
    const added: number[] = [];
    for (let node = rest; node !== null; node = next[node]) added.push(node);
    done.push(...added);
    t.step(6, 'attach the rest', rest === null ? 'Both lists are empty, so nothing is left to attach.' : `One list is empty. The rest of the other (${text(added.map((i) => all[i]))}) is already sorted, so attach it whole.`, view(added), { merged: merged() });
    t.step(7, 'merged', `Follow the arrows from dummy: ${text(follow(next[0], next, all))}.`, list(nodes, next, { slots, done: range(1, nodes.length), pointers: { dummy: 0 } }), { length: nodes.length - 1 });
    return follow(next[0], next, all);
  },
});

const addTwo = lesson({
  slug: 'add-two-numbers',
  focus: 'Digits are stored lowest first, so add column by column and carry into the next node',
  code: ['carry = 0', 'while a or b or carry:', '  total = a.value + b.value + carry', '  append total % 10', '  carry = total // 10; advance a and b', 'return result'],
  time: 'O(max(m, n))', space: 'O(max(m, n))',
  sample: { a: [2, 4, 3], b: [5, 6, 9] },
  inputText: 'a = 2 → 4 → 3 (342), b = 5 → 6 → 9 (965)',
  outputText: (r: number[]) => `${text(r)} (${[...r].reverse().join('')})`,
  trace(t, { a, b }): number[] {
    const result: number[] = [];
    let carry = 0;
    const view = (i: number, done = false) => {
      const nodes = names([...a, ...b, ...result]);
      const rowStart = [0, a.length, a.length + b.length];
      const rows = [a, b, result];
      const next: Links = rows.flatMap((row, r) => row.map((_, c) => (c + 1 < row.length ? rowStart[r] + c + 1 : null)));
      const slots = rows.flatMap((row, r) => row.map((_, c): [number, number] => [c, r]));
      const active = done ? [] : rows.flatMap((row, r) => (i >= 0 && i < row.length ? [rowStart[r] + i] : []));
      return list(nodes, next, { slots, active, done: done ? range(rowStart[2], nodes.length) : [], rowLabels: ['a', 'b', 'sum'], aux: [aux('carry', [carry])] });
    };
    t.step(1, 'carry = 0', 'Both lists start with the ones digit, which is exactly where addition starts.', view(-1), { carry });
    for (let i = 0; i < a.length || i < b.length || carry > 0; i += 1) {
      const x = a[i] ?? 0;
      const y = b[i] ?? 0;
      const total = x + y + carry;
      const from = carry;
      result.push(total % 10);
      carry = Math.floor(total / 10);
      t.step(4, `${x} + ${y} + ${from} = ${total}`, `${i >= a.length && i >= b.length ? 'Both lists are finished, but a carry remains.' : `Column ${i}: ${x} + ${y} + carry ${from} = ${total}.`} Write ${total % 10} and carry ${carry}.`, view(i), { total, digit: total % 10, carry });
    }
    t.step(6, 'sum complete', `Read from the last digit back: ${[...result].reverse().join('')}.`, view(-1, true), { digits: result.length });
    return result;
  },
});

const mergeK = lesson({
  slug: 'merge-k-sorted-lists',
  focus: 'A min-heap of the current heads always knows the smallest remaining value',
  code: ['push the head of every list into a min-heap', 'while heap:', '  node = heap.pop()', '  append node to the result', '  if node.next: heap.push(node.next)', 'return result'],
  time: 'O(N log k)', space: 'O(k)',
  sample: [[1, 4, 5], [1, 3, 4], [2, 6]],
  inputText: 'lists = [1 → 4 → 5, 1 → 3 → 4, 2 → 6]',
  outputText: (r: number[]) => text(r),
  trace(t, lists): number[] {
    const values = lists.flat();
    const starts = lists.map((_, r) => lists.slice(0, r).reduce((sum, l) => sum + l.length, 0));
    const next: Links = lists.flatMap((l, r) => l.map((_, c) => (c + 1 < l.length ? starts[r] + c + 1 : null)));
    const slots = lists.flatMap((l, r) => l.map((_, c): [number, number] => [c, r]));
    const heap = lists.flatMap((l, r) => (l.length ? [starts[r]] : []));
    const order = () => heap.sort((x, y) => values[x] - values[y] || x - y);
    const result: number[] = [];
    const done: number[] = [];
    const view = (active: number[]) => list(names(values), next, { slots, active, done, rowLabels: lists.map((_, r) => `list ${r}`), aux: [aux('heap (smallest first)', order().map((i) => values[i])), aux('result', result, active.length ? [result.length - 1] : [])] });
    t.step(1, 'push heads', `The heap starts with the head of each non-empty list: ${plural(heap.length, 'value')}.`, view([]), { 'heap size': heap.length });
    while (heap.length) {
      const node = order().shift()!;
      result.push(values[node]);
      const after = next[node];
      if (after !== null) heap.push(after);
      t.step(after === null ? 4 : 5, `pop ${values[node]}`, `${values[node]} is the smallest head, so it goes to the result. ${after === null ? 'Its list is finished.' : `Its next node, ${values[after]}, takes its place in the heap.`}`, view([node]), { popped: values[node], 'heap size': heap.length });
      done.push(node);
    }
    t.step(6, 'heap empty', `All ${values.length} values came out in sorted order.`, view([]), { length: result.length });
    return result;
  },
});

type CacheOp = ['put', number, number] | ['get', number];

const lruCache = lesson({
  slug: 'lru-cache',
  focus: 'A map finds a node instantly, and a doubly linked list keeps nodes in order of last use',
  code: ['map = {}; list = head ⇄ tail', 'get(key): if key not in map: return -1', '  move node to front; return node.value', 'put(key, value): if key in map: update node and move to front', '  else: insert a new node at the front', '  if size > capacity: remove the node before tail'],
  time: 'O(1) per operation', space: 'O(capacity)',
  sample: { capacity: 2, ops: [['put', 1, 1], ['put', 2, 2], ['get', 1], ['put', 3, 3], ['get', 2], ['put', 4, 4], ['get', 1], ['get', 3], ['get', 4]] as CacheOp[] },
  inputText: 'capacity = 2; put(1,1), put(2,2), get(1), put(3,3), get(2), put(4,4), get(1), get(3), get(4)',
  outputText: (r: number[]) => `get results: ${show(r)}`,
  trace(t, { capacity, ops }): number[] {
    let order: [number, number][] = [];
    const out: number[] = [];
    const label = (op: CacheOp) => `${op[0]}(${op.slice(1).join(',')})`;
    const view = (i: number, activeKey?: number) => {
      const nodes = ['head', ...order.map(([k, v]) => `${k}:${v}`), 'tail'];
      const at = order.findIndex(([k]) => k === activeKey);
      return list(nodes, chain(nodes.length), { doubly: true, active: at < 0 ? [] : [at + 1], aux: [aux('operations', ops.map(label), i < 0 ? [] : [i]), aux('map keys', order.map(([k]) => k).sort((x, y) => x - y)), aux('get results', out)] });
    };
    t.step(1, 'empty cache', `Room for ${plural(capacity, 'key')}. The node next to head is the most recently used, and the node next to tail is the least.`, view(-1), { capacity, size: 0 });
    ops.forEach((op, i) => {
      const key = op[1];
      const found = order.find(([k]) => k === key);
      const state = () => ({ operation: label(op), size: order.length, capacity });
      if (op[0] === 'get') {
        if (!found) {
          out.push(-1);
          t.step(2, `${label(op)} = -1`, `Key ${key} is not in the map, so the answer is -1.`, view(i), state());
          return;
        }
        order = [found, ...order.filter(([k]) => k !== key)];
        out.push(found[1]);
        t.step(3, `${label(op)} = ${found[1]}`, `Key ${key} is in the map with value ${found[1]}. Using it makes it the most recent, so it moves to the front.`, view(i, key), state());
        return;
      }
      order = [[key, op[2]], ...order.filter(([k]) => k !== key)];
      t.step(found ? 4 : 5, label(op), found ? `Key ${key} exists, so update its value to ${op[2]} and move it to the front.` : `Key ${key} is new, so insert it at the front.${order.length > capacity ? ' That is one more than the capacity.' : ''}`, view(i, key), state());
      if (order.length > capacity) {
        const [evicted] = order.pop()!;
        t.step(6, `evict ${evicted}`, `Remove the node next to tail: key ${evicted} was used least recently.`, view(i, key), state());
      }
    });
    t.step(3, 'all done', 'Every operation took constant time: one map lookup and a few link changes.', view(-1), { capacity, size: order.length });
    return out;
  },
});

export const listLessons = [reverseList, swapPairs, reorderList, palindromeList, listCycle, mergeTwo, addTwo, mergeK, lruCache];
