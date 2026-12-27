import { aux, chars, lesson, plural, range, show, stk } from '../trace';

const validParentheses = lesson({
  slug: 'valid-parentheses',
  focus: 'The most recent open bracket must be the first one closed, which is what a stack gives you',
  code: ['stack = []', 'for c in s:', '  if c is an opening bracket: stack.push(c)', '  elif stack is empty or stack.pop() does not match c: return false', 'return stack is empty'],
  time: 'O(n)', space: 'O(n)',
  sample: '{[()]}()',
  inputText: 's = "{[()]}()"',
  outputText: (r: boolean) => String(r),
  trace(t, s): boolean {
    const stack: string[] = [];
    const opener: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
    const view = (i: number) => stk(stack, { values: chars(s), active: i < 0 ? [] : [i], done: range(0, Math.max(i, 0)), pointers: i < 0 ? {} : { i } });
    t.step(1, 'empty stack', 'The stack will hold open brackets that still need a partner.', view(-1), { depth: 0 });
    for (let i = 0; i < s.length; i += 1) {
      const c = s[i];
      if (!opener[c]) {
        stack.push(c);
        t.step(3, `push ${c}`, `"${c}" opens a bracket, so push it and wait for its partner.`, view(i), { c, depth: stack.length });
        continue;
      }
      const top = stack.pop();
      if (top !== opener[c]) {
        t.step(4, 'mismatch', top === undefined ? `"${c}" closes a bracket, but the stack is empty. Nothing was open.` : `"${c}" needs "${opener[c]}", but the most recent open bracket is "${top}".`, view(i), { c, popped: top ?? 'nothing' });
        return false;
      }
      t.step(4, `pop ${top}`, `"${c}" matches the top of the stack, "${top}". Pop it.`, view(i), { c, popped: top, depth: stack.length });
    }
    const valid = stack.length === 0;
    t.step(5, valid ? 'all closed' : 'left open', valid ? 'The stack is empty, so every bracket found its partner.' : `${plural(stack.length, 'bracket')} never closed.`, stk(stack, { values: chars(s), done: range(0, s.length) }), { depth: stack.length, answer: valid });
    return valid;
  },
});

const longestValid = lesson({
  slug: 'longest-valid-parentheses',
  focus: 'The bottom of the stack is the last index that breaks a valid run; measure from the top',
  code: ['stack = [-1]; best = 0', 'for i, c in enumerate(s):', '  if c == "(": stack.push(i)', '  else: stack.pop()', '    if stack is empty: stack.push(i)', '    else: best = max(best, i - stack.top)', 'return best'],
  time: 'O(n)', space: 'O(n)',
  sample: ')()())',
  inputText: 's = ")()())"',
  outputText: (r: number) => `length = ${r}`,
  trace(t, s): number {
    const stack = [-1];
    let best = 0;
    let span: [number, number] = [0, 0];
    const view = (i: number) => stk(stack, { values: chars(s), active: i < 0 ? [] : [i], done: range(stack[stack.length - 1] + 1, Math.max(i, 0)), pointers: i < 0 ? {} : { i } });
    t.step(1, 'push -1', '-1 stands for "just before the text", so the first valid run can be measured.', view(-1), { best });
    for (let i = 0; i < s.length; i += 1) {
      if (s[i] === '(') {
        stack.push(i);
        t.step(3, `push ${i}`, `"(" at index ${i} waits for a partner.`, view(i), { i, best });
        continue;
      }
      stack.pop();
      if (stack.length === 0) {
        stack.push(i);
        t.step(5, `barrier at ${i}`, `")" at index ${i} has no partner. No valid run can cross it, so it becomes the new bottom.`, view(i), { i, best });
        continue;
      }
      const top = stack[stack.length - 1];
      const length = i - top;
      if (length > best) {
        best = length;
        span = [top + 1, i + 1];
      }
      t.step(6, `run of ${length}`, `")" at index ${i} pairs up. The valid run ending here starts after index ${top}, so its length is ${i} - ${top === -1 ? '(-1)' : top} = ${length}.`, view(i), { i, length, best });
    }
    t.step(7, `best = ${best}`, best ? `The longest valid run is "${s.slice(...span)}", ${best} characters long.` : 'No brackets pair up.', stk(stack, { values: chars(s), active: range(...span) }), { best });
    return best;
  },
});

const dailyTemperatures = lesson({
  slug: 'daily-temperatures',
  focus: 'Days still waiting for warmer weather sit on the stack, coldest on top',
  code: ['stack = []; answer = [0] * n', 'for day, temp in enumerate(temps):', '  while stack and temp > temps[stack.top]:', '    waiting = stack.pop(); answer[waiting] = day - waiting', '  stack.push(day)', 'return answer'],
  time: 'O(n)', space: 'O(n)',
  sample: [73, 74, 75, 71, 69, 72, 76, 73],
  inputText: 'temps = [73, 74, 75, 71, 69, 72, 76, 73]',
  outputText: (r: number[]) => show(r),
  trace(t, temps): number[] {
    const stack: number[] = [];
    const answer = temps.map(() => 0);
    const view = (day: number, resolved: number[] = []) => stk(stack.map((d) => `day ${d}: ${temps[d]}°`), { values: temps, active: day < 0 ? [] : [day], pointers: day < 0 ? {} : { day }, aux: [aux('answer', answer, resolved)] });
    t.step(1, 'no days waiting', 'The stack will hold days that have not seen a warmer day yet.', view(-1), { waiting: 0 });
    temps.forEach((temp, day) => {
      while (stack.length && temp > temps[stack[stack.length - 1]]) {
        const waiting = stack.pop()!;
        answer[waiting] = day - waiting;
        t.step(4, `day ${waiting} waits ${day - waiting}`, `Day ${day} is ${temp}°, warmer than day ${waiting} (${temps[waiting]}°). Day ${waiting} waited ${plural(day - waiting, 'day')}.`, view(day, [waiting]), { day, temp, waiting: stack.length });
      }
      stack.push(day);
      t.step(5, `push day ${day}`, `${stack.length > 1 ? `${temp}° is not warmer than day ${stack[stack.length - 2]} (${temps[stack[stack.length - 2]]}°).` : 'No colder day is waiting.'} Day ${day} joins the stack.`, view(day), { day, temp, waiting: stack.length });
    });
    t.step(6, 'done', stack.length ? `${plural(stack.length, 'day')} never saw a warmer day, so ${stack.length === 1 ? 'its answer stays' : 'their answers stay'} 0.` : 'Every day found a warmer one.', view(-1), { 'still waiting': stack.length });
    return answer;
  },
});

type StackOp = ['push', number] | ['pop'] | ['top'] | ['getMin'];

const minStack = lesson({
  slug: 'min-stack',
  focus: 'Store the minimum so far next to every value, so popping restores the old minimum for free',
  code: ['stack = [] of (value, min)', 'push(x): stack.push((x, min(x, current min)))', 'pop(): stack.pop()', 'top(): return stack.top.value', 'getMin(): return stack.top.min'],
  time: 'O(1) per operation', space: 'O(n)',
  sample: [['push', -2], ['push', 0], ['push', -3], ['getMin'], ['pop'], ['top'], ['getMin']] as StackOp[],
  inputText: 'push(-2), push(0), push(-3), getMin(), pop(), top(), getMin()',
  outputText: (r: number[]) => `answers: ${show(r)}`,
  trace(t, ops): number[] {
    const stack: [number, number][] = [];
    const out: number[] = [];
    const label = (op: StackOp) => `${op[0]}(${op[0] === 'push' ? op[1] : ''})`;
    const view = (i: number) => stk(stack.map(([x, m]) => `${x} | min ${m}`), { aux: [aux('operations', ops.map(label), i < 0 ? [] : [i]), aux('answers', out)] });
    t.step(1, 'empty stack', 'Each entry will store a value and the minimum of everything up to it.', view(-1), { size: 0 });
    ops.forEach((op, i) => {
      const top = stack[stack.length - 1];
      if (op[0] === 'push') {
        const min = top ? Math.min(op[1], top[1]) : op[1];
        stack.push([op[1], min]);
        t.step(2, label(op), top ? `The minimum was ${top[1]}. min(${op[1]}, ${top[1]}) = ${min}, so store ${min} next to ${op[1]}.` : `The first value is its own minimum: ${min}.`, view(i), { size: stack.length, min });
      } else if (op[0] === 'pop') {
        stack.pop();
        const now = stack[stack.length - 1];
        t.step(3, label(op), `Remove ${top[0]}. ${now ? `The entry below already knows its minimum, ${now[1]}.` : 'The stack is empty again.'}`, view(i), { size: stack.length, min: now ? now[1] : 'none' });
      } else {
        const value = op[0] === 'top' ? top[0] : top[1];
        out.push(value);
        t.step(op[0] === 'top' ? 4 : 5, `${label(op)} = ${value}`, op[0] === 'top' ? `The top value is ${value}.` : `The top entry stores the minimum: ${value}. No scan is needed.`, view(i), { size: stack.length, min: top[1] });
      }
    });
    t.step(5, 'all done', 'Every operation looked only at the top entry.', view(-1), { size: stack.length });
    return out;
  },
});

const decodeString = lesson({
  slug: 'decode-string',
  focus: 'On "[", put the outer text aside; on "]", repeat the inner text and glue it back on',
  code: ['stack = []; current = ""; count = 0', 'for c in s:', '  if c is a digit: count = count * 10 + digit', '  elif c == "[": stack.push((current, count)); current = ""; count = 0', '  elif c == "]": prefix, k = stack.pop(); current = prefix + current * k', '  else: current += c', 'return current'],
  time: 'O(length of the output)', space: 'O(length of the output)',
  sample: '3[a2[c]]b',
  inputText: 's = "3[a2[c]]b"',
  outputText: (r: string) => show(r),
  trace(t, s): string {
    const stack: [string, number][] = [];
    let current = '';
    let count = 0;
    const view = (i: number) => stk(stack.map(([p, k]) => `"${p}" + ${k} ×`), { values: chars(s), active: i < 0 ? [] : [i], done: range(0, Math.max(i, 0)), pointers: i < 0 ? {} : { i }, aux: [aux('current', [show(current)]), aux('count', [count])] });
    t.step(1, 'start empty', 'current is the text being built, and count is the number being read.', view(-1), { depth: 0 });
    for (let i = 0; i < s.length; i += 1) {
      const c = s[i];
      if (/\d/.test(c)) {
        count = count * 10 + Number(c);
        t.step(3, `count = ${count}`, `"${c}" is a digit, so count becomes ${count}.`, view(i), { c, count, depth: stack.length });
      } else if (c === '[') {
        const saved = current;
        const times = count;
        stack.push([saved, times]);
        current = '';
        count = 0;
        t.step(4, 'go inside', `Push the text so far (${show(saved)}) and the repeat count ${times}. Start fresh inside the bracket.`, view(i), { c, depth: stack.length });
      } else if (c === ']') {
        const [prefix, k] = stack.pop()!;
        const inner = current;
        current = prefix + inner.repeat(k);
        t.step(5, `repeat × ${k}`, `Pop ${show(prefix)} and ${k}. ${show(prefix)} + ${k} × ${show(inner)} = ${show(current)}.`, view(i), { c, depth: stack.length });
      } else {
        current += c;
        t.step(6, `add "${c}"`, `"${c}" is a letter, so current becomes ${show(current)}.`, view(i), { c, depth: stack.length });
      }
    }
    t.step(7, 'decoded', `The stack is empty and current holds the answer: ${show(current)}.`, stk([], { values: chars(s), done: range(0, s.length), aux: [aux('current', [show(current)])] }), { length: current.length });
    return current;
  },
});

export const stackLessons = [validParentheses, longestValid, dailyTemperatures, minStack, decodeString];
