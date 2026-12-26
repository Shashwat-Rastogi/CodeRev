import type { LessonFrame } from './types';

/** Lists everything in a frame that the renderer could not draw faithfully. */
export function frameProblems(frame: LessonFrame, codeLines: number): string[] {
  const problems: string[] = [];
  const sizes: Record<LessonFrame['visualType'], number | undefined> = {
    array: frame.values?.length,
    stack: frame.values?.length ?? 0,
    bars: frame.bars?.length,
    matrix: frame.matrix && frame.matrix.length * (frame.matrix[0]?.length ?? 0),
    nodes: frame.nodes?.length,
    graph: frame.nodes?.length,
    bits: frame.bitRows?.[0]?.bits.length,
    intervals: frame.intervals?.length,
  };
  const size = sizes[frame.visualType];
  if (size === undefined) return [`${frame.visualType} frame has no data`];

  const inside = (i: number, n = size) => Number.isInteger(i) && i >= 0 && i < n;
  for (const key of ['active', 'done', 'dim'] as const) {
    const items = frame[key] || [];
    if (!items.every((i) => inside(i))) problems.push(`${key} index out of range: ${items}`);
    if (new Set(items).size !== items.length) problems.push(`${key} repeats an index: ${items}`);
  }
  for (const [name, i] of Object.entries(frame.pointers || {})) if (!inside(i)) problems.push(`pointer ${name}=${i} is out of range`);
  if (!inside(frame.codeLine - 1, codeLines)) problems.push(`code line ${frame.codeLine} does not exist`);

  if (frame.visualType === 'stack' && !frame.stack) problems.push('stack frame has no stack');
  if (frame.labels && frame.labels.length !== size) problems.push('labels do not match the cells');
  if (frame.fill && frame.fill.length !== size) problems.push('fill does not match the bars');
  if (frame.region && !(inside(frame.region.from) && inside(frame.region.to))) problems.push('region is out of range');
  if (frame.bars?.some((v) => !Number.isFinite(v))) problems.push('bar is not a finite number');
  if (frame.matrix) {
    const cols = frame.matrix[0]?.length ?? 0;
    if (frame.matrix.some((r) => r.length !== cols)) problems.push('matrix rows differ in length');
    if (frame.notes && (frame.notes.length !== frame.matrix.length || frame.notes.some((r) => r.length !== cols))) problems.push('notes do not match the matrix');
    if (frame.rowLabels && frame.rowLabels.length !== frame.matrix.length) problems.push('row labels do not match');
    if (frame.colLabels && frame.colLabels.length !== cols) problems.push('column labels do not match');
  }
  if (frame.next && (frame.next.length !== size || frame.next.some((i) => i !== null && !inside(i)))) problems.push('a next link points nowhere');
  if (frame.slots && frame.slots.length !== size) problems.push('slots do not match the nodes');
  if (frame.layout && (frame.layout.length !== size || frame.layout.flat().some((v) => !(v >= 0 && v <= 1)))) problems.push('layout does not match the nodes');
  const edges = frame.edges || [];
  if (edges.some(([a, b]) => !inside(a) || !inside(b))) problems.push('an edge points nowhere');
  if (frame.edgeLabels && frame.edgeLabels.length !== edges.length) problems.push('edge labels do not match');
  if (frame.activeEdges?.some((i) => !inside(i, edges.length))) problems.push('active edge is out of range');
  if (frame.bitRows?.some((r) => r.bits.length !== size || /[^01]/.test(r.bits))) problems.push('bit rows are malformed');
  if (frame.intervals?.some((r) => !(r.start <= r.end))) problems.push('interval ends before it starts');
  for (const row of frame.aux || []) if (row.active?.some((i) => !inside(i, row.items.length))) problems.push(`aux "${row.label}" highlights a missing item`);

  const text = [frame.commentary, ...frame.state.flatMap((s) => [s.label, s.value]), ...(frame.aux || []).flatMap((a) => [a.label, ...a.items.map(String)]), ...(frame.values || []).map(String), ...(frame.matrix || []).flat().map(String), ...(frame.nodes || [])];
  if (text.some((s) => /undefined|NaN|\[object/.test(s))) problems.push(`broken text: ${text.find((s) => /undefined|NaN|\[object/.test(s))}`);
  if (frame.commentary.trim().length < 12) problems.push('commentary is missing');
  if (!frame.state.some((s) => s.label === 'phase' && s.value)) problems.push('phase is missing');
  if (new Set(frame.state.map((s) => s.label)).size !== frame.state.length) problems.push('state labels repeat');
  return problems;
}
