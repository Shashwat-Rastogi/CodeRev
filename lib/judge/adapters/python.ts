import type { AdapterCode, AdapterKey } from './index';

const NARY = String.raw`class Node:
    def __init__(self, val=None, children=None):
        self.val = val
        self.children = children if children is not None else []
`;
const QUAD = String.raw`class Node:
    def __init__(self, val=False, isLeaf=False, topLeft=None, topRight=None, bottomLeft=None, bottomRight=None):
        self.val = val
        self.isLeaf = isLeaf
        self.topLeft = topLeft
        self.topRight = topRight
        self.bottomLeft = bottomLeft
        self.bottomRight = bottomRight
`;
const QUAD_SHOW = String.raw`
    def show(self, root):
        if root is None: raise Exception('No tree was returned.')
        rows = []; queue = [root]
        for node in queue:
            if node is None: raise Exception('A node that is not a leaf needs four children.')
            rows.append([1, 1 if node.val else 0] if node.isLeaf else [0, 1])
            if not node.isLeaf: queue.extend([node.topLeft, node.topRight, node.bottomLeft, node.bottomRight])
        return rows
`;
const NESTED = String.raw`class NestedInteger:
    def __init__(self, value=None):
        self._value = value
        self._list = []

    def isInteger(self):
        return self._value is not None

    def getInteger(self):
        return self._value

    def setInteger(self, value):
        self._value = value

    def add(self, elem):
        self._value = None
        self._list.append(elem)

    def getList(self):
        return self._list
`;

const NESTED_NOTE = 'NestedInteger is already defined and holds either one integer or a list.\nisInteger(), getInteger() and getList() read it.\nNestedInteger() is an empty list, NestedInteger(5) holds 5, and add(elem) appends to the list.';

export const PYTHON_ADAPTERS: Record<AdapterKey, AdapterCode> = {
  'next-pointers': {
    definition: { name: 'Node', code: String.raw`class Node:
    def __init__(self, val=0, left=None, right=None, next=None):
        self.val = val
        self.left = left
        self.right = right
        self.next = next
` },
    glue: String.raw`
class __CfGlue:
    def solve(self, vals, left, right):
        nodes = [Node(val) for val in vals]
        for i, node in enumerate(nodes):
            if left[i] >= 0: node.left = nodes[left[i]]
            if right[i] >= 0: node.right = nodes[right[i]]
        start = __USER__(nodes[0] if nodes else None); rows = []; seen = 0
        while start:
            row = []; below = None; node = start
            while node:
                seen += 1
                if seen > len(nodes): raise Exception('The next pointers lead in a circle.')
                row.append(node.val); below = below or node.left or node.right; node = node.next
            rows.append(row); start = below
        return rows
`,
  },
  'clone-graph': {
    definition: { name: 'Node', code: String.raw`class Node:
    def __init__(self, val=0, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []
` },
    glue: String.raw`
class __CfGlue:
    def solve(self, adjacent):
        nodes = [Node(i + 1) for i in range(len(adjacent))]
        for node, others in zip(nodes, adjacent): node.neighbors = [nodes[i - 1] for i in others]
        copy = __USER__(nodes[0] if nodes else None)
        rows = [[] for _ in nodes]
        originals = {id(node) for node in nodes}; seen = set(); queue = [copy] if copy else []
        for node in queue:
            if id(node) in seen: continue
            seen.add(id(node))
            if id(node) in originals: raise Exception('The copy contains a node of the original graph.')
            if not 1 <= node.val <= len(nodes): raise Exception('The copy contains a value that is not in the graph.')
            rows[node.val - 1] = sorted(other.val for other in node.neighbors); queue.extend(node.neighbors)
        if nodes and not copy: raise Exception('No copy was returned.')
        if len(seen) != len(nodes): raise Exception('The copy has %d nodes, but the graph has %d.' % (len(seen), len(nodes)))
        return rows
`,
  },
  'random-list': {
    definition: { name: 'Node', code: String.raw`class Node:
    def __init__(self, x=0, next=None, random=None):
        self.val = int(x)
        self.next = next
        self.random = random
` },
    glue: String.raw`
class __CfGlue:
    def solve(self, vals, links):
        nodes = [Node(val) for val in vals]
        for i, node in enumerate(nodes):
            node.next = nodes[i + 1] if i + 1 < len(nodes) else None
            node.random = nodes[links[i]] if links[i] >= 0 else None
        copy = __USER__(nodes[0] if nodes else None)
        originals = {id(node) for node in nodes}; order = []; index = {}
        while copy and id(copy) not in index:
            if id(copy) in originals: raise Exception('The copy contains a node of the original list.')
            index[id(copy)] = len(order); order.append(copy); copy = copy.next
        if any(node.random and id(node.random) not in index for node in order): raise Exception('A random pointer leads out of the copied list.')
        return [[node.val, index[id(node.random)] if node.random else None] for node in order]
`,
  },
  'cycle-start': {
    glue: String.raw`
class __CfGlue:
    def solve(self, vals, pos):
        nodes = [ListNode(val) for val in vals]
        for left, right in zip(nodes, nodes[1:]): left.next = right
        if nodes and pos >= 0: nodes[-1].next = nodes[pos]
        found = __USER__(nodes[0] if nodes else None)
        if found is None: return -1
        for i, node in enumerate(nodes):
            if node is found: return i
        raise Exception('The returned node is not in the list.')
`,
  },
  intersection: {
    glue: String.raw`
class __CfGlue:
    def solve(self, a, b, shared):
        first = [ListNode(val) for val in a]
        second = [ListNode(val) for val in b[:len(b) - shared]] + first[len(a) - shared:]
        for nodes in (first, second):
            for left, right in zip(nodes, nodes[1:]): left.next = right
        found = __USER__(first[0], second[0])
        if found is None: return -1
        for i, node in enumerate(first):
            if node is found: return i
        raise Exception('The returned node is not in list A.')
`,
  },
  'tree-ancestor': {
    glue: String.raw`
class __CfGlue:
    def solve(self, root, p, q):
        queue = [root]; byValue = {}
        for node in queue:
            if node: byValue[node.val] = node; queue += [node.left, node.right]
        found = __USER__(root, byValue[p], byValue[q])
        if found is None: raise Exception('No node was returned.')
        return found.val
`,
  },
  'delete-node': {
    glue: String.raw`
class __CfGlue:
    def solve(self, head, value):
        node = head
        while node and node.val != value: node = node.next
        __USER__(node)
        return head
`,
  },
  'bad-version': {
    definition: { name: 'isBadVersion', note: 'isBadVersion(version) is already defined and returns True or False.', code: 'def isBadVersion(version):\n    return version >= __cf_secret[0]\n' },
    glue: String.raw`
__cf_secret = [0]
class __CfGlue:
    def solve(self, n, bad):
        globals()['__cf_secret'][0] = bad
        return __USER__(n)
`,
  },
  'guess-number': {
    definition: { name: 'guess', note: 'guess(num) is already defined. It returns 0 if num is right, -1 if num is too large and 1 if num is too small.', code: 'def guess(num):\n    return (__cf_secret[0] > num) - (__cf_secret[0] < num)\n' },
    glue: String.raw`
__cf_secret = [0]
class __CfGlue:
    def solve(self, n, pick):
        globals()['__cf_secret'][0] = pick
        return __USER__(n)
`,
  },
  'peeking-iterator': {
    definition: { name: 'Iterator', note: 'Iterator is already defined. It has next() and hasNext().', code: String.raw`class Iterator:
    def __init__(self, nums):
        self._nums = nums
        self._at = 0

    def hasNext(self):
        return self._at < len(self._nums)

    def next(self):
        self._at += 1
        return self._nums[self._at - 1]
` },
    glue: String.raw`
class __CfGlue:
    def __init__(self, nums): self.it = PeekingIterator(Iterator(nums))
    def peek(self): return self.it.peek()
    def next(self): return self.it.next()
    def hasNext(self): return self.it.hasNext()
`,
  },
  'tree-codec': {
    glue: String.raw`
class __CfGlue:
    def solve(self, root):
        data = __CODEC__().serialize(root)
        if data is not None and not isinstance(data, str): raise Exception('serialize has to return a string.')
        return __CODEC__().deserialize(data)
`,
  },
  'url-codec': {
    glue: String.raw`
class __CfGlue:
    def solve(self, url):
        codec = __CODEC__()
        return codec.decode(codec.encode(url))
`,
  },
  'nested-iterator': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: String.raw`
class __CfGlue:
    def build(self, value):
        if isinstance(value, int): return NestedInteger(value)
        made = NestedInteger()
        for item in value: made.add(self.build(item))
        return made
    def solve(self, text):
        import json
        it = NestedIterator([self.build(item) for item in json.loads(text)]); out = []
        while it.hasNext(): out.append(it.next())
        return out
`,
  },
  'nested-parser': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: String.raw`
class __CfGlue:
    def plain(self, value): return value.getInteger() if value.isInteger() else [self.plain(item) for item in value.getList()]
    def solve(self, text):
        made = __USER__(text)
        if made is None: raise Exception('No NestedInteger was returned.')
        return self.plain(made)
`,
  },
  rand10: {
    definition: { name: 'rand7', note: 'rand7() is already defined and returns a random integer from 1 to 7.', code: 'def rand7():\n    import random\n    return random.randint(1, 7)\n' },
    glue: String.raw`
class __CfGlue:
    def solve(self, n): return [__USER__() for _ in range(n)]
`,
  },
  'quad-build': { definition: { name: 'Node', code: QUAD }, glue: `\nclass __CfGlue:${QUAD_SHOW}\n    def solve(self, grid): return self.show(__USER__(grid))\n` },
  'quad-or': {
    definition: { name: 'Node', code: QUAD },
    glue: `\nclass __CfGlue:${QUAD_SHOW}${String.raw`
    def read(self, rows):
        nodes = [Node(val == 1, leaf == 1) for leaf, val in rows]; at = 1
        for node in nodes:
            if not node.isLeaf:
                node.topLeft, node.topRight, node.bottomLeft, node.bottomRight = nodes[at:at + 4]; at += 4
        return nodes[0]
    def solve(self, a, b): return self.show(__USER__(self.read(a), self.read(b)))
`}`,
  },
  nary: {
    definition: { name: 'Node', code: NARY },
    glue: String.raw`
class __CfGlue:
    def solve(self, vals, parents):
        nodes = [Node(val, []) for val in vals]
        for node, parent in zip(nodes, parents):
            if parent >= 0: nodes[parent].children.append(node)
        return __USER__(nodes[0] if nodes else None)
`,
  },
  multilevel: {
    definition: { name: 'Node', code: String.raw`class Node:
    def __init__(self, val=0, prev=None, next=None, child=None):
        self.val = val
        self.prev = prev
        self.next = next
        self.child = child
` },
    glue: String.raw`
class __CfGlue:
    def solve(self, vals, after, child):
        nodes = [Node(val, None, None, None) for val in vals]
        for i, node in enumerate(nodes):
            if after[i] >= 0: node.next = nodes[after[i]]; nodes[after[i]].prev = node
            if child[i] >= 0: node.child = nodes[child[i]]
        node = __USER__(nodes[0] if nodes else None); before = None; out = []
        while node:
            if len(out) == len(nodes): raise Exception('The returned list has too many nodes.')
            if node.child: raise Exception('Node %d still has a child.' % node.val)
            if node.prev is not before: raise Exception('The prev link of node %d is wrong.' % node.val)
            out.append(node.val); before = node; node = node.next
        return out
`,
  },
  employee: {
    definition: { name: 'Employee', code: String.raw`class Employee:
    def __init__(self, id=0, importance=0, subordinates=None):
        self.id = id
        self.importance = importance
        self.subordinates = subordinates if subordinates is not None else []
` },
    glue: String.raw`
class __CfGlue:
    def solve(self, ids, importance, subordinates, id):
        return __USER__([Employee(*fields) for fields in zip(ids, importance, subordinates)], id)
`,
  },
};
