/**
 * Checks for questions where one stored answer cannot decide: several answers are right, or the
 * solution returns random values. Each check works from the input, so it accepts every right answer.
 *
 * Random results are also checked for fairness. The limits are six standard deviations wide, so a
 * correct solution is refused less than once in a hundred million runs, while always returning the
 * first item or ignoring weights is caught by the longer hidden tests.
 */
import { parseJudgeInput } from './input';

type Check = (actual: unknown, args: unknown[], expected: unknown) => boolean;
type Call = { name: string; values: unknown[]; result: unknown };

const isList = Array.isArray;
const key = (value: unknown) => JSON.stringify(value);
const isInt = (value: unknown): value is number => Number.isInteger(value);

/** Whether the samples only hold listed items, each about as often as its weight says. */
function fair(samples: string[], weights: Map<string, number>): boolean {
  const counts = new Map<string, number>();
  for (const sample of samples) {
    if (!weights.has(sample)) return false;
    counts.set(sample, (counts.get(sample) ?? 0) + 1);
  }
  const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0);
  return [...weights].every(([item, weight]) => {
    const chance = weight / total;
    const expected = samples.length * chance;
    // Too few samples say nothing about fairness.
    if (expected < 30) return true;
    return Math.abs((counts.get(item) ?? 0) - expected) <= 6 * Math.sqrt(expected * (1 - chance)) + 3;
  });
}

const evenly = (items: unknown[]) => {
  const weights = new Map<string, number>();
  for (const item of items) weights.set(key(item), (weights.get(key(item)) ?? 0) + 1);
  return weights;
};

/** Checks the answers of a class one call at a time. `start` gets the constructor arguments. */
function replay(start: (...values: never[]) => { call: (call: Call) => boolean; end?: () => boolean }): Check {
  return (actual, args) => {
    const [names, values] = args as [string[], unknown[][]];
    if (!isList(actual) || actual.length !== names.length || actual[0] !== null) return false;
    const { call, end } = start(...(values[0] as never[]));
    return names.slice(1).every((name, i) => call({ name, values: values[i + 1], result: actual[i + 1] })) && (end?.() ?? true);
  };
}

/** A class with one method that returns a random item. */
const randomPicks = (weigh: (...values: never[]) => Map<string, number>, read: (result: unknown) => unknown = (result) => result) =>
  replay((...values) => {
    const weights = weigh(...values);
    const samples: string[] = [];
    return { call: ({ result }) => { samples.push(key(read(result))); return true; }, end: () => fair(samples, weights) };
  });

/** A collection with insert, remove and getRandom, with or without repeats. */
const randomCollection = (repeats: boolean) => replay(() => {
  const held: number[] = [];
  let samples: string[] = [];
  const settle = () => { const good = samples.length === 0 || fair(samples, evenly(held)); samples = []; return good; };
  return {
    call: ({ name, values, result }) => {
      if (name === 'getRandom') { samples.push(key(result)); return true; }
      if (!settle()) return false;
      const value = values[0] as number;
      const at = held.indexOf(value);
      if (name === 'insert') {
        if (at < 0 || repeats) held.push(value);
        return result === at < 0;
      }
      if (at >= 0) held.splice(at, 1);
      return result === at >= 0;
    },
    end: settle,
  };
});

function orders<T>(items: T[]): T[][] {
  return items.length === 0 ? [[]] : items.flatMap((item, i) => orders([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));
}

const sorted = (items: unknown[]) => items.map(key).sort().join();
const isPoint = (value: unknown): value is [number, number] => isList(value) && value.length === 2 && value.every((item) => typeof item === 'number');

const CHECKS: Record<string, Check> = {
  'find-peak-element': (actual, [nums]) => {
    const list = nums as number[];
    return isInt(actual) && actual >= 0 && actual < list.length &&
      (actual === 0 || list[actual - 1] < list[actual]) && (actual === list.length - 1 || list[actual + 1] < list[actual]);
  },
  'course-schedule-ii': (actual, [count, pairs], expected) => {
    if (!isList(actual) || !isList(expected)) return false;
    if (expected.length === 0) return actual.length === 0;
    const place = new Map(actual.map((course, i) => [course, i]));
    return actual.length === count && place.size === count && actual.every((course) => isInt(course) && course >= 0 && course < (count as number)) &&
      (pairs as number[][]).every(([course, before]) => place.get(before)! < place.get(course)!);
  },
  'largest-divisible-subset': (actual, [nums], expected) => {
    if (!isList(actual) || !isList(expected) || actual.length !== expected.length || new Set(actual).size !== actual.length) return false;
    const order = ([...actual] as number[]).sort((a, b) => a - b);
    return order.every((value, i) => (nums as number[]).includes(value) && (i === 0 || value % order[i - 1] === 0));
  },
  'sort-characters-by-frequency': (actual, [text]) => {
    // Answers made of digits alone can arrive as a number when they are printed without quotes.
    const answer = String(actual);
    if (sorted([...answer]) !== sorted([...String(text)])) return false;
    const runs = answer.match(/(.)\1*/g) ?? [];
    return new Set(runs.map((run) => run[0])).size === runs.length && runs.every((run, i) => i === 0 || run.length <= runs[i - 1].length);
  },
  'all-oone-data-structure': replay(() => {
    const counts = new Map<string, number>();
    return {
      call: ({ name, values, result }) => {
        const word = values[0] as string;
        if (name === 'inc') counts.set(word, (counts.get(word) ?? 0) + 1);
        else if (name === 'dec') {
          if (counts.get(word) === 1) counts.delete(word);
          else counts.set(word, counts.get(word)! - 1);
        } else if (counts.size === 0) return result === '';
        else return counts.get(result as string) === Math[name === 'getMaxKey' ? 'max' : 'min'](...counts.values());
        return true;
      },
    };
  }),
  'insert-delete-getrandom-o1': randomCollection(false),
  'insert-delete-getrandom-o1-duplicates-allowed': randomCollection(true),
  'linked-list-random-node': randomPicks((head: number[]) => evenly(head)),
  'random-pick-with-weight': randomPicks((weights: number[]) => new Map(weights.map((weight, i) => [key(i), weight]))),
  'random-pick-with-blacklist': replay((count: number, blacklist: number[]) => {
    const barred = new Set(blacklist);
    const samples: string[] = [];
    return {
      call: ({ result }) => { samples.push(key(result)); return isInt(result) && result >= 0 && result < count && !barred.has(result); },
      end: () => count > 1000 || fair(samples, evenly(Array.from({ length: count }, (_item, i) => i).filter((i) => !barred.has(i)))),
    };
  }),
  'random-pick-index': replay((nums: number[]) => {
    const samples = new Map<number, string[]>();
    return {
      call: ({ values, result }) => {
        const target = values[0] as number;
        samples.set(target, [...(samples.get(target) ?? []), key(result)]);
        return isInt(result) && nums[result] === target;
      },
      end: () => [...samples].every(([target, picks]) => fair(picks, evenly(nums.flatMap((num, i) => (num === target ? [i] : []))))),
    };
  }),
  'shuffle-an-array': replay((nums: number[]) => {
    const samples: string[] = [];
    return {
      call: ({ name, result }) => {
        if (name === 'reset') return key(result) === key(nums);
        samples.push(key(result));
        return isList(result) && sorted(result) === sorted(nums);
      },
      end: () => nums.length > 4 || fair(samples, evenly(orders(nums))),
    };
  }),
  'random-flip-matrix': replay((rows: number, columns: number) => {
    const flipped = new Set<string>();
    const first: string[] = [];
    return {
      call: ({ name, result }) => {
        if (name === 'reset') { flipped.clear(); return result === null; }
        if (!isPoint(result) || !result.every(isInt)) return false;
        const [row, column] = result;
        const cell = key(result);
        if (row < 0 || row >= rows || column < 0 || column >= columns || flipped.has(cell)) return false;
        // Only the first flip after a reset has the same chances every time.
        if (flipped.size === 0) first.push(cell);
        flipped.add(cell);
        return true;
      },
      end: () => rows * columns > 50 ||
        fair(first, evenly(Array.from({ length: rows * columns }, (_item, i) => [Math.floor(i / columns), i % columns]))),
    };
  }),
  'generate-random-point-in-a-circle': replay((radius: number, x: number, y: number) => {
    const rings: string[] = [];
    const quarters: string[] = [];
    // Programs print about twelve digits, so large centres lose a little precision.
    const slack = 1e-5 * Math.max(1, radius);
    return {
      call: ({ result }) => {
        if (!isPoint(result)) return false;
        const [dx, dy] = [result[0] - x, result[1] - y];
        const distance = Math.hypot(dx, dy);
        // Half of the area lies within radius / sqrt(2).
        rings.push(key(distance < radius / Math.SQRT2));
        quarters.push(key([dx < 0, dy < 0]));
        return distance <= radius + slack;
      },
      end: () => fair(rings, evenly([true, false])) && fair(quarters, evenly([[true, true], [true, false], [false, true], [false, false]])),
    };
  }),
  'random-point-in-non-overlapping-rectangles': replay((rects: number[][]) => {
    const sizes = rects.map(([x1, y1, x2, y2]) => (x2 - x1 + 1) * (y2 - y1 + 1));
    const samples: string[] = [];
    const points: string[] = [];
    return {
      call: ({ result }) => {
        if (!isPoint(result) || !result.every(isInt)) return false;
        const at = rects.findIndex(([x1, y1, x2, y2]) => result[0] >= x1 && result[0] <= x2 && result[1] >= y1 && result[1] <= y2);
        samples.push(key(at)); points.push(key(result));
        return at >= 0;
      },
      end: () => fair(samples, new Map(sizes.map((size, i) => [key(i), size]))) && (sizes.reduce((sum, size) => sum + size, 0) > 50 ||
        fair(points, evenly(rects.flatMap(([x1, y1, x2, y2], i) => Array.from({ length: sizes[i] }, (_item, at) => [x1 + (at % (x2 - x1 + 1)), y1 + Math.floor(at / (x2 - x1 + 1))]))))),
    };
  }),
  'implement-rand10-using-rand7': (actual, [count]) =>
    isList(actual) && actual.length === count && fair(actual.map(key), evenly([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])),
};

/** Questions whose right answer changes on every run, so two runs or two programs cannot be compared. */
export const RANDOM_PROBLEMS = new Set([
  'insert-delete-getrandom-o1', 'insert-delete-getrandom-o1-duplicates-allowed', 'linked-list-random-node', 'random-pick-with-weight',
  'random-pick-with-blacklist', 'random-pick-index', 'shuffle-an-array', 'random-flip-matrix', 'generate-random-point-in-a-circle',
  'random-point-in-non-overlapping-rectangles', 'implement-rand10-using-rand7',
]);

/** True or false when the question has its own check, null when the stored answer decides. */
export function checkAnswer(slug: string, input: string, actual: unknown, expected: unknown): boolean | null {
  if (!Object.hasOwn(CHECKS, slug)) return null;
  try {
    return CHECKS[slug](actual, parseJudgeInput(input).args, expected);
  } catch {
    // An answer of a completely different shape.
    return false;
  }
}

/** Whether the question has its own check, which needs the full answer. */
export const hasChecker = (slug: string) => Object.hasOwn(CHECKS, slug);
