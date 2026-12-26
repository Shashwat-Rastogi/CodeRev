import { levelLayout } from '../layout';
import { aux, graph, inf, lesson, plural, range, show, type Trace } from '../trace';

type Edge = [number, number];

function kahn(slug: string, focus: string, ordering: boolean) {
  const code = [
    'indegree[course] = number of prerequisites',
    'queue = every course with indegree 0',
    'while queue:',
    `  course = queue.popleft(); ${ordering ? 'order.append(course)' : 'finished += 1'}`,
    '  for each course that needs it: indegree -= 1; if 0: queue.append',
    ordering ? 'return order if it has every course else []' : 'return finished == numCourses',
  ];
  return { slug, focus, code, time: 'O(V + E)', space: 'O(V + E)' };
}

function topological(t: Trace, n: number, prerequisites: Edge[], ordering: boolean) {
  // [a, b] means b must come before a, so the arrow runs b → a.
  const edges = prerequisites.map(([a, b]): Edge => [b, a]);
  const indegree = range(0, n).map((v) => edges.filter(([, to]) => to === v).length);
  const queue = range(0, n).filter((v) => indegree[v] === 0);
  const order: number[] = [];
  const names = range(0, n).map(String);
  const view = (active: number[], activeEdges: number[] = []) => graph(names, edges, { directed: true, active, activeEdges, done: order.filter((v) => !active.includes(v)), aux: [aux('indegree (course: count)', indegree.map((d, v) => `${v}: ${d}`), active), aux('queue', queue), aux(ordering ? 'order' : 'finished', order)] });
  t.step(1, 'count prerequisites', 'An arrow from a to b means a must be taken before b. indegree counts the arrows coming in.', view([]), { courses: n });
  t.step(2, 'start the queue', queue.length ? `${plural(queue.length, 'course')} with no prerequisites can be taken now: ${queue.join(', ')}.` : 'Every course is waiting for another one, so nothing can start.', view([...queue]), { ready: queue.length });
  while (queue.length) {
    const course = queue.shift()!;
    order.push(course);
    const freed: number[] = [];
    const out = range(0, edges.length).filter((i) => edges[i][0] === course);
    for (const i of out) {
      const to = edges[i][1];
      indegree[to] -= 1;
      if (indegree[to] === 0) {
        queue.push(to);
        freed.push(to);
      }
    }
    t.step(out.length ? 5 : 4, `take ${course}`, `Take course ${course}. ${out.length ? `Lower the count of ${[...new Set(out.map((i) => edges[i][1]))].join(', ')}. ${freed.length ? `${freed.join(', ')} ${freed.length === 1 ? 'reaches' : 'reach'} 0 and join${freed.length === 1 ? 's' : ''} the queue.` : 'None reaches 0 yet.'}` : 'No course depends on it.'}`, view([course], out), { course, finished: order.length, courses: n });
  }
  const ok = order.length === n;
  const stuck = range(0, n).filter((v) => !order.includes(v));
  t.step(6, ok ? 'all taken' : 'cycle found', ok ? `All ${plural(n, 'course')} were taken${ordering ? `, in the order ${order.join(', ')}` : ''}.` : `The queue is empty but ${stuck.join(', ')} never became ready. They wait for each other in a cycle.`, view(stuck), { finished: order.length, courses: n });
  return order;
}

const courseSchedule = lesson({
  ...kahn('course-schedule', 'Keep taking courses that have no unmet prerequisites; anything left over is stuck in a cycle', false),
  sample: { n: 5, prerequisites: [[1, 0], [2, 1], [3, 2], [1, 3], [4, 0]] as Edge[] },
  inputText: 'numCourses = 5, prerequisites = [[1, 0], [2, 1], [3, 2], [1, 3], [4, 0]]',
  outputText: (r: boolean) => (r ? 'true (every course can be finished)' : 'false (there is a cycle)'),
  trace: (t, { n, prerequisites }): boolean => topological(t, n, prerequisites, false).length === n,
});

const courseScheduleTwo = lesson({
  ...kahn('course-schedule-ii', 'A course joins the order as soon as its last prerequisite has been taken', true),
  sample: { n: 6, prerequisites: [[1, 0], [2, 0], [3, 1], [3, 2], [4, 3], [5, 2]] as Edge[] },
  inputText: 'numCourses = 6, prerequisites = [[1, 0], [2, 0], [3, 1], [3, 2], [4, 3], [5, 2]]',
  outputText: (r: number[]) => `order ${show(r)}`,
  trace(t, { n, prerequisites }): number[] {
    const order = topological(t, n, prerequisites, true);
    return order.length === n ? order : [];
  },
});

const wordLadder = lesson({
  slug: 'word-ladder',
  focus: 'Words are nodes and one-letter changes are edges, so the shortest ladder is a BFS distance',
  code: ['queue = [(begin, 1)]; seen = {begin}', 'while queue:', '  word, length = queue.popleft()', '  if word == end: return length', '  for each unseen word one letter away:', '    seen.add(it); queue.append((it, length + 1))', 'return 0'],
  time: 'O(words² · length)', space: 'O(words)',
  sample: { begin: 'hit', end: 'cog', words: ['hot', 'dot', 'dog', 'lot', 'log', 'cog'] },
  inputText: 'begin = "hit", end = "cog", words = ["hot", "dot", "dog", "lot", "log", "cog"]',
  outputText: (r: number) => (r ? `shortest length = ${r}` : '0 (no ladder)'),
  trace(t, { begin, end, words }): number {
    const nodes = [begin, ...words.filter((w) => w !== begin)];
    const near = (a: string, b: string) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;
    const edges = range(0, nodes.length).flatMap((a) => range(a + 1, nodes.length).filter((b) => near(nodes[a], nodes[b])).map((b): Edge => [a, b]));
    // Distances only place the nodes in columns; the search below does not use them.
    const level = nodes.map(() => -1);
    level[0] = 0;
    for (const queue = [0]; queue.length;) {
      const a = queue.shift()!;
      nodes.forEach((w, b) => { if (level[b] < 0 && near(nodes[a], w)) { level[b] = level[a] + 1; queue.push(b); } });
    }
    const far = Math.max(...level) + 1;
    const layout = levelLayout(level.map((l) => (l < 0 ? far : l)));
    const seen = [0];
    const queue: [number, number][] = [[0, 1]];
    const finished: number[] = [];
    const parent = new Map<number, number>();
    const view = (active: number[], activeEdges: number[] = []) => graph(nodes, edges, { layout, active, activeEdges, done: finished.filter((i) => !active.includes(i)), aux: [aux('queue (word: length)', queue.map(([i, d]) => `${nodes[i]}: ${d}`)), aux('seen', seen.map((i) => nodes[i]))] });
    const edgeAt = (a: number, b: number) => edges.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
    t.step(1, `start at ${begin}`, `Lines join words that differ by one letter. "${begin}" counts as length 1.`, view([0]), { begin, end });
    while (queue.length) {
      const [node, length] = queue.shift()!;
      if (nodes[node] === end) {
        const path = [node];
        while (parent.has(path[0])) path.unshift(parent.get(path[0])!);
        t.step(4, `reached ${end}`, `"${end}" comes off the queue with length ${length}: ${path.map((i) => nodes[i]).join(' → ')}. BFS reaches it by a shortest route first.`, view(path, path.slice(1).map((b, i) => edgeAt(path[i], b))), { word: end, length });
        return length;
      }
      const added = range(0, nodes.length).filter((b) => !seen.includes(b) && near(nodes[node], nodes[b]));
      for (const b of added) {
        seen.push(b);
        parent.set(b, node);
        queue.push([b, length + 1]);
      }
      finished.push(node);
      t.step(added.length ? 6 : 5, `expand ${nodes[node]}`, `"${nodes[node]}" has length ${length}. ${added.length ? `New words one letter away: ${added.map((b) => nodes[b]).join(', ')}, with length ${length + 1}.` : 'Every word one letter away has been seen already.'}`, view([node, ...added], added.map((b) => edgeAt(node, b))), { word: nodes[node], length, queue: queue.length });
    }
    t.step(7, 'no ladder', `The queue is empty and "${end}" was never reached.`, view([]), { answer: 0 });
    return 0;
  },
});

const networkDelay = lesson({
  slug: 'network-delay-time',
  focus: 'Always settle the closest unsettled node: no later route can make it any shorter',
  code: ['dist[k] = 0; every other dist = infinity', 'heap = [(0, k)]', 'while heap:', '  d, node = heap.pop(); skip if node is settled', '  for each edge node → v with weight w:', '    if d + w < dist[v]: dist[v] = d + w; heap.push((dist[v], v))', 'return max(dist), or -1 if any is infinity'],
  time: 'O(E log V)', space: 'O(V + E)',
  sample: { times: [[1, 2, 4], [1, 3, 1], [3, 2, 2], [2, 4, 1], [3, 4, 5], [4, 5, 3]] as [number, number, number][], n: 5, k: 1 },
  inputText: 'times = [[1,2,4], [1,3,1], [3,2,2], [2,4,1], [3,4,5], [4,5,3]], n = 5, k = 1',
  outputText: (r: number) => (r < 0 ? '-1 (some node is never reached)' : `delay = ${r}`),
  trace(t, { times, n, k }): number {
    const names = range(1, n + 1).map(String);
    const edges = times.map(([u, v]): Edge => [u - 1, v - 1]);
    const dist = range(0, n).map(() => Infinity);
    dist[k - 1] = 0;
    const heap: [number, number][] = [[0, k - 1]];
    const settled: number[] = [];
    const sorted = () => heap.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const view = (active: number[], activeEdges: number[] = [], changed: number[] = []) => graph(names, edges, { directed: true, edgeLabels: times.map(([, , w]) => String(w)), active, activeEdges, done: settled.filter((i) => !active.includes(i)), aux: [aux('dist (node: time)', dist.map((d, i) => `${i + 1}: ${inf(d)}`), changed), aux('heap (time, node)', sorted().map(([d, i]) => `(${d}, ${i + 1})`))] });
    t.step(1, `source ${k}`, `The signal starts at node ${k} at time 0. Numbers on the arrows are travel times.`, view([k - 1], [], [k - 1]), { source: k });
    while (heap.length) {
      const [d, node] = sorted().shift()!;
      if (settled.includes(node)) {
        t.step(4, `skip ${node + 1}`, `(${d}, ${node + 1}) is out of date: node ${node + 1} was already settled at time ${dist[node]}.`, view([node]), { node: node + 1, time: d });
        continue;
      }
      const out = range(0, edges.length).filter((i) => edges[i][0] === node);
      settled.push(node);
      const notes: string[] = [];
      const changed: number[] = [];
      for (const i of out) {
        const to = edges[i][1];
        const next = d + times[i][2];
        if (next < dist[to]) {
          notes.push(`node ${to + 1}: ${d} + ${times[i][2]} = ${next} beats ${inf(dist[to])}`);
          dist[to] = next;
          heap.push([next, to]);
          changed.push(to);
        } else {
          notes.push(`node ${to + 1}: ${d} + ${times[i][2]} = ${next} does not beat ${dist[to]}`);
        }
      }
      t.step(out.length ? 6 : 4, `settle ${node + 1}`, `Node ${node + 1} is the closest unsettled node, so time ${d} is final. ${notes.length ? `Check its arrows: ${notes.join('; ')}.` : 'It has no outgoing arrows.'}`, view([node], out, changed), { node: node + 1, time: d, settled: settled.length });
    }
    const max = Math.max(...dist);
    const answer = max === Infinity ? -1 : max;
    t.step(7, answer < 0 ? 'unreachable node' : `delay = ${answer}`, answer < 0 ? 'At least one node was never reached, so the answer is -1.' : `Every node has the signal once the furthest one gets it, at time ${answer}.`, view(range(0, n).filter((i) => dist[i] === max)), { answer });
    return answer;
  },
});

const redundantConnection = lesson({
  slug: 'redundant-connection',
  focus: 'Join the two ends of each edge into one group; an edge inside a group closes a cycle',
  code: ['parent[v] = v for every node', 'for u, v in edges:', '  rootU = find(u); rootV = find(v)', '  if rootU == rootV: return [u, v]', '  parent[rootU] = rootV', 'return []'],
  time: 'O(n · α(n)) with path compression', space: 'O(n)',
  sample: [[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]] as Edge[],
  inputText: 'edges = [[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]]',
  outputText: (r: number[]) => (r.length ? `redundant edge = ${show(r)}` : 'no redundant edge'),
  trace(t, edges): number[] {
    const n = Math.max(...edges.flat());
    const names = range(1, n + 1).map(String);
    const parent = range(0, n + 1);
    const find = (v: number): number => {
      if (parent[v] !== v) parent[v] = find(parent[v]);
      return parent[v];
    };
    const groups = () => {
      const map = new Map<number, number[]>();
      for (const v of range(1, n + 1)) map.set(find(v), [...(map.get(find(v)) || []), v]);
      return [...map.values()].map((g) => `{${g.join(', ')}}`);
    };
    const view = (count: number, active: number[] = [], activeEdges: number[] = []) => graph(names, edges.slice(0, count).map(([u, v]): Edge => [u - 1, v - 1]), { active: active.map((v) => v - 1), activeEdges, aux: [aux('groups', groups()), aux('edges to add', edges.slice(count).map(show))] });
    t.step(1, 'separate nodes', 'No edges have been added, so every node is its own group.', view(0), { groups: n });
    for (let i = 0; i < edges.length; i += 1) {
      const [u, v] = edges[i];
      const a = find(u);
      const b = find(v);
      if (a === b) {
        t.step(4, `${show([u, v])} closes a cycle`, `${u} and ${v} are already in the same group, so there is a path between them. Adding ${show([u, v])} would close a cycle.`, view(i + 1, [u, v], [i]), { u, v, answer: show([u, v]) });
        return [u, v];
      }
      parent[a] = b;
      t.step(5, `join ${u} and ${v}`, `${u} and ${v} are in different groups, so the edge is useful. Merge the two groups.`, view(i + 1, [u, v], [i]), { u, v, groups: groups().length });
    }
    t.step(6, 'no cycle', 'Every edge joined two different groups.', view(edges.length), { groups: groups().length });
    return [];
  },
});

export const graphLessons = [courseSchedule, courseScheduleTwo, wordLadder, networkDelay, redundantConnection];
