import type { AdapterCode, AdapterKey } from './index';

const NARY = `function _Node(val, children) {
  this.val = val === undefined ? null : val;
  this.children = children === undefined ? [] : children;
}
`;
const QUAD = `function _Node(val, isLeaf, topLeft, topRight, bottomLeft, bottomRight) {
  this.val = val;
  this.isLeaf = isLeaf;
  this.topLeft = topLeft || null;
  this.topRight = topRight || null;
  this.bottomLeft = bottomLeft || null;
  this.bottomRight = bottomRight || null;
}
`;
const QUAD_SHOW = `
function __cf_show_quad(root) {
  if (!root) throw new Error('No tree was returned.');
  const rows = []; const queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (!node) throw new Error('A node that is not a leaf needs four children.');
    rows.push(node.isLeaf ? [1, node.val ? 1 : 0] : [0, 1]);
    if (!node.isLeaf) queue.push(node.topLeft, node.topRight, node.bottomLeft, node.bottomRight);
  }
  return rows;
}
`;
const NESTED = `function NestedInteger(value) {
  let held = value === undefined ? null : value;
  let list = [];
  this.isInteger = function () { return held !== null; };
  this.getInteger = function () { return held; };
  this.setInteger = function (number) { held = number; };
  this.add = function (elem) { held = null; list.push(elem); };
  this.getList = function () { return list; };
}
`;
const LINK = `
function __cf_link(vals) {
  const nodes = vals.map(function (val) { return new ListNode(val); });
  for (let i = 1; i < nodes.length; i++) nodes[i - 1].next = nodes[i];
  return nodes;
}
`;

const NESTED_NOTE = 'NestedInteger is already defined and holds either one integer or a list.\nisInteger(), getInteger() and getList() read it.\nnew NestedInteger() is an empty list, new NestedInteger(5) holds 5, and add(elem) appends to the list.';

export const JAVASCRIPT_ADAPTERS: Record<AdapterKey, AdapterCode> = {
  'next-pointers': {
    definition: { name: '_Node', code: `function _Node(val, left, right, next) {
  this.val = val === undefined ? 0 : val;
  this.left = left === undefined ? null : left;
  this.right = right === undefined ? null : right;
  this.next = next === undefined ? null : next;
}
` },
    glue: `
function __cfSolve(vals, left, right) {
  const nodes = vals.map(function (val) { return new _Node(val, null, null, null); });
  nodes.forEach(function (node, i) { if (left[i] >= 0) node.left = nodes[left[i]]; if (right[i] >= 0) node.right = nodes[right[i]]; });
  const rows = []; let seen = 0;
  for (let start = __USER__(nodes[0] || null); start;) {
    const row = []; let below = null;
    for (let node = start; node; node = node.next) {
      if (++seen > nodes.length) throw new Error('The next pointers lead in a circle.');
      row.push(node.val); below = below || node.left || node.right;
    }
    rows.push(row); start = below;
  }
  return rows;
}
`,
  },
  'clone-graph': {
    definition: { name: '_Node', code: `function _Node(val, neighbors) {
  this.val = val === undefined ? 0 : val;
  this.neighbors = neighbors === undefined ? [] : neighbors;
}
` },
    glue: `
function __cfSolve(adjacent) {
  const nodes = adjacent.map(function (_others, i) { return new _Node(i + 1, []); });
  adjacent.forEach(function (others, i) { nodes[i].neighbors = others.map(function (other) { return nodes[other - 1]; }); });
  const copy = __USER__(nodes[0] || null);
  const rows = nodes.map(function () { return []; });
  const originals = new Set(nodes); const seen = new Set(); const queue = copy ? [copy] : [];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (seen.has(node)) continue;
    seen.add(node);
    if (originals.has(node)) throw new Error('The copy contains a node of the original graph.');
    if (!rows[node.val - 1]) throw new Error('The copy contains a value that is not in the graph.');
    rows[node.val - 1] = node.neighbors.map(function (other) { return other.val; }).sort(function (a, b) { return a - b; });
    node.neighbors.forEach(function (other) { queue.push(other); });
  }
  if (nodes.length && !copy) throw new Error('No copy was returned.');
  if (seen.size !== nodes.length) throw new Error('The copy has ' + seen.size + ' nodes, but the graph has ' + nodes.length + '.');
  return rows;
}
`,
  },
  'random-list': {
    definition: { name: '_Node', code: `function _Node(val, next, random) {
  this.val = val;
  this.next = next === undefined ? null : next;
  this.random = random === undefined ? null : random;
}
` },
    glue: `
function __cfSolve(vals, links) {
  const nodes = vals.map(function (val) { return new _Node(val, null, null); });
  nodes.forEach(function (node, i) { node.next = nodes[i + 1] || null; node.random = links[i] >= 0 ? nodes[links[i]] : null; });
  const originals = new Set(nodes); const index = new Map();
  for (let node = __USER__(nodes[0] || null); node && !index.has(node); node = node.next) {
    if (originals.has(node)) throw new Error('The copy contains a node of the original list.');
    index.set(node, index.size);
  }
  return Array.from(index.keys(), function (node) {
    if (node.random && !index.has(node.random)) throw new Error('A random pointer leads out of the copied list.');
    return [node.val, node.random ? index.get(node.random) : null];
  });
}
`,
  },
  'cycle-start': {
    glue: `${LINK}
function __cfSolve(vals, pos) {
  const nodes = __cf_link(vals);
  if (nodes.length && pos >= 0) nodes[nodes.length - 1].next = nodes[pos];
  const found = __USER__(nodes[0] || null);
  if (!found) return -1;
  if (nodes.indexOf(found) < 0) throw new Error('The returned node is not in the list.');
  return nodes.indexOf(found);
}
`,
  },
  intersection: {
    glue: `${LINK}
function __cfSolve(a, b, shared) {
  const first = __cf_link(a); const second = __cf_link(b.slice(0, b.length - shared)); const tail = first[a.length - shared] || null;
  if (second.length) second[second.length - 1].next = tail;
  const found = __USER__(first[0], second[0] || tail);
  if (!found) return -1;
  if (first.indexOf(found) < 0) throw new Error('The returned node is not in list A.');
  return first.indexOf(found);
}
`,
  },
  'tree-ancestor': {
    glue: `
function __cfSolve(root, p, q) {
  const byValue = new Map(); const queue = [root];
  for (let i = 0; i < queue.length; i++) if (queue[i]) { byValue.set(queue[i].val, queue[i]); queue.push(queue[i].left, queue[i].right); }
  const found = __USER__(root, byValue.get(p), byValue.get(q));
  if (!found) throw new Error('No node was returned.');
  return found.val;
}
`,
  },
  'delete-node': {
    glue: `
function __cfSolve(head, value) {
  let node = head;
  while (node && node.val !== value) node = node.next;
  __USER__(node);
  return head;
}
`,
  },
  'bad-version': {
    definition: { name: 'isBadVersion', note: 'isBadVersion(version) is already defined and returns true or false.', code: 'function isBadVersion(version) { return version >= __cf_secret; }\n' },
    glue: `
var __cf_secret = 0;
function __cfSolve(n, bad) {
  __cf_secret = bad;
  const found = __USER__(n);
  // LeetCode's own starter takes the API and returns the function to call.
  return typeof found === 'function' ? __USER__(isBadVersion)(n) : found;
}
`,
  },
  'guess-number': {
    definition: { name: 'guess', note: 'guess(num) is already defined. It returns 0 if num is right, -1 if num is too large and 1 if num is too small.', code: 'function guess(num) { return Math.sign(__cf_secret - num); }\n' },
    glue: `
var __cf_secret = 0;
function __cfSolve(n, pick) { __cf_secret = pick; return __USER__(n); }
`,
  },
  'peeking-iterator': {
    definition: { name: 'Iterator', note: 'The iterator has next() and hasNext().', code: `function Iterator(nums) {
  let at = 0;
  this.hasNext = function () { return at < nums.length; };
  this.next = function () { return nums[at++]; };
}
` },
    glue: `
function __CfGlue(nums) { this.it = new PeekingIterator(new Iterator(nums)); }
__CfGlue.prototype.peek = function () { return this.it.peek(); };
__CfGlue.prototype.next = function () { return this.it.next(); };
__CfGlue.prototype.hasNext = function () { return this.it.hasNext(); };
`,
  },
  'tree-codec': {
    glue: `
function __cfSolve(root) {
  const inClass = typeof Codec === 'function';
  const data = inClass ? new Codec().serialize(root) : serialize(root);
  if (data !== null && data !== undefined && typeof data !== 'string') throw new Error('serialize has to return a string.');
  return inClass ? new Codec().deserialize(data) : deserialize(data);
}
`,
  },
  'url-codec': {
    glue: `
function __cfSolve(url) {
  if (typeof Codec !== 'function') return decode(encode(url));
  const codec = new Codec();
  return codec.decode(codec.encode(url));
}
`,
  },
  'nested-iterator': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: `
function __cfSolve(text) {
  const build = function (value) {
    if (typeof value === 'number') return new NestedInteger(value);
    const made = new NestedInteger(); value.forEach(function (item) { made.add(build(item)); }); return made;
  };
  const it = new NestedIterator(JSON.parse(text).map(build)); const out = [];
  while (it.hasNext()) out.push(it.next());
  return out;
}
`,
  },
  'nested-parser': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: `
function __cfSolve(text) {
  const plain = function (value) { return value.isInteger() ? value.getInteger() : value.getList().map(plain); };
  const made = __USER__(text);
  if (!made) throw new Error('No NestedInteger was returned.');
  return plain(made);
}
`,
  },
  rand10: {
    definition: { name: 'rand7', note: 'rand7() is already defined and returns a random integer from 1 to 7.', code: 'function rand7() { return Math.floor(Math.random() * 7) + 1; }\n' },
    glue: `
function __cfSolve(n) { return Array.from({ length: n }, function () { return __USER__(); }); }
`,
  },
  'quad-build': { definition: { name: '_Node', code: QUAD }, glue: `${QUAD_SHOW}\nfunction __cfSolve(grid) { return __cf_show_quad(__USER__(grid)); }\n` },
  'quad-or': {
    definition: { name: '_Node', code: QUAD },
    glue: `${QUAD_SHOW}
function __cf_read_quad(rows) {
  const nodes = rows.map(function (row) { return new _Node(row[1] === 1, row[0] === 1, null, null, null, null); }); let at = 1;
  nodes.forEach(function (node) {
    if (node.isLeaf) return;
    node.topLeft = nodes[at++]; node.topRight = nodes[at++]; node.bottomLeft = nodes[at++]; node.bottomRight = nodes[at++];
  });
  return nodes[0];
}
function __cfSolve(a, b) { return __cf_show_quad(__USER__(__cf_read_quad(a), __cf_read_quad(b))); }
`,
  },
  nary: {
    definition: { name: '_Node', code: NARY },
    glue: `
function __cfSolve(vals, parents) {
  const nodes = vals.map(function (val) { return new _Node(val, []); });
  parents.forEach(function (parent, i) { if (parent >= 0) nodes[parent].children.push(nodes[i]); });
  return __USER__(nodes[0] || null);
}
`,
  },
  multilevel: {
    definition: { name: '_Node', code: `function _Node(val, prev, next, child) {
  this.val = val;
  this.prev = prev === undefined ? null : prev;
  this.next = next === undefined ? null : next;
  this.child = child === undefined ? null : child;
}
` },
    glue: `
function __cfSolve(vals, after, child) {
  const nodes = vals.map(function (val) { return new _Node(val, null, null, null); });
  nodes.forEach(function (node, i) {
    if (after[i] >= 0) { node.next = nodes[after[i]]; nodes[after[i]].prev = node; }
    if (child[i] >= 0) node.child = nodes[child[i]];
  });
  const out = []; let before = null;
  for (let node = __USER__(nodes[0] || null); node; node = node.next) {
    if (out.length === nodes.length) throw new Error('The returned list has too many nodes.');
    if (node.child) throw new Error('Node ' + node.val + ' still has a child.');
    if ((node.prev || null) !== before) throw new Error('The prev link of node ' + node.val + ' is wrong.');
    out.push(node.val); before = node;
  }
  return out;
}
`,
  },
  employee: {
    definition: { name: 'Employee', code: `function Employee(id, importance, subordinates) {
  this.id = id;
  this.importance = importance;
  this.subordinates = subordinates;
}
` },
    glue: `
function __cfSolve(ids, importance, subordinates, id) {
  return __USER__(ids.map(function (value, i) { return new Employee(value, importance[i], subordinates[i]); }), id);
}
`,
  },
};
