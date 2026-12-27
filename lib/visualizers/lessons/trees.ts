import { binaryTree } from '../layout';
import { aux, graph, lesson, range, show } from '../trace';

type Level = (number | null)[];

const pathSum = lesson({
  slug: 'path-sum',
  focus: 'Subtract each node from the target on the way down; a leaf must finish at exactly zero',
  code: ['dfs(node, remaining):', '  if node is null: return false', '  remaining -= node.value', '  if node is a leaf: return remaining == 0', '  return dfs(left, remaining) or dfs(right, remaining)'],
  time: 'O(n)', space: 'O(height)',
  sample: { root: [5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1] as Level, target: 22 },
  inputText: 'root = [5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1], target = 22',
  outputText: (r: boolean) => String(r),
  trace(t, { root, target }): boolean {
    const tree = binaryTree(root);
    const nodes = tree.values.map(String);
    const path: number[] = [];
    const dead: number[] = [];
    const view = (active: number[]) => graph(nodes, tree.edges, { layout: tree.layout, active, done: path.filter((i) => !active.includes(i)), dim: dead, aux: [aux('path', path.map((i) => tree.values[i]))] });
    if (!nodes.length) {
      t.step(2, 'empty tree', 'There is no root, so there is no path.', graph([], []), { target });
      return false;
    }
    t.step(1, `target ${target}`, `Look for a path from the root to a leaf that adds up to ${target}.`, view([]), { target });
    const dfs = (node: number, before: number): boolean => {
      const remaining = before - tree.values[node];
      path.push(node);
      const children = [tree.left[node], tree.right[node]].filter((x): x is number => x !== null);
      if (!children.length) {
        const ok = remaining === 0;
        t.step(4, ok ? 'leaf at zero' : `leaf leaves ${remaining}`, `Leaf ${tree.values[node]}: ${before} - ${tree.values[node]} = ${remaining}. ${ok ? 'This path adds up exactly.' : 'Not zero, so go back up.'}`, view([node]), { node: tree.values[node], remaining });
        if (!ok) dead.push(path.pop()!);
        return ok;
      }
      t.step(3, `visit ${tree.values[node]}`, `${before} - ${tree.values[node]} = ${remaining} still has to come from below.`, view([node]), { node: tree.values[node], remaining });
      for (const child of children) if (dfs(child, remaining)) return true;
      path.pop();
      dead.push(node);
      t.step(5, `leave ${tree.values[node]}`, `No child of ${tree.values[node]} leads to a matching path.`, view([]), { node: tree.values[node] });
      return false;
    };
    const found = dfs(0, target);
    t.step(5, found ? 'path found' : 'no path', found ? `The highlighted path adds up: ${path.map((i) => tree.values[i]).join(' + ')} = ${target}.` : `No root-to-leaf path adds up to ${target}.`, view(found ? [...path] : []), { target, answer: found });
    return found;
  },
});

const pathSumTwo = lesson({
  slug: 'path-sum-ii',
  focus: 'Carry one shared path: add a node on the way down and remove it on the way back up',
  code: ['dfs(node, remaining, path):', '  path.push(node.value); remaining -= node.value', '  if node is a leaf and remaining == 0: save a copy of path', '  dfs(left); dfs(right)', '  path.pop()', 'return saved paths'],
  time: 'O(n · height)', space: 'O(height)',
  sample: { root: [5, 4, 8, 11, null, 13, 4, 7, 2, null, null, 5, 1] as Level, target: 22 },
  inputText: 'root = [5, 4, 8, 11, null, 13, 4, 7, 2, null, null, 5, 1], target = 22',
  outputText: (r: number[][]) => show(r),
  trace(t, { root, target }): number[][] {
    const tree = binaryTree(root);
    const nodes = tree.values.map(String);
    const path: number[] = [];
    const visited: number[] = [];
    const saved: number[][] = [];
    const view = (active: number[]) => graph(nodes, tree.edges, { layout: tree.layout, active, done: path.filter((i) => !active.includes(i)), dim: visited.filter((i) => !path.includes(i) && !active.includes(i)), aux: [aux('path', path.map((i) => tree.values[i])), aux('saved', saved.map(show))] });
    if (!nodes.length) {
      t.step(6, 'empty tree', 'There is no root, so there are no paths.', graph([], []), { target });
      return saved;
    }
    t.step(1, `target ${target}`, `Find every root-to-leaf path that adds up to ${target}.`, view([]), { target, saved: 0 });
    const dfs = (node: number, before: number) => {
      const value = tree.values[node];
      const remaining = before - value;
      path.push(node);
      visited.push(node);
      const leaf = tree.left[node] === null && tree.right[node] === null;
      if (leaf && remaining === 0) {
        saved.push(path.map((i) => tree.values[i]));
        t.step(3, `save path ${saved.length}`, `Leaf ${value} brings the remaining sum to 0. Save a copy: ${show(saved[saved.length - 1])}.`, view([node]), { node: value, remaining, saved: saved.length });
      } else {
        t.step(2, `push ${value}`, leaf ? `Leaf ${value} leaves ${remaining}, not 0, so this path does not count.` : `Add ${value} to the path. ${remaining} is still needed.`, view([node]), { node: value, remaining, saved: saved.length });
      }
      for (const child of [tree.left[node], tree.right[node]]) if (child !== null) dfs(child, remaining);
      path.pop();
      t.step(5, `pop ${value}`, `${value} is finished. Remove it, so the path is ${show(path.map((i) => tree.values[i]))} again.`, view([]), { node: value, saved: saved.length });
    };
    dfs(0, target);
    t.step(6, `${saved.length} found`, `The whole tree was searched. Paths that add up to ${target}: ${saved.length ? saved.map(show).join(' and ') : 'none'}.`, view([]), { target, saved: saved.length });
    return saved;
  },
});

const sameTree = lesson({
  slug: 'same-tree',
  focus: 'Walk both trees in step: every position must hold equal values, or be missing in both',
  code: ['same(p, q):', '  if p and q are both null: return true', '  if one is null or p.value != q.value: return false', '  return same(p.left, q.left) and same(p.right, q.right)'],
  time: 'O(n)', space: 'O(height)',
  sample: { p: [1, 2, 3, 4, null, null, 5] as Level, q: [1, 2, 3, 4, null, null, 5] as Level },
  inputText: 'p = [1, 2, 3, 4, null, null, 5], q = [1, 2, 3, 4, null, null, 5]',
  outputText: (r: boolean) => String(r),
  trace(t, input): boolean {
    const p = binaryTree(input.p);
    const q = binaryTree(input.q);
    const shift = p.values.length;
    const nodes = [...p.values, ...q.values].map(String);
    const edges = [...p.edges, ...q.edges.map(([a, b]): [number, number] => [a + shift, b + shift])];
    const layout = [...p.layout.map(([x, y]): [number, number] => [x * 0.44, y]), ...q.layout.map(([x, y]): [number, number] => [0.56 + x * 0.44, y])];
    const done: number[] = [];
    const view = (active: number[]) => graph(nodes, edges, { layout, active, done: done.filter((i) => !active.includes(i)) });
    t.step(1, 'compare roots', 'Tree p is on the left and tree q is on the right. Compare them position by position.', view([]), { 'p size': shift, 'q size': q.values.length });
    let compared = 0;
    const same = (a: number | null, b: number | null, where: string): boolean => {
      if (a === null && b === null) {
        if (where === 'root') t.step(2, 'both empty', 'Both trees are empty, so they are the same.', view([]), { compared });
        return true;
      }
      const active = [...(a === null ? [] : [a]), ...(b === null ? [] : [b + shift])];
      if (a === null || b === null) {
        t.step(3, 'shape differs', `At the ${where}, ${a === null ? 'p' : 'q'} has no node but ${a === null ? 'q' : 'p'} has ${a === null ? q.values[b!] : p.values[a]}. The trees differ.`, view(active), { compared });
        return false;
      }
      if (p.values[a] !== q.values[b]) {
        t.step(3, 'value differs', `At the ${where}, p has ${p.values[a]} and q has ${q.values[b]}. The trees differ.`, view(active), { compared });
        return false;
      }
      compared += 1;
      const kids = [p.left[a], q.left[b], p.right[a], q.right[b]];
      const leaf = kids.every((x) => x === null);
      t.step(4, `${p.values[a]} = ${q.values[b]}`, `The ${where} matches: both are ${p.values[a]}. ${leaf ? 'Neither has children, so this branch is equal.' : 'Now compare the left children, then the right.'}`, view(active), { compared });
      done.push(a, b + shift);
      return same(p.left[a], q.left[b], `left child of ${p.values[a]}`) && same(p.right[a], q.right[b], `right child of ${p.values[a]}`);
    };
    const answer = same(p.values.length ? 0 : null, q.values.length ? 0 : null, 'root');
    if (answer && nodes.length) t.step(4, 'same tree', `All ${compared} positions match, in value and in shape.`, view([]), { compared, answer });
    return answer;
  },
});

const univalue = lesson({
  slug: 'longest-univalue-path',
  focus: 'A path can bend at a node, joining the equal-value arms on its left and right',
  code: ['dfs(node):   # returns the longest arm going down', '  left = dfs(node.left); right = dfs(node.right)', '  leftArm = left + 1 if node.left has the same value else 0', '  rightArm = right + 1 if node.right has the same value else 0', '  best = max(best, leftArm + rightArm)', '  return max(leftArm, rightArm)', 'return best'],
  time: 'O(n)', space: 'O(height)',
  sample: [5, 4, 5, 1, 1, 5, 5, null, null, null, null, null, null, null, 5] as Level,
  inputText: 'root = [5, 4, 5, 1, 1, 5, 5, null, null, null, null, null, null, null, 5]',
  outputText: (r: number) => `${r} edges`,
  trace(t, root): number {
    const tree = binaryTree(root);
    const nodes = tree.values.map(String);
    const arms: (number | null)[] = nodes.map(() => null);
    let best = 0;
    let bestPath: number[] = [];
    const down = tree.values.map((): number[] => []);
    const view = (active: number[]) => graph(nodes, tree.edges, { layout: tree.layout, active, done: range(0, nodes.length).filter((i) => arms[i] !== null && !active.includes(i)) });
    if (!nodes.length) {
      t.step(7, 'empty tree', 'There are no nodes, so the longest path is 0.', graph([], []), { best });
      return 0;
    }
    t.step(1, 'go to the bottom', 'A node can only be measured after its children, so start at the leaves. Length is counted in edges.', view([]), { best });
    const dfs = (node: number): number => {
      const l = tree.left[node];
      const r = tree.right[node];
      const left = l === null ? 0 : dfs(l);
      const right = r === null ? 0 : dfs(r);
      const same = (child: number | null) => child !== null && tree.values[child] === tree.values[node];
      const leftArm = same(l) ? left + 1 : 0;
      const rightArm = same(r) ? right + 1 : 0;
      const leftPath = same(l) ? [l!, ...down[l!]] : [];
      const rightPath = same(r) ? [r!, ...down[r!]] : [];
      down[node] = leftArm >= rightArm ? leftPath : rightPath;
      arms[node] = Math.max(leftArm, rightArm);
      const improved = leftArm + rightArm > best;
      if (improved) {
        best = leftArm + rightArm;
        bestPath = [...leftPath, node, ...rightPath];
      }
      const leaf = l === null && r === null;
      t.step(5, leaf ? `leaf ${tree.values[node]}` : `node ${tree.values[node]}: ${leftArm} + ${rightArm}`, leaf ? `${tree.values[node]} is a leaf, so it has no arms.` : `Left arm ${leftArm}, right arm ${rightArm}. Through this node the path has ${leftArm + rightArm} edge${leftArm + rightArm === 1 ? '' : 's'}. ${improved ? 'That is the longest so far.' : `The best stays ${best}.`} It can pass up an arm of ${arms[node]}.`, view([node, ...leftPath, ...rightPath]), { node: tree.values[node], leftArm, rightArm, best });
      return arms[node]!;
    };
    dfs(0);
    t.step(7, `best = ${best}`, best ? `The longest path of equal values has ${best} edge${best === 1 ? '' : 's'}. It is highlighted.` : 'No parent and child share a value.', view(bestPath), { best });
    return best;
  },
});

export const treeLessons = [pathSum, pathSumTwo, sameTree, univalue];
