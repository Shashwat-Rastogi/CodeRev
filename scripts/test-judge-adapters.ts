/**
 * Checks the questions that need lib/judge/adapters or lib/judge/checkers against their catalog tests.
 * verify-catalog-judging.ts runs the editorial solutions; this covers the languages they lack and
 * makes sure that plausible wrong solutions are refused.
 *
 * Needs an execution endpoint, see scripts/local-judge.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { outputsEquivalent } from '../lib/output';
import { executeCode } from '../lib/piston';

interface Problem { slug: string; statement: string; testCases: Array<{ input: string; expectedOutput: string }> }
type Case = [slug: string, language: string, code: string];

const QUAD_JS = 'const leaf = (n) => n.isLeaf;\n';
const RIGHT: Case[] = [
  ['populating-next-right-pointers-in-each-node', 'javascript', 'function connect(root) { let row = root ? [root] : []; while (row.length) { row.forEach((n, i) => { n.next = row[i + 1] || null; }); row = row.flatMap((n) => [n.left, n.right].filter(Boolean)); } return root; }'],
  ['populating-next-right-pointers-in-each-node-ii', 'javascript', 'class Solution { connect(root) { let row = root ? [root] : []; while (row.length) { row.forEach((n, i) => { n.next = row[i + 1] || null; }); row = row.flatMap((n) => [n.left, n.right].filter(Boolean)); } return root; } }'],
  ['peeking-iterator', 'javascript', 'class PeekingIterator { constructor(iterator) { this.it = iterator; this.held = []; } peek() { if (!this.held.length) this.held.push(this.it.next()); return this.held[0]; } next() { return this.held.length ? this.held.pop() : this.it.next(); } hasNext() { return this.held.length > 0 || this.it.hasNext(); } }'],
  ['peeking-iterator', 'cpp', '#include <bits/stdc++.h>\nusing namespace std;\n\nclass PeekingIterator {\n    Iterator it; bool has = false; int held = 0;\npublic:\n    PeekingIterator(Iterator iterator) : it(iterator) {}\n    int peek() { if (!has) { held = it.next(); has = true; } return held; }\n    int next() { int v = peek(); has = false; return v; }\n    bool hasNext() { return has || it.hasNext(); }\n};'],
  ['peeking-iterator', 'go', 'package main\n\ntype PeekingIterator struct { it *Iterator; has bool; held int }\nfunc Constructor(iterator *Iterator) PeekingIterator { return PeekingIterator{it: iterator} }\nfunc (this *PeekingIterator) Peek() int { if !this.has { this.held = this.it.next(); this.has = true }; return this.held }\nfunc (this *PeekingIterator) Next() int { v := this.Peek(); this.has = false; return v }\nfunc (this *PeekingIterator) HasNext() bool { return this.has || this.it.hasNext() }'],
  ['flatten-nested-list-iterator', 'javascript', 'class NestedIterator { constructor(nestedList) { const flat = (list) => list.flatMap((x) => x.isInteger() ? [x.getInteger()] : flat(x.getList())); this.all = flat(nestedList); } next() { return this.all.shift(); } hasNext() { return this.all.length > 0; } }'],
  ['mini-parser', 'javascript', 'function deserialize(s) { const build = (v) => { if (typeof v === "number") return new NestedInteger(v); const n = new NestedInteger(); v.forEach((x) => n.add(build(x))); return n; }; return build(JSON.parse(s)); }'],
  ['guess-number-higher-or-lower', 'javascript', 'function guessNumber(n) { let l = 1, r = n; while (l < r) { const m = Math.floor((l + r) / 2); if (guess(m) <= 0) r = m; else l = m + 1; } return l; }'],
  ['first-bad-version', 'javascript', 'function firstBadVersion(n) { let l = 1, r = n; while (l < r) { const m = Math.floor((l + r) / 2); if (isBadVersion(m)) r = m; else l = m + 1; } return l; }'],
  ['encode-and-decode-tinyurl', 'javascript', 'class Codec { encode(longUrl) { this.kept = longUrl; return "http://s.io/1"; } decode(shortUrl) { return this.kept; } }'],
  ['encode-and-decode-tinyurl', 'javascript', 'const kept = []; function encode(longUrl) { return "http://s.io/" + (kept.push(longUrl) - 1); }\nfunction decode(shortUrl) { return kept[Number(shortUrl.split("/").pop())]; }'],
  ['implement-rand10-using-rand7', 'javascript', 'function rand10() { for (;;) { const v = (rand7() - 1) * 7 + rand7(); if (v <= 40) return v % 10 + 1; } }'],
  ['construct-quad-tree', 'javascript', 'function construct(grid) { const go = (r, c, n) => { let same = true; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (grid[r + i][c + j] !== grid[r][c]) same = false; if (same) return new _Node(grid[r][c] === 1, true); const h = n / 2; return new _Node(false, false, go(r, c, h), go(r, c + h, h), go(r + h, c, h), go(r + h, c + h, h)); }; return go(0, 0, grid.length); }'],
  ['logical-or-of-two-binary-grids-represented-as-quad-trees', 'javascript', `${QUAD_JS}function intersect(a, b) { if (leaf(a)) return a.val ? a : b; if (leaf(b)) return b.val ? b : a; const k = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'].map((s) => intersect(a[s], b[s])); return k.every((n) => leaf(n) && n.val === k[0].val) ? k[0] : new _Node(true, false, ...k); }`],
  ['n-ary-tree-level-order-traversal', 'javascript', 'function levelOrder(root) { const out = []; let row = root ? [root] : []; while (row.length) { out.push(row.map((n) => n.val)); row = row.flatMap((n) => n.children); } return out; }'],
  ['n-ary-tree-preorder-traversal', 'javascript', 'function preorder(root) { return root ? [root.val, ...root.children.flatMap(preorder)] : []; }'],
  ['n-ary-tree-postorder-traversal', 'javascript', 'function postorder(root) { return root ? [...root.children.flatMap(postorder), root.val] : []; }'],
  ['maximum-depth-of-n-ary-tree', 'javascript', 'function maxDepth(root) { return root ? 1 + Math.max(0, ...root.children.map(maxDepth)) : 0; }'],
  ['flatten-a-multilevel-doubly-linked-list', 'javascript', 'function flatten(head) { for (let n = head; n; n = n.next) { if (!n.child) continue; let tail = n.child; while (tail.next) tail = tail.next; tail.next = n.next; if (n.next) n.next.prev = tail; n.next = n.child; n.child.prev = n; n.child = null; } return head; }'],
  ['flatten-a-multilevel-doubly-linked-list', 'go', 'package main\n\nfunc flatten(head *Node) *Node {\n    for n := head; n != nil; n = n.Next {\n        if n.Child == nil { continue }\n        tail := n.Child\n        for tail.Next != nil { tail = tail.Next }\n        tail.Next = n.Next\n        if n.Next != nil { n.Next.Prev = tail }\n        n.Next, n.Child.Prev, n.Child = n.Child, n, nil\n    }\n    return head\n}'],
  ['linked-list-random-node', 'javascript', 'class Solution { constructor(head) { this.v = []; for (; head; head = head.next) this.v.push(head.val); } getRandom() { return this.v[Math.floor(Math.random() * this.v.length)]; } }'],
  ['serialize-and-deserialize-bst', 'javascript', 'class Codec { serialize(root) { const go = (n) => n ? [n.val, go(n.left), go(n.right)] : 0; return JSON.stringify(go(root)); } deserialize(data) { const go = (v) => v ? new TreeNode(v[0], go(v[1]), go(v[2])) : null; return go(JSON.parse(data)); } }'],
  ['find-peak-element', 'python', 'class Solution:\n    def findPeakElement(self, nums):\n        return max(i for i in range(len(nums)) if (i == 0 or nums[i - 1] < nums[i]) and (i == len(nums) - 1 or nums[i + 1] < nums[i]))'],
  ['course-schedule-ii', 'python', 'class Solution:\n    def findOrder(self, n, pre):\n        need = {i: {b for a, b in pre if a == i} for i in range(n)}; out = []\n        while len(out) < n:\n            ready = [i for i in range(n - 1, -1, -1) if i not in out and need[i] <= set(out)]\n            if not ready: return []\n            out.append(ready[0])\n        return out'],
  ['generate-random-point-in-a-circle', 'cpp', 'class Solution {\n    double r, x, y;\npublic:\n    Solution(double radius, double x_center, double y_center) : r(radius), x(x_center), y(y_center) {}\n    vector<double> randPoint() { static mt19937 g{random_device{}()}; uniform_real_distribution<double> u(-1, 1); for (;;) { double a = u(g), b = u(g); if (a * a + b * b <= 1) return {x + a * r, y + b * r}; } }\n};'],
  ['random-flip-matrix', 'cpp', 'class Solution {\n    int m, n; set<int> used;\npublic:\n    Solution(int m, int n) : m(m), n(n) {}\n    vector<int> flip() { static mt19937 g{random_device{}()}; for (;;) { int v = uniform_int_distribution<int>(0, m * n - 1)(g); if (used.insert(v).second) return {v / n, v % n}; } }\n    void reset() { used.clear(); }\n};'],
];

const WRONG: Case[] = [
  ['clone-graph', 'python', 'class Solution:\n    def cloneGraph(self, node): return node'],
  ['clone-graph', 'java', 'class Solution { public Node cloneGraph(Node node) { return node == null ? null : new Node(node.val, new ArrayList<>(node.neighbors)); } }'],
  ['copy-list-with-random-pointer', 'cpp', 'class Solution {\npublic:\n    Node* copyRandomList(Node* head) { return head; }\n};'],
  ['copy-list-with-random-pointer', 'javascript', 'function copyRandomList(head) { if (!head) return null; const n = new _Node(head.val); n.next = copyRandomList(head.next); return n; }'],
  ['populating-next-right-pointers-in-each-node-ii', 'python', 'class Solution:\n    def connect(self, root):\n        if root and root.left: root.left.next = root.right\n        if root: self.connect(root.left); self.connect(root.right)\n        return root'],
  ['linked-list-cycle-ii', 'python', 'class Solution:\n    def detectCycle(self, head): return ListNode(head.val) if head else None'],
  ['intersection-of-two-linked-lists', 'python', 'class Solution:\n    def getIntersectionNode(self, a, b):\n        seen = {}\n        while a: seen.setdefault(a.val, a); a = a.next\n        while b:\n            if b.val in seen: return seen[b.val]\n            b = b.next'],
  ['find-peak-element', 'python', 'class Solution:\n    def findPeakElement(self, nums): return 1 % len(nums)'],
  ['course-schedule-ii', 'python', 'class Solution:\n    def findOrder(self, n, pre): return list(range(n))'],
  ['largest-divisible-subset', 'python', 'class Solution:\n    def largestDivisibleSubset(self, nums): return [1, 2, 4][:len(nums)]'],
  ['sort-characters-by-frequency', 'python', 'class Solution:\n    def frequencySort(self, s): return "".join(sorted(s, key=lambda c: -s.count(c)))'],
  ['all-oone-data-structure', 'python', 'class AllOne:\n    def __init__(self): self.c = Counter()\n    def inc(self, key): self.c[key] += 1\n    def dec(self, key): self.c[key] -= 1\n    def getMaxKey(self): return max(self.c, key=self.c.get, default="")\n    def getMinKey(self): return min(self.c, key=self.c.get, default="")'],
  ['insert-delete-getrandom-o1', 'python', 'class RandomizedSet:\n    def __init__(self): self.s = []\n    def insert(self, val):\n        if val in self.s: return False\n        self.s.append(val); return True\n    def remove(self, val):\n        if val not in self.s: return False\n        self.s.remove(val); return True\n    def getRandom(self): return self.s[0]'],
  ['insert-delete-getrandom-o1-duplicates-allowed', 'python', 'class RandomizedCollection:\n    def __init__(self): self.s = []\n    def insert(self, val): self.s.append(val); return self.s.count(val) == 1\n    def remove(self, val):\n        if val not in self.s: return False\n        self.s.remove(val); return True\n    def getRandom(self): return random.choice(list(set(self.s)))'],
  ['linked-list-random-node', 'python', 'class Solution:\n    def __init__(self, head): self.h = head\n    def getRandom(self): return self.h.val'],
  ['shuffle-an-array', 'python', 'class Solution:\n    def __init__(self, nums): self.n = nums\n    def reset(self): return self.n\n    def shuffle(self):\n        k = random.randrange(len(self.n)); return self.n[k:] + self.n[:k]'],
  ['random-pick-index', 'python', 'class Solution:\n    def __init__(self, nums): self.n = nums\n    def pick(self, target): return self.n.index(target)'],
  ['random-pick-with-weight', 'python', 'class Solution:\n    def __init__(self, w): self.w = w\n    def pickIndex(self): return random.randrange(len(self.w))'],
  ['random-pick-with-blacklist', 'python', 'class Solution:\n    def __init__(self, n, blacklist): self.n = n; self.b = set(blacklist)\n    def pick(self):\n        v = random.randrange(self.n)\n        while v in self.b: v = (v + 1) % self.n\n        return v'],
  ['random-flip-matrix', 'python', 'class Solution:\n    def __init__(self, m, n): self.m = m; self.n = n; self.k = 0\n    def flip(self): self.k += 1; return [(self.k - 1) // self.n, (self.k - 1) % self.n]\n    def reset(self): self.k = 0'],
  ['generate-random-point-in-a-circle', 'python', 'class Solution:\n    def __init__(self, r, x, y): self.r, self.x, self.y = r, x, y\n    def randPoint(self):\n        d = random.random() * self.r; a = random.random() * 2 * pi\n        return [self.x + d * cos(a), self.y + d * sin(a)]'],
  ['random-point-in-non-overlapping-rectangles', 'python', 'class Solution:\n    def __init__(self, rects): self.r = rects\n    def pick(self):\n        a, b, c, d = random.choice(self.r); return [random.randint(a, c), random.randint(b, d)]'],
  ['implement-rand10-using-rand7', 'python', 'class Solution:\n    def rand10(self): return (rand7() + rand7()) % 10 + 1'],
  ['flatten-a-multilevel-doubly-linked-list', 'python', 'class Solution:\n    def flatten(self, head):\n        out = []\n        def go(n):\n            while n: out.append(n); go(n.child); n = n.next\n        go(head)\n        for a, b in zip(out, out[1:]): a.next = b; a.child = None\n        return head'],
  ['delete-node-in-a-linked-list', 'python', 'class Solution:\n    def deleteNode(self, node): pass'],
  ['serialize-and-deserialize-binary-tree', 'python', 'class Codec:\n    def serialize(self, root): return str(root.val) if root else ""\n    def deserialize(self, data): return TreeNode(int(data)) if data else None'],
  ['gray-code', 'python', 'class Solution:\n    def grayCode(self, n): return list(range(2 ** n))'],
];

async function main() {
  const problems = new Map((JSON.parse(fs.readFileSync(path.join(__dirname, '../prisma/seedData/leetcode400.json'), 'utf8')) as Problem[]).map((problem) => [problem.slug, problem]));
  const jobs = [...RIGHT.map((item) => ({ item, right: true })), ...WRONG.map((item) => ({ item, right: false }))];
  const total = jobs.length;
  let failed = 0;
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [slug, language, code] = job.item;
      const problem = problems.get(slug)!;
      let refused = '';
      for (const test of problem.testCases) {
        const result = await executeCode(language, code, test.input, slug);
        if (result.verdict === 'Judge Unavailable' || result.verdict === 'Compilation Error') throw new Error(`${slug} ${language}: ${result.verdict} ${result.stderr}`);
        if (result.verdict === 'Accepted' && outputsEquivalent(result.stdout, test.expectedOutput, problem, test.input)) continue;
        refused = `${result.verdict} on ${test.input.slice(0, 80)} got ${result.stdout.slice(0, 80)} ${result.stderr.trim().split('\n').pop()}`;
        break;
      }
      if (Boolean(refused) === job.right) {
        failed += 1;
        console.error(`FAIL ${slug} ${language}: ${job.right ? refused : 'a wrong solution was accepted'}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(`${total - failed}/${total} solutions judged as they should be (${RIGHT.length} right, ${WRONG.length} wrong).`);
  if (failed) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
