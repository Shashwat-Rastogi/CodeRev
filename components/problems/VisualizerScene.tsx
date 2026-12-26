'use client';

import React from 'react';
import { barRange } from '@/lib/visualizers/trace';
import type { AuxRow, Cell, LessonFrame } from '@/lib/visualizers/types';

type SceneFrameData = Omit<LessonFrame, 'codeLine' | 'commentary' | 'state'> & { commentary?: string };
type Tone = 'active' | 'done' | 'dim' | 'default';

export const SCENE_THEME = {
  active: { fill: '#b45309', stroke: '#fbbf24', text: '#fff7ed' },
  done: { fill: '#134e4a', stroke: '#2dd4bf', text: '#ccfbf1' },
  dim: { fill: '#111115', stroke: '#3f3f46', text: '#a1a1aa' },
  default: { fill: '#18181d', stroke: '#52525b', text: '#f8fafc' },
  link: '#a1a1aa',
  muted: '#a8a29e',
  pointer: '#fcd34d',
  water: '#38bdf8',
  background: '#08080a',
} as const;

const WIDTH = 680;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// Colours only: SVG text cannot slide, so moving the shapes would pull them away from their labels.
const smooth = 'motion-safe:transition-[fill,stroke,opacity] motion-safe:duration-300';

function toneOf(frame: SceneFrameData, index: number): Tone {
  if (frame.active?.includes(index)) return 'active';
  if (frame.done?.includes(index)) return 'done';
  if (frame.dim?.includes(index)) return 'dim';
  return 'default';
}

/** Largest font that fits `text` in `width`, up to `max`. */
function fit(text: Cell, width: number, max: number) {
  return Math.max(6, Math.min(max, width / (Math.max(String(text).length, 1) * 0.62)));
}

function Text({ x, y, size, fill = SCENE_THEME.muted, anchor = 'middle', bold = false, children }: {
  x: number; y: number; size: number; fill?: string; anchor?: 'start' | 'middle' | 'end'; bold?: boolean; children: React.ReactNode;
}) {
  return <text x={x} y={y} dominantBaseline="central" textAnchor={anchor} fill={fill} fontSize={size} fontWeight={bold ? 700 : 500} fontFamily={MONO}>{children}</text>;
}

/** Below this many screen pixels per drawing unit, labels are too small to read, so the drawing scrolls instead. */
const MIN_SCALE = 0.72;

/** `width` is how much of the 680-unit canvas the drawing uses, measured around its centre. */
function Svg({ height, width = WIDTH, label, children }: { height: number; width?: number; label?: string; children: React.ReactNode }) {
  const shown = Math.min(WIDTH, Math.max(200, width));
  const id = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg viewBox={`${(WIDTH - shown) / 2} 0 ${shown} ${height}`} style={{ minWidth: shown * MIN_SCALE }} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label ? `Diagram. ${label}` : 'Algorithm state'} className="block h-full max-h-full w-full">
      <defs>
        {(['link', 'active'] as const).map((kind) => (
          <marker key={kind} id={`${kind}-${id}`} viewBox="0 0 8 8" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
            <path d="M0,0 L8,4 L0,8 z" fill={kind === 'link' ? SCENE_THEME.link : SCENE_THEME.active.stroke} />
          </marker>
        ))}
      </defs>
      <MarkerContext.Provider value={id}>{children}</MarkerContext.Provider>
    </svg>
  );
}

const MarkerContext = React.createContext('');
const useMarkers = () => {
  const id = React.useContext(MarkerContext);
  return { link: `url(#link-${id})`, active: `url(#active-${id})` };
};

function Box({ x, y, w, h, tone, text, size, note, radius = 7 }: { x: number; y: number; w: number; h: number; tone: Tone; text: Cell; size: number; note?: Cell; radius?: number }) {
  const theme = SCENE_THEME[tone];
  return (
    <g opacity={tone === 'dim' ? 0.45 : 1} className={smooth}>
      <rect x={x} y={y} width={w} height={h} rx={Math.min(radius, w / 4)} fill={theme.fill} stroke={theme.stroke} strokeWidth={tone === 'active' ? 2.5 : 1.5} data-active={tone === 'active' || undefined} className={smooth} />
      <Text x={x + w / 2} y={y + h / 2 + (note === undefined ? 0 : 3)} size={size} fill={theme.text} bold>{text}</Text>
      {note !== undefined && <Text x={x + 5} y={y + 9} size={10} anchor="start" fill={theme.text}>{note}</Text>}
    </g>
  );
}

/** Pointer names under a position. Names that share a position are stacked. */
function Pointers({ pointers, xOf, y }: { pointers?: Record<string, number>; xOf: (index: number) => number; y: number | ((index: number) => number) }) {
  const groups = new Map<number, string[]>();
  for (const [name, index] of Object.entries(pointers || {})) groups.set(index, [...(groups.get(index) || []), name]);
  return (
    <>
      {[...groups].map(([index, names]) => {
        const top = typeof y === 'number' ? y : y(index);
        const x = xOf(index);
        return (
          <g key={index}>
            <path d={`M ${x - 5} ${top + 7} L ${x + 5} ${top + 7} L ${x} ${top} Z`} fill={SCENE_THEME.pointer} />
            {names.map((name, i) => <Text key={name} x={x} y={top + 16 + i * 14} size={13} fill={SCENE_THEME.pointer} bold>{name}</Text>)}
          </g>
        );
      })}
    </>
  );
}

const stackedPointers = (pointers?: Record<string, number>) => {
  const counts = new Map<number, number>();
  for (const index of Object.values(pointers || {})) counts.set(index, (counts.get(index) || 0) + 1);
  return Math.max(0, ...counts.values());
};

const cellStep = (count: number, maxCell: number) => Math.min(maxCell, 640 / Math.max(count, 1));

function Cells({ frame, top, maxCell }: { frame: SceneFrameData; top: number; maxCell: number }) {
  const values = frame.values || [];
  const step = cellStep(values.length, maxCell);
  const box = step - (step > 34 ? 8 : 3);
  const start = (WIDTH - step * values.length) / 2;
  const xOf = (index: number) => start + index * step + step / 2;
  const longest = values.reduce<Cell>((a, b) => (String(b).length > String(a).length ? b : a), '');
  const size = fit(longest, box - 4, Math.min(24, box * 0.55));
  const labels = frame.labels || values.map((_, i) => i);
  const labelText = labels.reduce<Cell>((a, b) => (String(b).length > String(a).length ? b : a), '');
  return (
    <>
      {values.map((value, i) => (
        <g key={i}>
          <Box x={xOf(i) - box / 2} y={top} w={box} h={box} tone={toneOf(frame, i)} text={value} size={size} />
          <Text x={xOf(i)} y={top + box + 12} size={fit(labelText, step - 2, 12)}>{labels[i]}</Text>
        </g>
      ))}
      <Pointers pointers={frame.pointers} xOf={xOf} y={top + box + 24} />
    </>
  );
}

function ArrayScene({ frame }: { frame: SceneFrameData }) {
  const count = frame.values?.length || 0;
  return (
    <Svg height={170} width={count * cellStep(count, 76) + 40} label={frame.commentary}>
      {count ? <Cells frame={frame} top={14} maxCell={76} /> : <Text x={340} y={80} size={16}>empty</Text>}
    </Svg>
  );
}

function StackScene({ frame }: { frame: SceneFrameData }) {
  const stack = frame.stack || [];
  const hasInput = Boolean(frame.values?.length);
  const bottom = 312;
  const top = hasInput ? 124 : 24;
  const h = Math.min(36, (bottom - top - 6) / Math.max(stack.length, 1));
  const longest = stack.reduce<Cell>((a, b) => (String(b).length > String(a).length ? b : a), '');
  const width = Math.max(150, Math.min(400, String(longest).length * 10 + 40));
  const left = (WIDTH - width) / 2;
  const inputCount = frame.values?.length || 0;
  return (
    <Svg height={336} width={Math.max(420, width + 150, inputCount * cellStep(inputCount, 52) + 40)} label={frame.commentary}>
      {hasInput && <Cells frame={frame} top={6} maxCell={52} />}
      <path d={`M ${left - 8} ${top} V ${bottom} H ${left + width + 8} V ${top}`} fill="none" stroke={SCENE_THEME.default.stroke} strokeWidth={3} strokeLinejoin="round" />
      {stack.length === 0 && <Text x={340} y={bottom - 24} size={14}>empty</Text>}
      {stack.map((value, i) => {
        const y = bottom - (i + 1) * h - 3;
        const isTop = i === stack.length - 1;
        return (
          <g key={i}>
            <Box x={left} y={y + 2} w={width} h={h - 4} tone={isTop ? 'active' : 'default'} text={value} size={fit(value, width - 12, Math.min(16, h * 0.55))} />
            {isTop && <Text x={left + width + 18} y={y + h / 2} size={12} anchor="start" fill={SCENE_THEME.pointer}>← top</Text>}
          </g>
        );
      })}
      <Text x={340} y={bottom + 13} size={12}>stack</Text>
    </Svg>
  );
}

function MatrixScene({ frame }: { frame: SceneFrameData }) {
  const matrix = frame.matrix || [];
  const rows = matrix.length;
  const cols = matrix[0]?.length || 0;
  const padX = frame.rowLabels ? 28 : 0;
  const padY = frame.colLabels ? 24 : 0;
  const cell = Math.min(62, (328 - padY) / Math.max(rows, 1), (640 - padX) / Math.max(cols, 1));
  const left = (WIDTH - cols * cell + padX) / 2;
  const top = padY + 8;
  const box = cell - 5;
  const longest = matrix.flat().reduce<Cell>((a, b) => (String(b).length > String(a).length ? b : a), '');
  const size = fit(longest, box - 6, Math.min(22, box * 0.5));
  return (
    <Svg height={Math.max(180, top + rows * cell + 8)} width={cols * cell + padX + 24} label={frame.commentary}>
      {cols === 0 && <Text x={340} y={90} size={16}>empty</Text>}
      {frame.colLabels?.map((label, c) => <Text key={c} x={left + c * cell + cell / 2} y={12} size={14} fill={SCENE_THEME.pointer}>{label}</Text>)}
      {frame.rowLabels?.map((label, r) => <Text key={r} x={left - 14} y={top + r * cell + cell / 2} size={14} fill={SCENE_THEME.pointer}>{label}</Text>)}
      {matrix.map((row, r) => row.map((value, c) => (
        <Box key={`${r}-${c}`} x={left + c * cell + 2.5} y={top + r * cell + 2.5} w={box} h={box} tone={toneOf(frame, r * cols + c)} text={value} size={size} note={frame.notes?.[r]?.[c]} />
      )))}
    </Svg>
  );
}

function BarsScene({ frame }: { frame: SceneFrameData }) {
  const bars = frame.bars || [];
  const fill = frame.fill || bars.map(() => 0);
  const step = Math.min(64, 620 / Math.max(bars.length, 1));
  const width = step * 0.72;
  const start = (WIDTH - step * bars.length) / 2;
  const xOf = (i: number) => start + i * step + step / 2;
  const [low, high] = frame.barRange || barRange([frame]);
  const scale = 190 / Math.max(high - low, 1);
  const base = 26 + high * scale;
  const floor = base - low * scale + (low < 0 ? 18 : 0);
  const labels = frame.labels || bars.map((_, i) => i);
  const region = frame.region;
  return (
    <Svg height={Math.max(300, floor + 44 + stackedPointers(frame.pointers) * 14)} width={step * bars.length + 40} label={frame.commentary}>
      {bars.length === 0 && <Text x={340} y={120} size={16}>empty</Text>}
      {region && region.to > region.from && (
        <rect x={xOf(region.from)} y={base - region.height * scale} width={xOf(region.to) - xOf(region.from)} height={region.height * scale} fill={SCENE_THEME.water} opacity={0.3} className={smooth} />
      )}
      <line x1={start} x2={start + step * bars.length} y1={base} y2={base} stroke={SCENE_THEME.default.stroke} strokeWidth={2} />
      {bars.map((value, i) => {
        const tone = toneOf(frame, i);
        const theme = SCENE_THEME[tone];
        const height = Math.max(Math.abs(value) * scale, 2);
        const y = value < 0 ? base : base - height;
        const water = fill[i] * scale;
        return (
          <g key={i}>
            <g opacity={tone === 'dim' ? 0.45 : 1}>
              <rect x={xOf(i) - width / 2} y={y} width={width} height={height} rx={Math.min(3, height / 2)} fill={theme.fill} stroke={theme.stroke} strokeWidth={1.5} data-active={tone === 'active' || undefined} className={smooth} />
              <Text x={xOf(i)} y={value < 0 ? y + height + 10 : y - water - 10} size={fit(value, step - 2, 14)} fill={theme.stroke === SCENE_THEME.default.stroke ? SCENE_THEME.default.text : theme.stroke} bold>{value}</Text>
              <Text x={xOf(i)} y={floor + 12} size={fit(labels[i], step - 2, 12)}>{labels[i]}</Text>
            </g>
            {water > 0 && <rect x={xOf(i) - step / 2} y={y - water} width={step} height={water} fill={SCENE_THEME.water} opacity={0.55} />}
          </g>
        );
      })}
      <Pointers pointers={frame.pointers} xOf={xOf} y={floor + 22} />
    </Svg>
  );
}

function ListLinks({ frame, at, r }: { frame: SceneFrameData; at: (i: number) => [number, number]; r: number }) {
  const markers = useMarkers();
  const next = frame.next || (frame.nodes || []).map((_, i, all) => (i + 1 < all.length ? i + 1 : null));
  return (
    <>
      {next.map((to, from) => {
        const [x1, y1] = at(from);
        if (to === null) {
          return frame.doubly ? null : <Text key={from} x={x1 + r * 0.95} y={y1 - r * 0.95} size={13}>∅</Text>;
        }
        const [x2, y2] = at(to);
        const active = Boolean(frame.active?.includes(from));
        const props = { fill: 'none', stroke: active ? SCENE_THEME.active.stroke : SCENE_THEME.link, strokeWidth: 2, markerEnd: active ? markers.active : markers.link };
        const gap = r + 3;
        if (from === to) {
          return <path key={from} d={`M ${x1 - r * 0.6} ${y1 - gap + 5} C ${x1 - r * 1.6} ${y1 - r * 3}, ${x1 + r * 1.6} ${y1 - r * 3}, ${x1 + r * 0.6} ${y1 - gap + 5}`} {...props} />;
        }
        const hops = Math.abs((frame.slots?.[to]?.[0] ?? to) - (frame.slots?.[from]?.[0] ?? from));
        const mutual = next[to] === from;
        if (y1 !== y2 || (hops === 1 && !mutual)) {
          const d = Math.hypot(x2 - x1, y2 - y1);
          const [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d];
          return <line key={from} x1={x1 + ux * gap} y1={y1 + uy * gap} x2={x2 - ux * gap} y2={y2 - uy * gap} {...props} markerStart={frame.doubly ? props.markerEnd : undefined} />;
        }
        // Forward links arc above the row and backward links below it.
        const side = x2 > x1 ? -1 : 1;
        const dir = x2 > x1 ? 1 : -1;
        const depth = r + (hops === 1 ? 26 : 92 + (hops - 2) * 18);
        const k = gap * 0.72;
        return <path key={from} d={`M ${x1 + dir * k} ${y1 + side * k} Q ${(x1 + x2) / 2} ${y1 + side * (depth * 1.35)}, ${x2 - dir * k} ${y2 + side * k}`} {...props} />;
      })}
    </>
  );
}

function ListScene({ frame }: { frame: SceneFrameData }) {
  const nodes = frame.nodes || [];
  const slots = frame.slots || nodes.map((_, i): [number, number] => [i, 0]);
  const cols = Math.max(1, ...slots.map(([c]) => c + 1));
  const rows = Math.max(1, frame.rowLabels?.length || 0, ...slots.map(([, r]) => r + 1));
  const padX = frame.rowLabels ? 60 : 0;
  const gap = Math.min(100, (640 - padX) / cols);
  const r = Math.min(26, gap * 0.31);
  const left = (WIDTH - cols * gap + padX) / 2 + gap / 2;
  const rowGap = rows > 1 ? 94 : 0;
  const top = rows > 1 ? 36 : 130;
  const at = (i: number): [number, number] => [left + slots[i][0] * gap, top + slots[i][1] * rowGap];
  const longest = nodes.reduce((a, b) => (b.length > a.length ? b : a), '');
  const size = fit(longest, r * 2 - 4, 18);
  return (
    <Svg height={rows > 1 ? top + (rows - 1) * rowGap + 74 : 272} width={cols * gap + padX + 40} label={frame.commentary}>
      {nodes.length === 0 && !frame.rowLabels && <Text x={340} y={130} size={16}>empty list</Text>}
      {frame.rowLabels?.map((label, row) => <Text key={label} x={left - gap / 2 - 12} y={top + row * rowGap} size={13} anchor="end" fill={SCENE_THEME.pointer}>{label}</Text>)}
      <ListLinks frame={frame} at={at} r={r} />
      {nodes.map((node, i) => {
        const [x, y] = at(i);
        const tone = toneOf(frame, i);
        const theme = SCENE_THEME[tone];
        return (
          <g key={i} opacity={tone === 'dim' ? 0.45 : 1}>
            <circle cx={x} cy={y} r={r} fill={theme.fill} stroke={theme.stroke} strokeWidth={tone === 'active' ? 2.5 : 1.5} data-active={tone === 'active' || undefined} className={smooth} />
            <Text x={x} y={y} size={size} fill={theme.text} bold>{node}</Text>
          </g>
        );
      })}
      <Pointers pointers={frame.pointers} xOf={(i) => at(i)[0]} y={(i) => at(i)[1] + r + 4} />
    </Svg>
  );
}

function circleLayout(count: number): [number, number][] {
  if (count === 1) return [[0.5, 0.5]];
  return Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + (i / count) * Math.PI * 2;
    return [0.5 + Math.cos(angle) * 0.3, 0.5 + Math.sin(angle) * 0.5];
  });
}

function GraphBody({ frame }: { frame: SceneFrameData }) {
  const markers = useMarkers();
  const nodes = frame.nodes || [];
  const edges = frame.edges || [];
  const points = (frame.layout || circleLayout(nodes.length)).map(([x, y]): [number, number] => [50 + x * 580, 26 + y * 268]);
  let closest = 80;
  points.forEach((a, i) => points.slice(i + 1).forEach((b) => { closest = Math.min(closest, Math.hypot(a[0] - b[0], a[1] - b[1])); }));
  const r = Math.max(9, Math.min(22, closest * 0.4));
  const size = Math.min(15, r * 0.95);
  const half = nodes.map((n) => Math.max(r, (n.length * size * 0.62) / 2 + 6));
  /** Distance from a node's centre to its border along (ux, uy). */
  const border = (i: number, ux: number, uy: number) => Math.min(half[i] / Math.max(Math.abs(ux), 1e-6), r / Math.max(Math.abs(uy), 1e-6), Math.max(half[i], r));
  return (
    <>
      {edges.map(([a, b], i) => {
        const active = Boolean(frame.activeEdges?.includes(i));
        const stroke = active ? SCENE_THEME.active.stroke : SCENE_THEME.link;
        const marker = frame.directed ? (active ? markers.active : markers.link) : undefined;
        const [ax, ay] = points[a];
        const [bx, by] = points[b];
        if (a === b) return <circle key={i} cx={ax + half[a]} cy={ay - r} r={r * 0.7} fill="none" stroke={stroke} strokeWidth={active ? 3 : 1.5} />;
        const d = Math.hypot(bx - ax, by - ay) || 1;
        const [ux, uy] = [(bx - ax) / d, (by - ay) / d];
        const mutual = frame.directed && edges.some(([x, y]) => x === b && y === a);
        const [ox, oy] = mutual ? [-uy * 6, ux * 6] : [0, 0];
        const s = border(a, ux, uy) + 1;
        const e = border(b, ux, uy) + (frame.directed ? 3 : 1);
        const [x1, y1, x2, y2] = [ax + ux * s + ox, ay + uy * s + oy, bx - ux * e + ox, by - uy * e + oy];
        const label = frame.edgeLabels?.[i];
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={active ? 3 : 1.5} markerEnd={marker} opacity={active ? 1 : 0.75} />
            {label !== undefined && (
              <>
                <rect x={x1 + (x2 - x1) * 0.4 - 10} y={y1 + (y2 - y1) * 0.4 - 9} width={20} height={18} rx={4} fill={SCENE_THEME.background} />
                <Text x={x1 + (x2 - x1) * 0.4} y={y1 + (y2 - y1) * 0.4} size={13} fill={active ? SCENE_THEME.pointer : SCENE_THEME.default.text} bold>{label}</Text>
              </>
            )}
          </g>
        );
      })}
      {nodes.map((node, i) => {
        const [x, y] = points[i];
        const tone = toneOf(frame, i);
        const theme = SCENE_THEME[tone];
        return (
          <g key={i} opacity={tone === 'dim' ? 0.5 : 1}>
            <rect x={x - half[i]} y={y - r} width={half[i] * 2} height={r * 2} rx={r} fill={theme.fill} stroke={theme.stroke} strokeWidth={tone === 'active' ? 2.5 : 1.5} data-active={tone === 'active' || undefined} className={smooth} />
            <Text x={x} y={y} size={size} fill={theme.text} bold>{node}</Text>
          </g>
        );
      })}
    </>
  );
}

function GraphScene({ frame }: { frame: SceneFrameData }) {
  // Trees with a fixed layout grow step by step, so they keep the full width; a ring of nodes does not.
  const ring = frame.layout ? WIDTH : 440;
  return (
    <Svg height={320} width={ring} label={frame.commentary}>
      {frame.nodes?.length ? <GraphBody frame={frame} /> : <Text x={340} y={160} size={16}>empty</Text>}
    </Svg>
  );
}

function BitsScene({ frame }: { frame: SceneFrameData }) {
  const rows = frame.bitRows || [];
  const count = rows[0]?.bits.length || 0;
  const step = Math.min(44, 540 / Math.max(count, 1));
  const box = step - (step > 30 ? 6 : 2);
  const labelWidth = 110;
  const left = labelWidth + (WIDTH - labelWidth - 14 - step * count) / 2;
  const rowGap = box + 16;
  return (
    <Svg height={Math.max(150, 34 + rows.length * rowGap)} width={2 * Math.max(WIDTH / 2 - left + labelWidth, left + step * count - WIDTH / 2) + 12} label={frame.commentary}>
      {Array.from({ length: count }, (_, i) => {
        const bit = count - 1 - i;
        return count <= 16 || bit % 4 === 0 || bit === count - 1 ? <Text key={i} x={left + i * step + step / 2} y={12} size={11}>{bit}</Text> : null;
      })}
      {rows.map((row, r) => (
        <g key={r}>
          <Text x={left - 10} y={28 + r * rowGap + box / 2} size={13} anchor="end" fill={SCENE_THEME.pointer}>{row.label}</Text>
          {[...row.bits].map((bit, i) => (
            <Box key={i} x={left + i * step + (step - box) / 2} y={28 + r * rowGap} w={box} h={box} tone={frame.active?.includes(i) ? 'active' : bit === '1' ? 'done' : 'default'} text={bit} size={Math.min(20, box * 0.62)} />
          ))}
        </g>
      ))}
    </Svg>
  );
}

function IntervalScene({ frame }: { frame: SceneFrameData }) {
  const items = frame.intervals || [];
  const min = Math.min(...items.map((i) => i.start));
  const max = Math.max(...items.map((i) => i.end));
  const spread = Math.max(max - min, 1);
  const xOf = (v: number) => 50 + ((v - min) / spread) * 580;
  const rowGap = Math.min(40, 250 / Math.max(items.length, 1));
  const axis = 14 + items.length * rowGap;
  const every = Math.max(1, Math.ceil(spread / 20));
  const ticks = items.length ? Array.from({ length: Math.floor(spread / every) + 1 }, (_, i) => min + i * every) : [];
  return (
    <Svg height={Math.max(160, axis + 34)} label={frame.commentary}>
      {items.length === 0 && <Text x={340} y={80} size={16}>empty</Text>}
      {ticks.map((v) => (
        <g key={v}>
          <line x1={xOf(v)} x2={xOf(v)} y1={6} y2={axis} stroke={SCENE_THEME.default.stroke} strokeWidth={1} opacity={0.35} />
          <Text x={xOf(v)} y={axis + 14} size={12}>{v}</Text>
        </g>
      ))}
      {items.length > 0 && <line x1={40} x2={640} y1={axis} y2={axis} stroke={SCENE_THEME.default.stroke} strokeWidth={2} />}
      {items.map((item, i) => {
        const tone = toneOf(frame, i);
        const theme = SCENE_THEME[tone];
        const h = Math.min(26, rowGap - 6);
        const y = 8 + i * rowGap;
        const width = Math.max(xOf(item.end) - xOf(item.start), 6);
        const text = `[${item.start}, ${item.end}]`;
        const size = Math.min(13, h * 0.6);
        const inside = width > text.length * size * 0.62 + 8;
        const right = xOf(item.start) + width + 6 + text.length * size * 0.62 < WIDTH;
        return (
          <g key={i} opacity={tone === 'dim' ? 0.45 : 1}>
            <rect x={xOf(item.start)} y={y} width={width} height={h} rx={5} fill={theme.fill} stroke={theme.stroke} strokeWidth={tone === 'active' ? 2.5 : 1.5} data-active={tone === 'active' || undefined} className={smooth} />
            <Text x={inside ? xOf(item.start) + width / 2 : right ? xOf(item.start) + width + 6 : xOf(item.start) - 6} y={y + h / 2} size={size} anchor={inside ? 'middle' : right ? 'start' : 'end'} fill={theme.text} bold>{text}</Text>
          </g>
        );
      })}
    </Svg>
  );
}

function AuxRows({ rows }: { rows: AuxRow[] }) {
  return (
    <dl className="w-full shrink-0 space-y-1.5 px-1 font-mono text-xs">
      {rows.map((row) => (
        <div key={row.label} className="flex items-start gap-2">
          <dt className="shrink-0 pt-1 text-slate-400">{row.label}</dt>
          <dd className="flex min-w-0 flex-wrap gap-1">
            {row.items.length === 0 && <span className="pt-1 text-slate-500">empty</span>}
            {row.items.map((item, i) => (
              <span key={i} className={`max-w-full break-all rounded border px-1.5 py-0.5 font-semibold ${row.active?.includes(i) ? 'border-amber-400 bg-amber-700 text-amber-50' : 'border-zinc-700 bg-zinc-900 text-slate-100'}`}>{item}</span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const scenes: Record<LessonFrame['visualType'], React.FC<{ frame: SceneFrameData }>> = {
  array: ArrayScene,
  matrix: MatrixScene,
  stack: StackScene,
  nodes: ListScene,
  graph: GraphScene,
  bars: BarsScene,
  bits: BitsScene,
  intervals: IntervalScene,
};

export function VisualizerScene({ frame }: { frame: SceneFrameData }) {
  const Scene = scenes[frame.visualType];
  const viewport = React.useRef<HTMLDivElement>(null);

  // On a phone a wide drawing scrolls sideways: keep what the step is about in view.
  React.useEffect(() => {
    const box = viewport.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const edges = [...box.querySelectorAll('[data-active]')].map((el) => el.getBoundingClientRect());
    const offset = box.scrollLeft - box.getBoundingClientRect().left;
    const centre = edges.length
      ? (Math.min(...edges.map((e) => e.left)) + Math.max(...edges.map((e) => e.right))) / 2 + offset
      : box.scrollWidth / 2;
    box.scrollLeft = centre - box.clientWidth / 2;
  }, [frame]);

  return (
    <div className="flex h-full w-full flex-col gap-2 rounded-lg p-2" style={{ background: SCENE_THEME.background }}>
      <div ref={viewport} className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden"><Scene frame={frame} /></div>
      {frame.aux && frame.aux.length > 0 && <AuxRows rows={frame.aux} />}
    </div>
  );
}
