export type Point = [number, number];

/**
 * Tidy layout for a rooted tree given each node's children: leaves are spread
 * evenly and every parent is centred over its children. Coordinates are 0..1.
 */
export function treeLayout(children: number[][], root = 0): Point[] {
  const pos: Point[] = children.map(() => [0.5, 0.5]);
  if (children.length === 0) return pos;
  let leaf = 0;
  let depthMax = 0;
  const place = (node: number, depth: number): number => {
    depthMax = Math.max(depthMax, depth);
    const xs = children[node].map((child) => place(child, depth + 1));
    const x = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : leaf++;
    pos[node] = [x, depth];
    return x;
  };
  place(root, 0);
  const width = Math.max(leaf - 1, 1);
  return pos.map(([x, y]) => [leaf === 1 ? 0.5 : x / width, depthMax ? y / depthMax : 0.5]);
}

export interface BinaryTree {
  values: number[];
  left: (number | null)[];
  right: (number | null)[];
  edges: [number, number][];
  layout: Point[];
}

/** Builds a tree from LeetCode's level-order form, where null marks a missing child. */
export function binaryTree(level: (number | null)[]): BinaryTree {
  const tree: BinaryTree = { values: [], left: [], right: [], edges: [], layout: [] };
  if (level.length === 0 || level[0] === null) return tree;
  const heapPos: Point[] = [];
  const add = (value: number, x: number, depth: number) => {
    tree.values.push(value);
    tree.left.push(null);
    tree.right.push(null);
    heapPos.push([x, depth]);
    return tree.values.length - 1;
  };
  const queue = [add(level[0], 0.5, 0)];
  let i = 1;
  while (queue.length && i < level.length) {
    const node = queue.shift()!;
    const [x, depth] = heapPos[node];
    for (const side of ['left', 'right'] as const) {
      const value = level[i];
      i += 1;
      if (value === null || value === undefined) continue;
      const offset = 1 / 2 ** (depth + 2);
      const child = add(value, side === 'left' ? x - offset : x + offset, depth + 1);
      tree[side][node] = child;
      tree.edges.push([node, child]);
      queue.push(child);
    }
  }
  const depthMax = Math.max(...heapPos.map(([, d]) => d));
  tree.layout = heapPos.map(([x, d]) => [x, depthMax ? d / depthMax : 0.5]);
  return tree;
}

/** Column per level, spread vertically: for layered graphs such as BFS levels. */
export function levelLayout(levels: number[]): Point[] {
  const max = Math.max(...levels, 0);
  const seen = new Map<number, number>();
  const size = new Map<number, number>();
  for (const level of levels) size.set(level, (size.get(level) || 0) + 1);
  return levels.map((level) => {
    const index = seen.get(level) || 0;
    seen.set(level, index + 1);
    return [max ? level / max : 0.5, (index + 1) / (size.get(level)! + 1)];
  });
}
