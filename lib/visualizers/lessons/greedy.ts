import { arr, aux, bars, lesson, plural, range, show, spans } from '../trace';

const container = lesson({
  slug: 'container-with-most-water',
  focus: 'The shorter wall limits the water, so it is the only wall worth moving',
  code: ['left = 0; right = n - 1; best = 0', 'while left < right:', '  area = min(height[left], height[right]) * (right - left)', '  best = max(best, area)', '  move the pointer at the shorter wall inward', 'return best'],
  time: 'O(n)', space: 'O(1)',
  sample: [1, 8, 6, 2, 5, 4, 8, 3, 7],
  inputText: 'height = [1, 8, 6, 2, 5, 4, 8, 3, 7]',
  outputText: (r: number) => `max area = ${r}`,
  trace(t, height): number {
    let left = 0;
    let right = height.length - 1;
    let best = 0;
    let bestPair: [number, number] = [0, 0];
    t.step(1, 'widest pair', 'Start with the two outer walls, the widest container possible.', bars(height, { active: [left, right], pointers: { L: left, R: right } }), { best });
    while (left < right) {
      const h = Math.min(height[left], height[right]);
      const area = h * (right - left);
      const improved = area > best;
      if (improved) {
        best = area;
        bestPair = [left, right];
      }
      const moveLeft = height[left] < height[right];
      const out = [...range(0, left), ...range(right + 1, height.length)];
      t.step(3, `area = ${area}`, `min(${height[left]}, ${height[right]}) × width ${right - left} = ${area}. ${improved ? 'That is the best so far.' : `The best stays ${best}.`} ${height[left] === height[right] ? 'The walls are equal, so either can move; move the right one.' : `The ${moveLeft ? 'left' : 'right'} wall is shorter, so move it.`}`, bars(height, { active: [left, right], dim: out, pointers: { L: left, R: right }, region: { from: left, to: right, height: h } }), { width: right - left, height: h, area, best });
      if (moveLeft) left += 1;
      else right -= 1;
    }
    t.step(6, `best = ${best}`, `The pointers met. The best container uses walls ${bestPair[0]} and ${bestPair[1]} and holds ${best}.`, bars(height, { active: bestPair, region: { from: bestPair[0], to: bestPair[1], height: Math.min(height[bestPair[0]] ?? 0, height[bestPair[1]] ?? 0) } }), { best });
    return best;
  },
});

const trapping = lesson({
  slug: 'trapping-rain-water',
  focus: 'Water above a bar is set by the lower of the highest walls on each side',
  code: ['left = 0; right = n - 1; water = 0', 'while left < right:', '  if height[left] < height[right]:', '    leftMax = max(leftMax, height[left]); water += leftMax - height[left]; left += 1', '  else:', '    rightMax = max(rightMax, height[right]); water += rightMax - height[right]; right -= 1', 'return water'],
  time: 'O(n)', space: 'O(1)',
  sample: [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1],
  inputText: 'height = [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]',
  outputText: (r: number) => `trapped water = ${r}`,
  trace(t, height): number {
    let left = 0;
    let right = height.length - 1;
    let leftMax = 0;
    let rightMax = 0;
    let water = 0;
    const fill = height.map(() => 0);
    t.step(1, 'both ends', 'Work inward from both ends, remembering the highest wall seen on each side.', bars(height, { fill, pointers: { L: left, R: right } }), { leftMax, rightMax, water });
    while (left < right) {
      const fromLeft = height[left] < height[right];
      const i = fromLeft ? left : right;
      if (fromLeft) leftMax = Math.max(leftMax, height[i]);
      else rightMax = Math.max(rightMax, height[i]);
      const wall = fromLeft ? leftMax : rightMax;
      fill[i] = wall - height[i];
      water += fill[i];
      const pointers = { L: left, R: right };
      if (fromLeft) left += 1;
      else right -= 1;
      t.step(fromLeft ? 4 : 6, fill[i] ? `+${fill[i]} at ${i}` : `wall at ${i}`, `${fromLeft ? `height[${pointers.L}] < height[${pointers.R}], so the left side is the limit.` : `height[${pointers.R}] ≤ height[${pointers.L}], so the right side is the limit.`} The highest wall on that side is ${wall}, so bar ${i} holds ${wall} - ${height[i]} = ${fill[i]}.`, bars(height, { fill, active: [i], done: [...range(0, left), ...range(right + 1, height.length)].filter((x) => x !== i), pointers }), { leftMax, rightMax, water });
    }
    t.step(7, `water = ${water}`, `Adding the water over every bar gives ${water}.`, bars(height, { fill, done: range(0, height.length) }), { water });
    return water;
  },
});

const jumpGame = lesson({
  slug: 'jump-game',
  focus: 'Track the furthest index reachable; you are stuck only if you step past it',
  code: ['reach = 0', 'for i, jump in enumerate(nums):', '  if i > reach: return false', '  reach = max(reach, i + jump)', 'return true'],
  time: 'O(n)', space: 'O(1)',
  sample: [2, 3, 1, 1, 4],
  inputText: 'nums = [2, 3, 1, 1, 4]',
  outputText: (r: boolean) => (r ? 'true (the last index is reachable)' : 'false (the last index is out of reach)'),
  trace(t, nums): boolean {
    let reach = 0;
    const reachable = () => range(0, Math.min(nums.length, reach + 1));
    t.step(1, 'reach = 0', 'Only the first index is reachable at the start.', arr(nums, { done: reachable(), pointers: { reach } }), { reach });
    for (let i = 0; i < nums.length; i += 1) {
      if (i > reach) {
        t.step(3, 'stuck', `Index ${i} is beyond the furthest reachable index ${reach}, so the end cannot be reached.`, arr(nums, { active: [i], done: reachable(), pointers: { i, reach } }), { i, reach });
        return false;
      }
      const before = reach;
      reach = Math.max(reach, i + nums[i]);
      t.step(4, reach > before ? `reach ${reach}` : 'no gain', `Index ${i} is reachable and jumps up to ${nums[i]}, as far as ${i + nums[i]}. ${reach > before ? `reach grows from ${before} to ${reach}.` : `reach stays ${reach}.`}`, arr(nums, { active: [i], done: reachable().filter((x) => x !== i), pointers: { i, reach: Math.min(reach, nums.length - 1) } }), { i, jump: nums[i], reach });
    }
    t.step(5, 'end reached', 'The scan got to the last index without ever stepping past reach.', arr(nums, { done: range(0, nums.length) }), { reach, 'last index': nums.length - 1 });
    return true;
  },
});

const jumpGameTwo = lesson({
  slug: 'jump-game-ii',
  focus: 'Treat each jump as a layer: scan the whole layer before deciding how far the next one goes',
  code: ['jumps = 0; end = 0; farthest = 0', 'for i in range(n - 1):', '  farthest = max(farthest, i + nums[i])', '  if i == end: jumps += 1; end = farthest', 'return jumps'],
  time: 'O(n)', space: 'O(1)',
  sample: [2, 3, 1, 1, 4, 1, 1],
  inputText: 'nums = [2, 3, 1, 1, 4, 1, 1]',
  outputText: (r: number) => `minimum jumps = ${r}`,
  trace(t, nums): number {
    let jumps = 0;
    let end = 0;
    let farthest = 0;
    const last = nums.length - 1;
    const pointers = (i?: number) => ({ ...(i === undefined ? {} : { i }), end: Math.min(end, last), far: Math.min(farthest, last) });
    t.step(1, 'layer 0', 'With zero jumps you can only stand on index 0.', arr(nums, { done: [0], pointers: pointers() }), { jumps, end, farthest });
    for (let i = 0; i < last; i += 1) {
      farthest = Math.max(farthest, i + nums[i]);
      t.step(3, `farthest = ${farthest}`, `From index ${i} you can land as far as ${i + nums[i]}. The furthest landing point so far is ${farthest}.`, arr(nums, { active: [i], done: range(0, Math.min(end, last) + 1).filter((x) => x !== i), pointers: pointers(i) }), { i, jumps, end, farthest });
      if (i === end) {
        jumps += 1;
        end = farthest;
        t.step(4, `jump ${jumps}`, `Index ${i} is the end of the current layer, so a jump is needed. Jump ${jumps} covers everything up to index ${Math.min(end, last)}.`, arr(nums, { active: [i], done: range(0, Math.min(end, last) + 1).filter((x) => x !== i), pointers: pointers(i) }), { i, jumps, end, farthest });
      }
    }
    t.step(5, `jumps = ${jumps}`, `The last index lies inside the layer reached with ${plural(jumps, 'jump')}.`, arr(nums, { done: range(0, nums.length) }), { jumps });
    return jumps;
  },
});

const gasStation = lesson({
  slug: 'gas-station',
  focus: 'If the tank runs dry before station i + 1, no station up to i can be the start',
  code: ['total = 0; tank = 0; start = 0', 'for i in range(n):', '  total += gas[i] - cost[i]; tank += gas[i] - cost[i]', '  if tank < 0: start = i + 1; tank = 0', 'return start if total >= 0 else -1'],
  time: 'O(n)', space: 'O(1)',
  sample: { gas: [1, 2, 3, 4, 5], cost: [3, 4, 5, 1, 2] },
  inputText: 'gas = [1, 2, 3, 4, 5], cost = [3, 4, 5, 1, 2]',
  outputText: (r: number) => (r < 0 ? '-1 (no start works)' : `start station = ${r}`),
  trace(t, { gas, cost }): number {
    const net = gas.map((g, i) => g - cost[i]);
    const rows = [aux('gas', gas), aux('cost', cost)];
    let total = 0;
    let tank = 0;
    let start = 0;
    const at = (i: number): Record<string, number> => (start < net.length ? { i, start } : { i });
    t.step(1, 'net gain', 'Each bar is gas minus cost: what the tank gains or loses by leaving that station.', bars(net, { pointers: { start }, aux: rows }), { total, tank, start });
    for (let i = 0; i < net.length; i += 1) {
      total += net[i];
      tank += net[i];
      t.step(3, `tank = ${tank}`, `Leaving station ${i}: +${gas[i]} gas, -${cost[i]} cost. The tank is now ${tank}.`, bars(net, { active: [i], dim: range(0, start), pointers: at(i), aux: rows }), { total, tank, start });
      if (tank < 0) {
        const from = start;
        start = i + 1;
        tank = 0;
        t.step(4, start < net.length ? `restart at ${start}` : 'no start left', `The tank went negative, so ${from === i ? `station ${i} cannot be the start` : `no station from ${from} to ${i} can be the start`}. ${start < net.length ? `Try station ${start} with an empty tank.` : 'There is no later station to try.'}`, bars(net, { active: [i], dim: range(0, start).filter((x) => x !== i), pointers: at(i), aux: rows }), { total, tank, start });
      }
    }
    const answer = total >= 0 ? start : -1;
    t.step(5, answer < 0 ? 'impossible' : `start = ${start}`, answer < 0 ? `The total is ${total}: there is less gas than the trip costs, so no start works.` : `The total is ${total}, which is not negative, so a full circle is possible, and it must start at station ${start}.`, bars(net, { active: answer < 0 ? [] : [answer], aux: rows }), { total, answer });
    return answer;
  },
});

const taskScheduler = lesson({
  slug: 'task-scheduler',
  focus: 'In every block of n + 1 slots, run the tasks that have the most copies left',
  code: ['left = count of each task; time = 0', 'while any task is left:', '  for slot in range(n + 1):', '    if an unused task is left: run the one with most copies', '    elif work remains: stay idle', '    time += 1', 'return time'],
  time: 'O(total time · 26)', space: 'O(1) (26 letters)',
  sample: { tasks: ['A', 'A', 'A', 'B', 'B', 'C'], n: 2 },
  inputText: 'tasks = [A, A, A, B, B, C], n = 2',
  outputText: (r: number) => `least time = ${r}`,
  trace(t, { tasks, n }): number {
    const names = [...new Set(tasks)].sort();
    const left = names.map((name) => tasks.filter((x) => x === name).length);
    const timeline: string[] = [];
    const view = (active: number[], used: number[]) => bars(left, { labels: names, active, done: used.filter((x) => !active.includes(x)), aux: [aux('timeline', timeline, timeline.length ? [timeline.length - 1] : [])] });
    t.step(1, 'count tasks', `Bars show how many copies of each task are left. The same task must wait ${plural(n, 'slot')} before it runs again.`, view([], []), { n, time: 0 });
    let block = 0;
    while (left.some((x) => x > 0)) {
      block += 1;
      const used: number[] = [];
      for (let slot = 0; slot <= n && left.some((x) => x > 0); slot += 1) {
        let pick = -1;
        for (let i = 0; i < left.length; i += 1) if (!used.includes(i) && left[i] > 0 && (pick < 0 || left[i] > left[pick])) pick = i;
        if (pick >= 0) {
          left[pick] -= 1;
          used.push(pick);
          timeline.push(names[pick]);
          t.step(4, `run ${names[pick]}`, `Block ${block}, slot ${slot + 1} of ${n + 1}: ${names[pick]} has the most copies among tasks not yet used in this block. ${left[pick]} left.`, view([pick], used), { block, time: timeline.length, left: left.reduce((a, b) => a + b, 0) });
        } else {
          timeline.push('idle');
          t.step(5, 'idle', `Block ${block}, slot ${slot + 1} of ${n + 1}: everything left has already run in this block, so the CPU waits.`, view([], used), { block, time: timeline.length, left: left.reduce((a, b) => a + b, 0) });
        }
      }
    }
    t.step(7, `time = ${timeline.length}`, `All tasks have run in ${plural(timeline.length, 'slot')}, including ${timeline.filter((x) => x === 'idle').length} idle.`, view([], []), { n, time: timeline.length });
    return timeline.length;
  },
});

type Pair = [number, number];
const toSpans = (pairs: Pair[]) => pairs.map(([start, end]) => ({ start, end }));
const pairText = (pairs: Pair[]) => pairs.map((p) => show(p));

const mergeIntervals = lesson({
  slug: 'merge-intervals',
  focus: 'Sorted by start, an interval can only overlap the last merged one',
  code: ['sort intervals by start', 'merged = [first interval]', 'for start, end in the rest:', '  if start <= merged[-1].end: merged[-1].end = max(merged[-1].end, end)', '  else: merged.append([start, end])', 'return merged'],
  time: 'O(n log n)', space: 'O(n)',
  sample: [[8, 10], [1, 3], [2, 6], [15, 18], [9, 12]] as Pair[],
  inputText: 'intervals = [[8, 10], [1, 3], [2, 6], [15, 18], [9, 12]]',
  outputText: (r: Pair[]) => show(r),
  trace(t, input): Pair[] {
    const merged: Pair[] = [];
    if (input.length === 0) {
      t.step(6, 'no intervals', 'There is nothing to merge.', spans([]), {});
      return merged;
    }
    t.step(1, 'as given', 'The intervals arrive in any order.', spans(toSpans(input)), { intervals: input.length });
    const items = input.sort((a, b) => a[0] - b[0]);
    const rows = () => [aux('merged', pairText(merged), merged.length ? [merged.length - 1] : [])];
    t.step(1, 'sort by start', 'After sorting by start, anything that overlaps sits next to each other.', spans(toSpans(items), { aux: rows() }), { intervals: items.length });
    merged.push([...items[0]]);
    t.step(2, `take ${show(items[0])}`, `${show(items[0])} opens the first merged interval.`, spans(toSpans(items), { active: [0], aux: rows() }), { 'current end': items[0][1] });
    for (let i = 1; i < items.length; i += 1) {
      const [start, end] = items[i];
      const last = merged[merged.length - 1];
      if (start <= last[1]) {
        const before = last[1];
        last[1] = Math.max(last[1], end);
        t.step(4, `merge ${show(items[i])}`, `${start} ≤ ${before}, so ${show(items[i])} overlaps. The merged interval now ends at max(${before}, ${end}) = ${last[1]}.`, spans(toSpans(items), { active: [i], done: range(0, i), aux: rows() }), { start, 'current end': last[1], merged: merged.length });
      } else {
        merged.push([start, end]);
        t.step(5, `start ${show(items[i])}`, `${start} > ${last[1]}, so there is a gap. ${show(items[i])} starts a new merged interval.`, spans(toSpans(items), { active: [i], done: range(0, i), aux: rows() }), { start, 'current end': end, merged: merged.length });
      }
    }
    t.step(6, `${merged.length} left`, `${plural(items.length, 'interval')} became ${merged.length}. The bars now show the result.`, spans(toSpans(merged), { done: range(0, merged.length), aux: rows() }), { merged: merged.length });
    return merged;
  },
});

const insertInterval = lesson({
  slug: 'insert-interval',
  focus: 'Copy what ends before the new interval, absorb what overlaps it, then copy the rest',
  code: ['while intervals[i].end < new.start: result.append(intervals[i]); i += 1', 'while intervals[i].start <= new.end:', '  new = [min(starts), max(ends)]; i += 1', 'result.append(new)', 'append the remaining intervals', 'return result'],
  time: 'O(n)', space: 'O(n)',
  sample: { intervals: [[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]] as Pair[], added: [4, 8] as Pair },
  inputText: 'intervals = [[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], new = [4, 8]',
  outputText: (r: Pair[]) => show(r),
  trace(t, { intervals, added }): Pair[] {
    const n = intervals.length;
    const result: Pair[] = [];
    const kept: number[] = [];
    const merged: number[] = [];
    let current: Pair = [...added];
    // The new interval is always drawn as the last row.
    const view = (active: number[]) => spans(toSpans([...intervals, current]), { active, done: kept, dim: merged.filter((x) => !active.includes(x)), aux: [aux('result', pairText(result))] });
    t.step(1, `insert ${show(added)}`, `The intervals are already sorted. The bottom bar is the new one, ${show(added)}.`, view([n]), { new: show(current) });
    let i = 0;
    for (; i < n && intervals[i][1] < current[0]; i += 1) {
      result.push(intervals[i]);
      kept.push(i);
      t.step(1, `keep ${show(intervals[i])}`, `${show(intervals[i])} ends before ${current[0]}, so it cannot overlap. Copy it.`, view([i]), { new: show(current), result: result.length });
    }
    for (; i < n && intervals[i][0] <= current[1]; i += 1) {
      current = [Math.min(current[0], intervals[i][0]), Math.max(current[1], intervals[i][1])];
      merged.push(i);
      t.step(3, `absorb ${show(intervals[i])}`, `${show(intervals[i])} overlaps the new interval, which grows to ${show(current)}.`, view([i, n]), { new: show(current), result: result.length });
    }
    result.push(current);
    t.step(4, `add ${show(current)}`, `Nothing else overlaps. Add ${show(current)} to the result.`, view([n]), { new: show(current), result: result.length });
    for (; i < n; i += 1) {
      result.push(intervals[i]);
      kept.push(i);
      t.step(5, `keep ${show(intervals[i])}`, `${show(intervals[i])} starts after ${current[1]}. Copy it.`, view([i]), { new: show(current), result: result.length });
    }
    t.step(6, 'inserted', `The result has ${plural(result.length, 'interval')}, still sorted and without overlaps.`, spans(toSpans(result), { done: range(0, result.length), aux: [aux('result', pairText(result))] }), { result: result.length });
    return result;
  },
});

const nonOverlapping = lesson({
  slug: 'non-overlapping-intervals',
  focus: 'Always keep the interval that ends first: it leaves the most room for the rest',
  code: ['sort intervals by end', 'last_end = -infinity; removed = 0', 'for start, end in intervals:', '  if start >= last_end: last_end = end', '  else: removed += 1', 'return removed'],
  time: 'O(n log n)', space: 'O(1)',
  sample: [[1, 2], [2, 3], [3, 4], [1, 3], [2, 5]] as Pair[],
  inputText: 'intervals = [[1, 2], [2, 3], [3, 4], [1, 3], [2, 5]]',
  outputText: (r: number) => `remove ${r}`,
  trace(t, input): number {
    const items = input.sort((a, b) => a[1] - b[1]);
    let lastEnd = -Infinity;
    let removed = 0;
    const kept: number[] = [];
    const gone: number[] = [];
    const view = (active: number[]) => spans(toSpans(items), { active, done: kept.filter((x) => !active.includes(x)), dim: gone.filter((x) => !active.includes(x)) });
    t.step(1, 'sort by end', 'Sort by where each interval ends.', view([]), { intervals: items.length });
    items.forEach(([start, end], i) => {
      if (start >= lastEnd) {
        const before = lastEnd;
        lastEnd = end;
        kept.push(i);
        t.step(4, `keep ${show(items[i])}`, before === -Infinity ? `${show(items[i])} ends first, so keep it.` : `It starts at ${start}, not before the last kept end ${before}. Keep it.`, view([i]), { 'last end': lastEnd, kept: kept.length, removed });
      } else {
        removed += 1;
        gone.push(i);
        t.step(5, `remove ${show(items[i])}`, `It starts at ${start}, before the last kept end ${lastEnd}, so the two overlap. Remove it.`, view([i]), { 'last end': lastEnd, kept: kept.length, removed });
      }
    });
    t.step(6, `removed = ${removed}`, `${plural(kept.length, 'interval')} can stay, so ${removed} must go.`, view([]), { kept: kept.length, removed });
    return removed;
  },
});

export const greedyLessons = [container, trapping, jumpGame, jumpGameTwo, gasStation, taskScheduler, mergeIntervals, insertInterval, nonOverlapping];
