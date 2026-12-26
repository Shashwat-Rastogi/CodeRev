import { aux, DIRS, grid, lesson, plural, range, show } from '../trace';
import type { Cell } from '../types';

const floodFill = lesson({
  slug: 'flood-fill',
  focus: 'Repaint the start pixel, then every same-coloured pixel you can reach from it',
  code: ['old = image[sr][sc]; if old == color: return image', 'image[sr][sc] = color; queue = [(sr, sc)]', 'while queue:', '  cell = queue.popleft()', '  for each neighbour whose colour is old:', '    repaint it; queue.append(it)', 'return image'],
  time: 'O(m · n)', space: 'O(m · n)',
  sample: { image: [[1, 1, 1, 0], [1, 1, 0, 1], [1, 0, 1, 1]], sr: 1, sc: 1, color: 2 },
  inputText: 'image = [[1,1,1,0], [1,1,0,1], [1,0,1,1]], start = (1, 1), color = 2',
  outputText: (r: number[][]) => show(r),
  trace(t, { image, sr, sc, color }): number[][] {
    const cols = image[0].length;
    const old = image[sr][sc];
    const queue: [number, number][] = [];
    const painted: number[] = [];
    const id = (r: number, c: number) => r * cols + c;
    const view = (active: number[]) => grid(image, { active, done: painted.filter((i) => !active.includes(i)), aux: [aux('queue', queue.map(([r, c]) => `(${r}, ${c})`))] });
    t.step(1, `old colour ${old}`, `The start pixel (${sr}, ${sc}) has colour ${old}. ${old === color ? 'It already has the new colour, so nothing changes.' : `Repaint its whole region with ${color}.`}`, view([id(sr, sc)]), { old, new: color });
    if (old === color) return image;
    image[sr][sc] = color;
    queue.push([sr, sc]);
    painted.push(id(sr, sc));
    t.step(2, 'paint the start', `Repaint (${sr}, ${sc}) and put it in the queue. Repainting first means it can never be added twice.`, view([id(sr, sc)]), { old, new: color, painted: 1 });
    while (queue.length) {
      const [r, c] = queue.shift()!;
      const added: string[] = [];
      for (const [dr, dc] of DIRS) {
        const [nr, nc] = [r + dr, c + dc];
        if (image[nr]?.[nc] !== old) continue;
        image[nr][nc] = color;
        queue.push([nr, nc]);
        painted.push(id(nr, nc));
        added.push(`(${nr}, ${nc})`);
      }
      t.step(added.length ? 6 : 4, `visit (${r}, ${c})`, added.length ? `Neighbours of (${r}, ${c}) with colour ${old}: ${added.join(' and ')}. Repaint and queue ${added.length === 1 ? 'it' : 'them'}.` : `(${r}, ${c}) has no neighbour left with colour ${old}.`, view([id(r, c)]), { cell: `(${r}, ${c})`, painted: painted.length, queue: queue.length });
    }
    t.step(7, `${painted.length} repainted`, `The queue is empty, so the whole region is repainted. Pixels that only touch it diagonally keep their colour.`, view([]), { painted: painted.length });
    return image;
  },
});

const islands = lesson({
  slug: 'number-of-islands',
  focus: 'Each time the scan meets unvisited land it has found a new island; sink all of it at once',
  code: ['count = 0', 'for each cell:', '  if cell is unvisited land:', '    count += 1; flood(cell)', 'flood(cell): mark it visited, then flood its land neighbours', 'return count'],
  time: 'O(m · n)', space: 'O(m · n)',
  sample: ['11000', '11000', '00100', '00011'],
  inputText: 'grid = ["11000", "11000", "00100", "00011"]',
  outputText: (r: number) => plural(r, 'island'),
  trace(t, input): number {
    const land = input.map((r) => [...r].map((x) => x === '1'));
    const cols = land[0].length;
    const mark: number[][] = land.map((r) => r.map(() => 0));
    let count = 0;
    const view = (active: number[]) => {
      const cells = land.map((r, i) => r.map((x, j): Cell => (!x ? '~' : mark[i][j] ? `#${mark[i][j]}` : 1)));
      const flat = land.flatMap((r, i) => r.map((_, j) => ({ i: i * cols + j, land: land[i][j], seen: mark[i][j] > 0 })));
      return grid(cells, { active, done: flat.filter((x) => x.seen && !active.includes(x.i)).map((x) => x.i), dim: flat.filter((x) => !x.land).map((x) => x.i) });
    };
    t.step(1, 'count = 0', '1 is unvisited land and ~ is water. Scan the grid row by row.', view([]), { count });
    const flood = (r: number, c: number, first: boolean) => {
      mark[r][c] = count;
      const near = DIRS.map(([dr, dc]) => [r + dr, c + dc]).filter(([a, b]) => land[a]?.[b] && !mark[a][b]);
      if (first) t.step(4, `island ${count}`, `(${r}, ${c}) is land that has not been visited, so it belongs to a new island. count = ${count}. Mark it #${count} and flood outward.`, view([r * cols + c]), { cell: `(${r}, ${c})`, count });
      else t.step(5, `mark (${r}, ${c})`, `(${r}, ${c}) touches island ${count}, so mark it #${count}. ${near.length ? `Unvisited land next to it: ${near.map(([a, b]) => `(${a}, ${b})`).join(', ')}.` : 'No unvisited land is next to it.'}`, view([r * cols + c]), { cell: `(${r}, ${c})`, count });
      for (const [dr, dc] of DIRS) if (land[r + dr]?.[c + dc] && !mark[r + dr][c + dc]) flood(r + dr, c + dc, false);
    };
    for (let r = 0; r < land.length; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (land[r][c] && !mark[r][c]) {
          count += 1;
          flood(r, c, true);
        }
      }
    }
    t.step(6, `count = ${count}`, `Every cell was scanned: ${plural(count, 'island')}. Land that only touches diagonally counts as separate.`, view([]), { count });
    return count;
  },
});

const surrounded = lesson({
  slug: 'surrounded-regions',
  focus: 'Work backwards: an O is safe only if it connects to an O on the border',
  code: ['for each O on the border: flood(it)', 'flood(cell): mark it safe (S), then flood its O neighbours', 'for each cell:', '  O becomes X (it is surrounded)', '  S becomes O (it was safe)', 'return board'],
  time: 'O(m · n)', space: 'O(m · n)',
  sample: ['XXXXX', 'XOOXX', 'XXOXO', 'XOXXO'],
  inputText: 'board = ["XXXXX", "XOOXX", "XXOXO", "XOXXO"]',
  outputText: (r: string[]) => show(r),
  trace(t, input): string[] {
    const board = input.map((r) => [...r]);
    const rows = board.length;
    const cols = board[0].length;
    const where = (x: string) => board.flatMap((r, i) => r.flatMap((v, j) => (v === x ? [i * cols + j] : [])));
    const view = (active: number[]) => grid(board, { active, done: where('S').filter((i) => !active.includes(i)), dim: where('X').filter((i) => !active.includes(i)) });
    t.step(1, 'check the border', 'An O is captured only if X surrounds its whole region. A region touching the border can never be surrounded.', view([]), { safe: 0 });
    const flood = (r: number, c: number, border: boolean) => {
      if (board[r]?.[c] !== 'O') return;
      board[r][c] = 'S';
      t.step(border ? 1 : 2, `(${r}, ${c}) is safe`, border ? `(${r}, ${c}) is an O on the border, so it is safe. Mark it S.` : `(${r}, ${c}) connects to a safe cell, so it is safe too.`, view([r * cols + c]), { cell: `(${r}, ${c})`, safe: where('S').length });
      for (const [dr, dc] of DIRS) flood(r + dr, c + dc, false);
    };
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) flood(r, c, true);
    const captured = where('O');
    for (const i of captured) board[Math.floor(i / cols)][i % cols] = 'X';
    t.step(4, `capture ${captured.length}`, captured.length ? `The O cells still unmarked have no way to the border. Turn ${captured.length === 1 ? 'it' : `all ${captured.length}`} into X.` : 'Every O was marked safe, so nothing is captured.', view(captured), { captured: captured.length, safe: where('S').length });
    const safe = where('S');
    for (const i of safe) board[Math.floor(i / cols)][i % cols] = 'O';
    t.step(5, 'restore safe cells', `Turn the ${plural(safe.length, 'S mark')} back into O.`, view(safe), { captured: captured.length, safe: safe.length });
    t.step(6, 'done', `${plural(captured.length, 'cell')} captured, and ${safe.length} kept because of the border.`, view([]), { captured: captured.length });
    return board.map((r) => r.join(''));
  },
});

const matrix01 = lesson({
  slug: '01-matrix',
  focus: 'Start BFS from every zero at once: the first wave to reach a cell gives its distance',
  code: ['dist = 0 for every zero cell; queue = all zero cells', 'while queue:', '  cell = queue.popleft()', '  for each neighbour without a distance:', '    dist[neighbour] = dist[cell] + 1; queue.append(neighbour)', 'return dist'],
  time: 'O(m · n)', space: 'O(m · n)',
  sample: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 1]],
  inputText: 'mat = [[0,0,0,1], [0,1,1,1], [1,1,1,1]]',
  outputText: (r: number[][]) => show(r),
  trace(t, mat): number[][] {
    const cols = mat[0].length;
    const dist: (number | null)[][] = mat.map((r) => r.map((x) => (x === 0 ? 0 : null)));
    const queue: [number, number][] = mat.flatMap((r, i) => r.flatMap((x, j): [number, number][] => (x === 0 ? [[i, j]] : [])));
    const id = ([r, c]: [number, number]) => r * cols + c;
    const known = () => dist.flatMap((r, i) => r.flatMap((x, j) => (x === null ? [] : [i * cols + j])));
    const view = (active: number[]) => grid(dist.map((r) => r.map((x): Cell => x ?? '?')), { active, done: known().filter((i) => !active.includes(i)), aux: [aux('queue', queue.map(([r, c]) => `(${r}, ${c})`))] });
    t.step(1, 'queue every zero', `All ${plural(queue.length, 'zero cell')} start with distance 0. ? marks a cell with no distance yet.`, view(queue.map(id)), { queue: queue.length });
    while (queue.length) {
      const [r, c] = queue.shift()!;
      const added: [number, number][] = [];
      for (const [dr, dc] of DIRS) {
        const [nr, nc] = [r + dr, c + dc];
        if (dist[nr]?.[nc] !== null) continue;
        dist[nr][nc] = dist[r][c]! + 1;
        queue.push([nr, nc]);
        added.push([nr, nc]);
      }
      t.step(added.length ? 5 : 3, `from (${r}, ${c})`, added.length ? `(${r}, ${c}) is at distance ${dist[r][c]}, so ${added.map(([a, b]) => `(${a}, ${b})`).join(' and ')} get${added.length === 1 ? 's' : ''} ${dist[r][c]! + 1}.` : `Every neighbour of (${r}, ${c}) already has a distance that is at least as good.`, view([id([r, c]), ...added.map(id)]), { cell: `(${r}, ${c})`, distance: dist[r][c]!, queue: queue.length });
    }
    t.step(6, 'all filled', 'The queue is empty. Every cell shows its distance to the nearest zero.', view([]), { cells: mat.length * cols });
    return dist as number[][];
  },
});

const rotateImage = lesson({
  slug: 'rotate-image',
  focus: 'A quarter turn clockwise is a flip across the diagonal followed by a left-right flip',
  code: ['for r in range(n):', '  for c in range(r + 1, n):', '    swap(matrix[r][c], matrix[c][r])', 'for each row:', '  reverse(row)', 'return matrix'],
  time: 'O(n²)', space: 'O(1)',
  sample: [[1, 2, 3], [4, 5, 6], [7, 8, 9]],
  inputText: 'matrix = [[1,2,3], [4,5,6], [7,8,9]]',
  outputText: (r: number[][]) => show(r),
  trace(t, m): number[][] {
    const n = m.length;
    const diagonal = range(0, n).map((i) => i * n + i);
    t.step(1, 'original', 'First flip the matrix across the main diagonal, which is highlighted.', grid(m, { done: diagonal }), { n });
    for (let r = 0; r < n; r += 1) {
      for (let c = r + 1; c < n; c += 1) {
        [m[r][c], m[c][r]] = [m[c][r], m[r][c]];
        t.step(3, `swap (${r}, ${c})`, `Swap (${r}, ${c}) with its mirror (${c}, ${r}): ${m[c][r]} and ${m[r][c]} trade places.`, grid(m, { active: [r * n + c, c * n + r], done: diagonal }), { r, c });
      }
    }
    for (let r = 0; r < n; r += 1) {
      const before = show(m[r]);
      m[r].reverse();
      t.step(5, `reverse row ${r}`, `Row ${r} goes from ${before} to ${show(m[r])}.`, grid(m, { active: range(r * n, r * n + n), done: range(0, r * n) }), { row: r });
    }
    t.step(6, 'rotated', 'The matrix is rotated 90° clockwise: the old left column is now the top row, read from bottom to top.', grid(m, { done: range(0, n * n) }), { n });
    return m;
  },
});

const setZeroes = lesson({
  slug: 'set-matrix-zeroes',
  focus: 'Use the first row and first column as notes about which columns and rows must become zero',
  code: ['rowZero, colZero = does the first row / first column contain a 0?', 'for each inner cell that is 0:', '  matrix[r][0] = 0; matrix[0][c] = 0', 'for each inner cell: if matrix[r][0] == 0 or matrix[0][c] == 0: set it to 0', 'if rowZero: clear the first row; if colZero: clear the first column', 'return matrix'],
  time: 'O(m · n)', space: 'O(1)',
  sample: [[3, 1, 2, 0], [3, 4, 5, 2], [1, 3, 0, 5]],
  inputText: 'matrix = [[3,1,2,0], [3,4,5,2], [1,3,0,5]]',
  outputText: (r: number[][]) => show(r),
  trace(t, m): number[][] {
    const rows = m.length;
    const cols = m[0].length;
    const id = (r: number, c: number) => r * cols + c;
    const firstRow = range(0, cols);
    const firstCol = range(0, rows).map((r) => id(r, 0));
    const header = [...new Set([...firstRow, ...firstCol])];
    const rowZero = m[0].includes(0);
    const colZero = m.some((r) => r[0] === 0);
    const yes = (x: boolean) => (x ? 'yes' : 'no');
    t.step(1, 'check the headers', `The first row and column are about to hold notes, so remember them first. First row has a zero: ${yes(rowZero)}. First column has a zero: ${yes(colZero)}.`, grid(m, { active: header }), { rowZero, colZero });
    for (let r = 1; r < rows; r += 1) {
      for (let c = 1; c < cols; c += 1) {
        if (m[r][c] !== 0) continue;
        m[r][0] = 0;
        m[0][c] = 0;
        t.step(3, `zero at (${r}, ${c})`, `(${r}, ${c}) is 0. Note it by setting (${r}, 0) and (0, ${c}) to 0.`, grid(m, { active: [id(r, c), id(r, 0), id(0, c)], done: header.filter((i) => i !== id(r, 0) && i !== id(0, c)) }), { r, c });
      }
    }
    for (let r = 1; r < rows; r += 1) {
      const hit = range(1, cols).filter((c) => m[r][0] === 0 || m[0][c] === 0);
      const why = m[r][0] === 0 ? `Row ${r} is marked at (${r}, 0), so clear the whole row.` : hit.length ? `Row ${r} is not marked, but column${hit.length === 1 ? '' : 's'} ${hit.join(', ')} ${hit.length === 1 ? 'is' : 'are'}. Clear ${hit.length === 1 ? 'that cell' : 'those cells'}.` : `Neither row ${r} nor any of its columns is marked, so it stays.`;
      for (const c of hit) m[r][c] = 0;
      t.step(4, `row ${r}`, why, grid(m, { active: hit.map((c) => id(r, c)), done: header }), { row: r, cleared: hit.length });
    }
    if (rowZero) m[0].fill(0);
    if (colZero) for (const row of m) row[0] = 0;
    t.step(5, 'finish the headers', rowZero || colZero ? `${rowZero ? 'The first row had a zero, so clear it.' : ''}${rowZero && colZero ? ' ' : ''}${colZero ? 'The first column had a zero, so clear it.' : ''}` : 'Neither the first row nor the first column had a zero of its own, so leave them as they are.', grid(m, { active: [...new Set([...(rowZero ? firstRow : []), ...(colZero ? firstCol : [])])] }), { rowZero, colZero });
    t.step(6, 'done', 'Every row and column that held a zero is now all zeros.', grid(m, { done: m.flatMap((r, i) => r.flatMap((x, j) => (x === 0 ? [id(i, j)] : []))) }), { zeros: m.flat().filter((x) => x === 0).length });
    return m;
  },
});

const spiral = lesson({
  slug: 'spiral-matrix',
  focus: 'Walk one side of the unread rectangle, then pull that side in',
  code: ['top = 0; bottom = m - 1; left = 0; right = n - 1', 'while top <= bottom and left <= right:', '  read the top row left to right; top += 1', '  read the right column downward; right -= 1', '  if top <= bottom: read the bottom row right to left; bottom -= 1', '  if left <= right: read the left column upward; left += 1', 'return order'],
  time: 'O(m · n)', space: 'O(1) besides the output',
  sample: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]],
  inputText: 'matrix = [[1,2,3,4], [5,6,7,8], [9,10,11,12], [13,14,15,16]]',
  outputText: (r: number[]) => show(r),
  trace(t, m): number[] {
    const cols = m[0].length;
    let [top, bottom, left, right] = [0, m.length - 1, 0, cols - 1];
    const order: number[] = [];
    const read: number[] = [];
    const walk = (line: number, name: string, cells: [number, number][], move: () => void) => {
      const ids = cells.map(([r, c]) => r * cols + c);
      if (!cells.length) return;
      order.push(...cells.map(([r, c]) => m[r][c]));
      move();
      t.step(line, name, `Read the ${name}: ${cells.map(([r, c]) => m[r][c]).join(', ')}. ${top > bottom || left > right ? 'Nothing is left unread.' : `Unread: rows ${top} to ${bottom}, columns ${left} to ${right}.`}`, grid(m, { active: ids, done: read, aux: [aux('order', order, range(order.length - cells.length, order.length))] }), { top, bottom, left, right });
      read.push(...ids);
    };
    t.step(1, 'four walls', 'top, bottom, left and right enclose the part that has not been read.', grid(m, { aux: [aux('order', [])] }), { top, bottom, left, right });
    while (top <= bottom && left <= right) {
      walk(3, 'top row', range(left, right + 1).map((c) => [top, c]), () => { top += 1; });
      walk(4, 'right column', range(top, bottom + 1).map((r) => [r, right]), () => { right -= 1; });
      if (top <= bottom) walk(5, 'bottom row', range(left, right + 1).reverse().map((c) => [bottom, c]), () => { bottom -= 1; });
      if (left <= right) walk(6, 'left column', range(top, bottom + 1).reverse().map((r) => [r, left]), () => { left += 1; });
    }
    t.step(7, 'all read', `The walls crossed after ${plural(order.length, 'cell')}.`, grid(m, { done: read, aux: [aux('order', order)] }), { cells: order.length });
    return order;
  },
});

export const gridLessons = [floodFill, islands, surrounded, matrix01, rotateImage, setZeroes, spiral];
