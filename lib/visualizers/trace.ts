import type { AuxRow, BitRow, Cell, FrameView, IntervalItem, Lesson, LessonFrame } from './types';

type StateValue = string | number | boolean;

/** Collects the frames a lesson emits while its algorithm runs. */
export class Trace {
  readonly frames: LessonFrame[] = [];

  step(codeLine: number, phase: string, commentary: string, view: FrameView, state: Record<string, StateValue> = {}) {
    const frame: LessonFrame = {
      ...structuredClone(view),
      codeLine,
      commentary,
      // Two pointers can sit on one cell; highlight it once.
      ...(view.active && { active: [...new Set(view.active)] }),
      state: [
        { label: 'phase', value: phase },
        ...Object.entries(state).map(([label, value]) => ({ label, value: String(value) })),
      ],
    };
    this.frames.push(frame);
    return frame;
  }
}

export interface LessonSpec<I, R> extends Omit<Lesson<I, R>, 'run'> {
  trace: (t: Trace, input: I) => R;
}

/** Lowest and highest point any bar reaches, always including the zero line. */
export function barRange(frames: Pick<FrameView, 'bars' | 'fill'>[]): [number, number] {
  const tops = frames.flatMap(({ bars = [], fill }) => bars.map((value, i) => value + (fill?.[i] ?? 0)));
  return [Math.min(0, ...frames.flatMap(({ bars = [] }) => bars)), Math.max(0, ...tops)];
}

/** Gives every bar frame of one walkthrough the same scale. */
export function withBarRange<F extends FrameView>(frames: F[]): F[] {
  if (!frames.some((frame) => frame.bars)) return frames;
  const shared = barRange(frames);
  return frames.map((frame) => (frame.bars ? { ...frame, barRange: shared } : frame));
}

/** Inputs are cloned, so a lesson may mutate its own copy. */
export function lesson<I, R>({ trace, ...rest }: LessonSpec<I, R>): Lesson {
  return {
    ...rest,
    run(input: I) {
      const t = new Trace();
      const result = trace(t, structuredClone(input));
      return { frames: withBarRange(t.frames), result };
    },
  } as unknown as Lesson;
}

/** Compact, readable form of a value: [1, 2], "ab", true. */
export function show(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(show).join(', ')}]`;
  if (typeof value === 'string') return `"${value}"`;
  if (value === Infinity) return '∞';
  if (value === -Infinity) return '-∞';
  return String(value);
}

export const inf = (value: number): Cell => (value === Infinity ? '∞' : value);

export const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

export const aux = (label: string, items: Cell[], active?: number[]): AuxRow => ({ label, items, active });

type Extra = Omit<FrameView, 'visualType'>;

/** Drops pointers that sit outside 0..length-1 (they are "off the end"). */
function clampPointers(extra: Extra, length: number): Extra {
  if (!extra.pointers) return extra;
  return { ...extra, pointers: Object.fromEntries(Object.entries(extra.pointers).filter(([, i]) => i >= 0 && i < length)) };
}

export const arr = (values: Cell[], extra: Extra = {}): FrameView => ({ visualType: 'array', values, ...clampPointers(extra, values.length) });
export const bars = (values: number[], extra: Extra = {}): FrameView => ({ visualType: 'bars', bars: values, ...clampPointers(extra, values.length) });
export const grid = (matrix: Cell[][], extra: Extra = {}): FrameView => ({ visualType: 'matrix', matrix, ...extra });
export const stk = (stack: Cell[], extra: Extra = {}): FrameView => ({ visualType: 'stack', stack, ...extra });
export const graph = (nodes: string[], edges: [number, number][], extra: Extra = {}): FrameView => ({ visualType: 'graph', nodes, edges, ...extra });
export const list = (nodes: string[], next: (number | null)[], extra: Extra = {}): FrameView => ({ visualType: 'nodes', nodes, next, ...clampPointers(extra, nodes.length) });
export const bitsView = (bitRows: BitRow[], extra: Extra = {}): FrameView => ({ visualType: 'bits', bitRows, ...extra });
export const spans = (intervals: IntervalItem[], extra: Extra = {}): FrameView => ({ visualType: 'intervals', intervals, ...extra });

export const chars = (text: string): string[] => [...text].map((c) => (c === ' ' ? '␣' : c));

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const DIRS: [number, number][] = [[-1, 0], [0, 1], [1, 0], [0, -1]];
