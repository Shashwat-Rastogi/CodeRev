/**
 * End-to-end checks for the code execution harness in every language.
 * Needs an execution endpoint, see scripts/local-judge.ts.
 *
 *   tsx scripts/test-judge-harness.ts              solutions for each input/output shape
 *   tsx scripts/test-judge-harness.ts --templates  every distinct starter template compiles and runs
 */
import fs from 'node:fs';
import path from 'node:path';
import { outputsEquivalent } from '../lib/output';
import { executeCode } from '../lib/piston';

type Languages = Partial<Record<'python' | 'javascript' | 'java' | 'cpp' | 'go', string>>;
interface Case { slug: string; input: string; expected: string; solutions: Languages }

const CASES: Case[] = [
  {
    slug: 'two-sum', input: 'nums = [2,7,11,15], target = 9', expected: '[0,1]',
    solutions: {
      python: 'class Solution:\n    def helper(self): pass\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        seen = {}\n        for i, n in enumerate(nums):\n            if target - n in seen: return [seen[target - n], i]\n            seen[n] = i',
      javascript: 'function twoSum(nums, target) { const s = new Map(); for (let i = 0; i < nums.length; i++) { if (s.has(target - nums[i])) return [s.get(target - nums[i]), i]; s.set(nums[i], i); } }',
      java: 'import java.util.*;\n\npublic class Solution {\n    private int idx(int i) { return i; }\n    public int[] twoSum(int[] nums, int target) {\n        Map<Integer, Integer> s = new HashMap<>();\n        for (int i = 0; i < nums.length; i++) { if (s.containsKey(target - nums[i])) return new int[] {s.get(target - nums[i]), idx(i)}; s.put(nums[i], i); }\n        return new int[0];\n    }\n}',
      cpp: '#include <vector>\nclass Solution {\n    int helper(int x) { return x; }\npublic:\n    std::vector<int> twoSum(std::vector<int>& nums, int target) {\n        for (int i = 0; i < (int)nums.size(); i++) for (int j = i + 1; j < (int)nums.size(); j++) if (nums[i] + nums[j] == target) return {helper(i), j};\n        return {};\n    }\n};',
      go: 'package main\n\nimport (\n    "fmt"\n)\n\nfunc twoSum(nums []int, target int) []int {\n    seen := map[int]int{}\n    for i, n := range nums {\n        if j, ok := seen[target-n]; ok { return []int{j, i} }\n        seen[n] = i\n    }\n    return nil\n}',
    },
  },
  {
    slug: 'merge-two-sorted-lists', input: 'list1 = [1,2,4], list2 = [1,3,4]', expected: '[1,1,2,3,4,4]',
    solutions: {
      java: 'class Solution {\n    public ListNode mergeTwoLists(ListNode a, ListNode b) {\n        if (a == null) return b;\n        if (b == null) return a;\n        if (a.val <= b.val) { a.next = mergeTwoLists(a.next, b); return a; }\n        b.next = mergeTwoLists(a, b.next); return b;\n    }\n}',
      cpp: 'class Solution {\npublic:\n    ListNode* mergeTwoLists(ListNode* a, ListNode* b) {\n        if (!a) return b;\n        if (!b) return a;\n        if (a->val <= b->val) { a->next = mergeTwoLists(a->next, b); return a; }\n        b->next = mergeTwoLists(a, b->next); return b;\n    }\n};',
      go: 'package main\n\nfunc mergeTwoLists(a *ListNode, b *ListNode) *ListNode {\n    if a == nil { return b }\n    if b == nil { return a }\n    if a.Val <= b.Val { a.Next = mergeTwoLists(a.Next, b); return a }\n    b.Next = mergeTwoLists(a, b.Next)\n    return b\n}',
    },
  },
  {
    // The types of the starter code are gone, so the question says what the inputs are.
    slug: 'same-tree', input: 'p = [1,2], q = [1,null,2]', expected: 'false',
    solutions: {
      python: 'class Solution:\n    def isSameTree(self, p, q):\n        if not p or not q: return p is q\n        return p.val == q.val and self.isSameTree(p.left, q.left) and self.isSameTree(p.right, q.right)',
      javascript: 'const isSameTree = (p, q) => (!p || !q ? p === q : p.val === q.val && isSameTree(p.left, q.left) && isSameTree(p.right, q.right));',
    },
  },
  {
    slug: 'merge-two-sorted-lists', input: 'list1 = [], list2 = []', expected: '[]',
    solutions: {
      python: 'class Solution:\n    def mergeTwoLists(self, a, b):\n        if not a or not b: return a or b\n        if a.val > b.val: a, b = b, a\n        a.next = self.mergeTwoLists(a.next, b)\n        return a',
      javascript: 'function mergeTwoLists(a, b) { if (!a || !b) return a || b; if (a.val > b.val) return mergeTwoLists(b, a); a.next = mergeTwoLists(a.next, b); return a; }',
    },
  },
  {
    // Starters published before this harness declared their own node classes; saved drafts still do.
    slug: 'invert-binary-tree', input: 'root = [4,2,7,1,3,6,9]', expected: '[4,7,2,9,6,3,1]',
    solutions: {
      python: 'class Solution:\n    def invertBinaryTree(self, root):\n        if root: root.left, root.right = self.invertBinaryTree(root.right), self.invertBinaryTree(root.left)\n        return root',
      java: 'class TreeNode {\n    int val;\n    TreeNode left;\n    TreeNode right;\n    TreeNode(int val) { this.val = val; }\n}\n\nclass Solution {\n    public TreeNode invertBinaryTree(TreeNode root) {\n        if (root == null) return null;\n        TreeNode l = invertBinaryTree(root.left); root.left = invertBinaryTree(root.right); root.right = l; return root;\n    }\n}',
      cpp: 'struct TreeNode { int val; TreeNode* left; TreeNode* right; TreeNode(int x) : val(x), left(nullptr), right(nullptr) {} };\nclass Solution {\npublic:\n    TreeNode* invertTree(TreeNode* root) {\n        if (root) { std::swap(root->left, root->right); invertTree(root->left); invertTree(root->right); }\n        return root;\n    }\n};',
    },
  },
  {
    slug: 'rotate-image', input: 'matrix = [[1,2,3],[4,5,6],[7,8,9]]', expected: '[[7,4,1],[8,5,2],[9,6,3]]',
    solutions: {
      python: 'class Solution:\n    def rotate(self, matrix: List[List[int]]) -> None:\n        matrix[:] = [list(r) for r in zip(*matrix[::-1])]',
      javascript: 'var rotate = function(matrix) { matrix.reverse(); for (let i = 0; i < matrix.length; i++) for (let j = 0; j < i; j++) { const t = matrix[i][j]; matrix[i][j] = matrix[j][i]; matrix[j][i] = t; } };',
      java: 'class Solution {\n    public void rotate(int[][] m) {\n        int n = m.length; int[][] c = new int[n][n];\n        for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) c[j][n - 1 - i] = m[i][j];\n        for (int i = 0; i < n; i++) m[i] = c[i];\n    }\n}',
      cpp: 'class Solution {\npublic:\n    void rotate(vector<vector<int>>& m) {\n        reverse(m.begin(), m.end());\n        for (size_t i = 0; i < m.size(); i++) for (size_t j = 0; j < i; j++) swap(m[i][j], m[j][i]);\n    }\n};',
      go: 'package main\n\nfunc rotate(m [][]int) {\n    n := len(m)\n    for i := 0; i < n/2; i++ { m[i], m[n-1-i] = m[n-1-i], m[i] }\n    for i := range m { for j := 0; j < i; j++ { m[i][j], m[j][i] = m[j][i], m[i][j] } }\n}',
    },
  },
  {
    slug: 'group-anagrams', input: 'strs = ["eat","tea","tan","ate","nat","bat"]', expected: '[["bat"],["nat","tan"],["ate","eat","tea"]]',
    solutions: {
      java: 'class Solution {\n    public List<List<String>> groupAnagrams(String[] strs) {\n        Map<String, List<String>> g = new TreeMap<>();\n        for (String s : strs) { char[] c = s.toCharArray(); Arrays.sort(c); g.computeIfAbsent(new String(c), k -> new ArrayList<>()).add(s); }\n        return new ArrayList<>(g.values());\n    }\n}',
      cpp: 'class Solution {\npublic:\n    vector<vector<string>> groupAnagrams(vector<string>& strs) {\n        map<string, vector<string>> g; for (auto& s : strs) { string k = s; sort(k.begin(), k.end()); g[k].push_back(s); }\n        vector<vector<string>> out; for (auto& e : g) out.push_back(e.second); return out;\n    }\n};',
    },
  },
  {
    slug: 'linked-list-cycle', input: 'head = [3,2,0,-4], pos = 1', expected: 'true',
    solutions: {
      python: 'class Solution:\n    def hasCycle(self, head: Optional[ListNode]) -> bool:\n        seen = set()\n        while head:\n            if head in seen: return True\n            seen.add(head); head = head.next\n        return False',
      java: 'public class Solution {\n    public boolean hasCycle(ListNode head) {\n        ListNode s = head, f = head;\n        while (f != null && f.next != null) { s = s.next; f = f.next.next; if (s == f) return true; }\n        return false;\n    }\n}',
      cpp: 'class Solution {\npublic:\n    bool hasCycle(ListNode *head) { ListNode *s = head, *f = head; while (f && f->next) { s = s->next; f = f->next->next; if (s == f) return true; } return false; }\n};',
      go: 'package main\n\nfunc hasCycle(head *ListNode) bool {\n    s, f := head, head\n    for f != nil && f.Next != nil { s, f = s.Next, f.Next.Next; if s == f { return true } }\n    return false\n}',
    },
  },
  {
    slug: 'remove-duplicates-from-sorted-array', input: 'nums = [0,0,1,1,1,2,2,3,3,4]', expected: '5, nums = [0,1,2,3,4]',
    solutions: {
      java: 'class Solution {\n    public int removeDuplicates(int[] nums) { int k = 0; for (int x : nums) if (k == 0 || x != nums[k - 1]) nums[k++] = x; return k; }\n}',
      cpp: 'class Solution {\npublic:\n    int removeDuplicates(vector<int>& nums) { return unique(nums.begin(), nums.end()) - nums.begin(); }\n};',
      go: 'package main\n\nfunc removeDuplicates(nums []int) int {\n    k := 0\n    for _, x := range nums { if k == 0 || x != nums[k-1] { nums[k] = x; k++ } }\n    return k\n}',
    },
  },
  {
    slug: 'lru-cache', input: '["LRUCache","put","put","get","put","get","get"]\n[[2],[1,1],[2,2],[1],[3,3],[2],[3]]', expected: '[null,null,null,1,null,-1,3]',
    solutions: {
      python: 'class LRUCache:\n    def __init__(self, capacity: int):\n        self.c = capacity; self.d = OrderedDict()\n    def get(self, key: int) -> int:\n        if key not in self.d: return -1\n        self.d.move_to_end(key); return self.d[key]\n    def put(self, key: int, value: int) -> None:\n        self.d[key] = value; self.d.move_to_end(key)\n        if len(self.d) > self.c: self.d.popitem(last=False)',
      javascript: 'class LRUCache { constructor(capacity) { this.c = capacity; this.d = new Map(); } get(k) { if (!this.d.has(k)) return -1; const v = this.d.get(k); this.d.delete(k); this.d.set(k, v); return v; } put(k, v) { this.d.delete(k); this.d.set(k, v); if (this.d.size > this.c) this.d.delete(this.d.keys().next().value); } }',
      java: 'class LRUCache {\n    private final LinkedHashMap<Integer, Integer> d; \n    public LRUCache(int capacity) { d = new LinkedHashMap<>(16, 0.75f, true) { protected boolean removeEldestEntry(Map.Entry<Integer, Integer> e) { return size() > capacity; } }; }\n    public int get(int key) { return d.getOrDefault(key, -1); }\n    public void put(int key, int value) { d.put(key, value); }\n}',
      cpp: 'class LRUCache {\n    int c; list<pair<int,int>> l; unordered_map<int, list<pair<int,int>>::iterator> m;\npublic:\n    LRUCache(int capacity) : c(capacity) {}\n    int get(int key) { auto it = m.find(key); if (it == m.end()) return -1; l.splice(l.begin(), l, it->second); return it->second->second; }\n    void put(int key, int value) { if (get(key) != -1) { m[key]->second = value; return; } l.emplace_front(key, value); m[key] = l.begin(); if ((int)l.size() > c) { m.erase(l.back().first); l.pop_back(); } }\n};',
      go: 'package main\n\ntype LRUCache struct {\n    c int\n    k []int\n    d map[int]int\n}\n\nfunc Constructor(capacity int) LRUCache { return LRUCache{c: capacity, d: map[int]int{}} }\nfunc (this *LRUCache) touch(key int) { for i, x := range this.k { if x == key { this.k = append(this.k[:i], this.k[i+1:]...); break } }; this.k = append(this.k, key) }\nfunc (this *LRUCache) Get(key int) int { if v, ok := this.d[key]; ok { this.touch(key); return v }; return -1 }\nfunc (this *LRUCache) Put(key int, value int) { this.d[key] = value; this.touch(key); if len(this.k) > this.c { delete(this.d, this.k[0]); this.k = this.k[1:] } }',
    },
  },
  {
    slug: 'number-of-islands', input: '4 5\n11110\n11010\n11000\n00000', expected: '1',
    solutions: {
      java: 'class Solution {\n    public int numIslands(char[][] g) { int n = 0; for (int i = 0; i < g.length; i++) for (int j = 0; j < g[0].length; j++) if (g[i][j] == \'1\') { n++; sink(g, i, j); } return n; }\n    private void sink(char[][] g, int i, int j) { if (i < 0 || j < 0 || i >= g.length || j >= g[0].length || g[i][j] != \'1\') return; g[i][j] = \'0\'; sink(g, i + 1, j); sink(g, i - 1, j); sink(g, i, j + 1); sink(g, i, j - 1); }\n}',
      cpp: 'class Solution {\npublic:\n    int numIslands(vector<vector<char>>& g) { int n = 0; for (int i = 0; i < (int)g.size(); i++) for (int j = 0; j < (int)g[0].size(); j++) if (g[i][j] == \'1\') { n++; sink(g, i, j); } return n; }\n    void sink(vector<vector<char>>& g, int i, int j) { if (i < 0 || j < 0 || i >= (int)g.size() || j >= (int)g[0].size() || g[i][j] != \'1\') return; g[i][j] = \'0\'; sink(g, i + 1, j); sink(g, i - 1, j); sink(g, i, j + 1); sink(g, i, j - 1); }\n};',
    },
  },
  {
    slug: 'valid-parentheses', input: 's = "()[]{}"', expected: 'true',
    solutions: { java: 'class Solution {\n    public boolean isValid(String s) { while (s.contains("()") || s.contains("[]") || s.contains("{}")) s = s.replace("()", "").replace("[]", "").replace("{}", ""); return s.isEmpty(); }\n}' },
  },
  {
    // Programs that manage their own input must keep working exactly as written.
    slug: 'two-sum', input: '3 4', expected: '7',
    solutions: {
      python: 'a, b = map(int, input().split())\nprint(a + b)',
      java: 'import java.util.*;\npublic class Main { public static void main(String[] a) { Scanner s = new Scanner(System.in); System.out.println(s.nextInt() + s.nextInt()); } }',
      go: 'package main\nimport "fmt"\nfunc main() { var a, b int; fmt.Scan(&a, &b); fmt.Println(a + b) }',
    },
  },
  {
    // The solution's name must not clash with the driver's own helpers.
    slug: 'zigzag-conversion', input: 's = "CODEREVIEW", numRows = 1', expected: '"W"',
    solutions: { javascript: 'var convert = function (s, numRows) { return s[s.length - 1]; };' },
  },
  {
    slug: 'binary-search-tree-iterator', input: '["BSTIterator","next","next","hasNext"]\n[[[2,1]],[],[],[]]', expected: '[null,1,2,false]',
    solutions: {
      python: `class BSTIterator:
    def __init__(self, root: Optional[TreeNode]):
        self.values = []
        def walk(node):
            if node: walk(node.left); self.values.append(node.val); walk(node.right)
        walk(root)
    def next(self) -> int:
        return self.values.pop(0)
    def hasNext(self) -> bool:
        return bool(self.values)`,
      javascript: `class BSTIterator {
  constructor(root) { this.values = []; const walk = (node) => { if (node) { walk(node.left); this.values.push(node.val); walk(node.right); } }; walk(root); }
  next() { return this.values.shift(); }
  hasNext() { return this.values.length > 0; }
}`,
    },
  },
];

async function testSolutions(): Promise<number> {
  let failed = 0;
  const jobs = CASES.flatMap((testCase) => Object.entries(testCase.solutions).map(([language, code]) => ({ testCase, language, code })));
  const total = jobs.length;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { testCase, language, code } = job;
      const result = await executeCode(language, code, testCase.input, testCase.slug);
      const passed = result.verdict === 'Accepted' && outputsEquivalent(result.stdout, testCase.expected, { slug: testCase.slug, statement: '' }, testCase.input);
      if (!passed) {
        failed += 1;
        console.error(`FAIL ${testCase.slug} (${language}): ${result.verdict} ${JSON.stringify(result.stdout)} ${result.stderr.slice(0, 500)}`);
      }
    }
  }));

  // Questions with several right answers: [slug, known answer, another right answer, wrong answer].
  const several = [
    ['beautiful-arrangement-ii', '[1,5,4,3,2]', '[5,1,2,3,4]', '[1,2,3,4,5]'],
    ['wiggle-sort-ii', '[3,7,2,4]', '[2,4,3,7]', '[2,3,4,7]'],
    ['gray-code', '[0,1,3,2]', '[0,2,3,1]', '[0,1,2,3]'],
    ['convert-sorted-array-to-binary-search-tree', '[2,1,3,null,null,null,4]', '[3,2,4,1]', '[1,null,2,null,3,null,4]'],
    ['reorganize-string', '"eaete"', '"eteae"', '"eeate"'],
    ['reorganize-string', '"abab"', 'baba', 'abba'],
    ['cracking-the-safe', '"01100"', '"00110"', '"01010"'],
    ['split-linked-list-in-parts', '[[6],[3],[]]', '[[6],[3],null]', '[[6,3],[],[]]'],
  ];
  for (const [slug, known, right, bad] of several) {
    const accepts = (answer: string) => outputsEquivalent(answer, known, { slug, statement: '' });
    if (!accepts(known) || !accepts(right) || accepts(bad)) { failed += 1; console.error(`FAIL several right answers: ${slug}`); }
  }

  const wrong = await executeCode('python', 'class Solution:\n    def twoSum(self, nums, target):\n        return [9, 9]', CASES[0].input, 'two-sum');
  if (outputsEquivalent(wrong.stdout, CASES[0].expected)) { failed += 1; console.error('FAIL wrong answer was accepted'); }
  const crash = await executeCode('python', 'class Solution:\n    def twoSum(self, nums, target):\n        return nums[99]', CASES[0].input, 'two-sum');
  if (crash.verdict !== 'Runtime Error' || !/line 3, in twoSum/.test(crash.stderr)) { failed += 1; console.error(`FAIL Python error should point at the user's line 3: ${crash.stderr}`); }
  console.log(`Judge harness: ${total + several.length + 2 - failed}/${total + several.length + 2} checks passed`);
  return failed;
}

async function testTemplates(): Promise<number> {
  const dataset = JSON.parse(fs.readFileSync(path.join(__dirname, '../prisma/seedData/leetcode400.json'), 'utf8')) as Array<{
    slug: string; testCases: Array<{ input: string }>; codeTemplates: Record<string, string>;
  }>;
  let failed = 0;
  const languages = (process.argv.find((arg) => arg.startsWith('--lang='))?.slice(7) ?? 'java,cpp,go,python,javascript').split(',');
  for (const language of languages) {
    const shapes = new Map<string, { slug: string; code: string; input: string }>();
    for (const problem of dataset) {
      const code = problem.codeTemplates[language];
      const name = code.match(/(\w+)\s*\(/)?.[1] ?? '';
      if (problem.testCases[0]) shapes.set(code.replaceAll(name, 'f'), { slug: problem.slug, code, input: problem.testCases[0].input });
    }
    const jobs = [...shapes.values()];
    const total = jobs.length;
    let bad = 0;
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const result = await executeCode(language, job.code, job.input, job.slug);
        // A starter that returns nothing is told so where the answer has to be a node.
        const told = /No (copy|node|tree|NestedInteger) was returned\./.test(result.stderr);
        if (!told && (result.verdict !== 'Accepted' || !result.stdout)) {
          bad += 1;
          console.error(`FAIL ${job.slug} (${language}): ${result.verdict} ${result.stderr.slice(0, 400)}`);
        }
      }
    }));
    failed += bad;
    console.log(`${language}: ${total - bad}/${total} distinct starter templates compile and run`);
  }
  return failed;
}

(process.argv.includes('--templates') ? testTemplates() : testSolutions())
  .then((failed) => { if (failed > 0) process.exitCode = 1; });
