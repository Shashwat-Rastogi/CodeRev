export type VisualType = 'array' | 'matrix' | 'stack' | 'nodes' | 'graph' | 'bars' | 'bits' | 'intervals';

export type Cell = string | number;

export interface AuxRow {
  label: string;
  items: Cell[];
  /** Highlighted positions in `items`. */
  active?: number[];
}

export interface IntervalItem {
  start: number;
  end: number;
}

export interface BitRow {
  label: string;
  bits: string;
}

export interface LessonFrame {
  visualType: VisualType;

  /** array: cell contents. stack: the input being read. */
  values?: Cell[];
  /** array / bars: caption under each cell. Defaults to the index. */
  labels?: Cell[];
  matrix?: Cell[][];
  /** matrix: small corner text for each cell. */
  notes?: Cell[][];
  rowLabels?: string[];
  colLabels?: string[];
  stack?: Cell[];
  nodes?: string[];
  /** nodes: index each node's `next` points to, or null. */
  next?: (number | null)[];
  /** nodes: links run in both directions. */
  doubly?: boolean;
  /** nodes: [column, row] of each node. Defaults to a single row. */
  slots?: [number, number][];
  /** graph: index pairs. */
  edges?: [number, number][];
  edgeLabels?: string[];
  activeEdges?: number[];
  directed?: boolean;
  /** graph: node centres, 0..1 on both axes. Defaults to a circle. */
  layout?: [number, number][];
  bars?: number[];
  /** bars: lowest and highest value over the whole walkthrough, so the scale never changes between steps. */
  barRange?: [number, number];
  /** bars: amount stacked on top of each bar (trapped water). */
  fill?: number[];
  /** bars: a filled rectangle between two bars (container area). */
  region?: { from: number; to: number; height: number };
  bitRows?: BitRow[];
  intervals?: IntervalItem[];

  /** What this step is looking at. */
  active?: number[];
  /** Settled: visited, sorted, matched. */
  done?: number[];
  /** Ruled out, or not part of the current search range. */
  dim?: number[];
  pointers?: Record<string, number>;
  /** Helper data structures and output, drawn under the scene. */
  aux?: AuxRow[];

  codeLine: number;
  commentary: string;
  state: { label: string; value: string }[];
}

export type FrameView = Omit<LessonFrame, 'codeLine' | 'commentary' | 'state'>;

export interface LessonRun<R = unknown> {
  frames: LessonFrame[];
  result: R;
}

export interface Lesson<I = unknown, R = unknown> {
  slug: string;
  focus: string;
  code: string[];
  time: string;
  space: string;
  sample: I;
  inputText: string;
  run: (input: I) => LessonRun<R>;
  outputText: (result: R) => string;
}
