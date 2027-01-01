import type { AdapterCode, AdapterKey } from './index';

const NARY = `class Node {
    public int val;
    public List<Node> children;

    public Node() { children = new ArrayList<>(); }
    public Node(int val) { this.val = val; children = new ArrayList<>(); }
    public Node(int val, List<Node> children) { this.val = val; this.children = children; }
}
`;
const QUAD = `class Node {
    public boolean val;
    public boolean isLeaf;
    public Node topLeft;
    public Node topRight;
    public Node bottomLeft;
    public Node bottomRight;

    public Node() {}
    public Node(boolean val, boolean isLeaf) { this.val = val; this.isLeaf = isLeaf; }
    public Node(boolean val, boolean isLeaf, Node topLeft, Node topRight, Node bottomLeft, Node bottomRight) {
        this.val = val; this.isLeaf = isLeaf;
        this.topLeft = topLeft; this.topRight = topRight; this.bottomLeft = bottomLeft; this.bottomRight = bottomRight;
    }
}
`;
const QUAD_SHOW = `
    static int[][] show(Node root) {
        if (root == null) throw new IllegalStateException("No tree was returned.");
        java.util.List<int[]> rows = new java.util.ArrayList<>(); java.util.List<Node> queue = new java.util.ArrayList<>(); queue.add(root);
        for (int i = 0; i < queue.size(); i++) {
            Node node = queue.get(i);
            if (node == null) throw new IllegalStateException("A node that is not a leaf needs four children.");
            rows.add(node.isLeaf ? new int[] {1, node.val ? 1 : 0} : new int[] {0, 1});
            if (!node.isLeaf) { queue.add(node.topLeft); queue.add(node.topRight); queue.add(node.bottomLeft); queue.add(node.bottomRight); }
        }
        return rows.toArray(new int[0][]);
    }
`;
const NESTED = `class NestedInteger {
    private Integer value;
    private final List<NestedInteger> list = new ArrayList<>();

    public NestedInteger() {}
    public NestedInteger(int value) { this.value = value; }
    public boolean isInteger() { return value != null; }
    public Integer getInteger() { return value; }
    public void setInteger(int value) { this.value = value; }
    public void add(NestedInteger elem) { value = null; list.add(elem); }
    public List<NestedInteger> getList() { return list; }
}
`;
const LINK = `
    static ListNode[] link(int[] vals) {
        ListNode[] nodes = new ListNode[vals.length];
        for (int i = 0; i < vals.length; i++) { nodes[i] = new ListNode(vals[i]); if (i > 0) nodes[i - 1].next = nodes[i]; }
        return nodes;
    }
    static int position(ListNode[] nodes, ListNode found, String message) {
        if (found == null) return -1;
        for (int i = 0; i < nodes.length; i++) if (nodes[i] == found) return i;
        throw new IllegalStateException(message);
    }
`;

const NESTED_NOTE = 'NestedInteger is already defined and holds either one integer or a list.\nisInteger(), getInteger() and getList() read it.\nnew NestedInteger() is an empty list, new NestedInteger(5) holds 5, and add(elem) appends to the list.';

export const JAVA_ADAPTERS: Record<AdapterKey, AdapterCode> = {
  'next-pointers': {
    definition: { name: 'Node', code: `class Node {
    public int val;
    public Node left;
    public Node right;
    public Node next;

    public Node() {}
    public Node(int val) { this.val = val; }
    public Node(int val, Node left, Node right, Node next) { this.val = val; this.left = left; this.right = right; this.next = next; }
}
` },
    glue: `
class __CfGlue {
    public Object solve(int[] vals, int[] left, int[] right) {
        Node[] nodes = new Node[vals.length];
        for (int i = 0; i < vals.length; i++) nodes[i] = new Node(vals[i]);
        for (int i = 0; i < vals.length; i++) { if (left[i] >= 0) nodes[i].left = nodes[left[i]]; if (right[i] >= 0) nodes[i].right = nodes[right[i]]; }
        java.util.List<Object> rows = new java.util.ArrayList<>(); int seen = 0;
        for (Node start = __USER__(nodes.length > 0 ? nodes[0] : null); start != null;) {
            java.util.List<Integer> row = new java.util.ArrayList<>(); Node below = null;
            for (Node node = start; node != null; node = node.next) {
                if (++seen > nodes.length) throw new IllegalStateException("The next pointers lead in a circle.");
                row.add(node.val); if (below == null) below = node.left != null ? node.left : node.right;
            }
            rows.add(row); start = below;
        }
        return rows;
    }
}
`,
  },
  'clone-graph': {
    definition: { name: 'Node', code: `class Node {
    public int val;
    public List<Node> neighbors;

    public Node() { neighbors = new ArrayList<>(); }
    public Node(int val) { this.val = val; neighbors = new ArrayList<>(); }
    public Node(int val, ArrayList<Node> neighbors) { this.val = val; this.neighbors = neighbors; }
}
` },
    glue: `
class __CfGlue {
    public Object solve(int[][] adjacent) {
        int n = adjacent.length; Node[] nodes = new Node[n];
        java.util.Set<Node> originals = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>()), seen = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>());
        java.util.List<java.util.List<Integer>> rows = new java.util.ArrayList<>();
        for (int i = 0; i < n; i++) { nodes[i] = new Node(i + 1); originals.add(nodes[i]); rows.add(new java.util.ArrayList<>()); }
        for (int i = 0; i < n; i++) for (int other : adjacent[i]) nodes[i].neighbors.add(nodes[other - 1]);
        Node copy = __USER__(n > 0 ? nodes[0] : null);
        java.util.List<Node> queue = new java.util.ArrayList<>(); if (copy != null) queue.add(copy);
        for (int i = 0; i < queue.size(); i++) {
            Node node = queue.get(i);
            if (!seen.add(node)) continue;
            if (originals.contains(node)) throw new IllegalStateException("The copy contains a node of the original graph.");
            if (node.val < 1 || node.val > n) throw new IllegalStateException("The copy contains a value that is not in the graph.");
            java.util.List<Integer> row = new java.util.ArrayList<>();
            for (Node other : node.neighbors) { row.add(other.val); queue.add(other); }
            java.util.Collections.sort(row); rows.set(node.val - 1, row);
        }
        if (n > 0 && copy == null) throw new IllegalStateException("No copy was returned.");
        if (seen.size() != n) throw new IllegalStateException("The copy has " + seen.size() + " nodes, but the graph has " + n + ".");
        return rows;
    }
}
`,
  },
  'random-list': {
    definition: { name: 'Node', code: `class Node {
    int val;
    Node next;
    Node random;

    public Node(int val) { this.val = val; }
}
` },
    glue: `
class __CfGlue {
    public Object solve(int[] vals, int[] links) {
        Node[] nodes = new Node[vals.length]; java.util.Set<Node> originals = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>());
        for (int i = 0; i < vals.length; i++) { nodes[i] = new Node(vals[i]); originals.add(nodes[i]); if (i > 0) nodes[i - 1].next = nodes[i]; }
        for (int i = 0; i < vals.length; i++) if (links[i] >= 0) nodes[i].random = nodes[links[i]];
        java.util.Map<Node, Integer> index = new java.util.IdentityHashMap<>(); java.util.List<Node> order = new java.util.ArrayList<>();
        for (Node node = __USER__(vals.length > 0 ? nodes[0] : null); node != null && !index.containsKey(node); node = node.next) {
            if (originals.contains(node)) throw new IllegalStateException("The copy contains a node of the original list.");
            index.put(node, order.size()); order.add(node);
        }
        java.util.List<Object> out = new java.util.ArrayList<>();
        for (Node node : order) {
            if (node.random != null && !index.containsKey(node.random)) throw new IllegalStateException("A random pointer leads out of the copied list.");
            out.add(java.util.Arrays.asList(node.val, node.random == null ? null : index.get(node.random)));
        }
        return out;
    }
}
`,
  },
  'cycle-start': {
    glue: `
class __CfGlue {${LINK}
    public Object solve(int[] vals, int pos) {
        ListNode[] nodes = link(vals);
        if (nodes.length > 0 && pos >= 0) nodes[nodes.length - 1].next = nodes[pos];
        return position(nodes, __USER__(nodes.length > 0 ? nodes[0] : null), "The returned node is not in the list.");
    }
}
`,
  },
  intersection: {
    glue: `
class __CfGlue {${LINK}
    public Object solve(int[] a, int[] b, int shared) {
        ListNode[] first = link(a), second = link(java.util.Arrays.copyOf(b, b.length - shared));
        ListNode tail = shared > 0 ? first[a.length - shared] : null;
        if (second.length > 0) second[second.length - 1].next = tail;
        return position(first, __USER__(first[0], second.length > 0 ? second[0] : tail), "The returned node is not in list A.");
    }
}
`,
  },
  'tree-ancestor': {
    glue: `
class __CfGlue {
    public Object solve(TreeNode root, int p, int q) {
        TreeNode first = null, second = null; java.util.List<TreeNode> queue = new java.util.ArrayList<>(); queue.add(root);
        for (int i = 0; i < queue.size(); i++) {
            TreeNode node = queue.get(i); if (node == null) continue;
            if (node.val == p) first = node; if (node.val == q) second = node;
            queue.add(node.left); queue.add(node.right);
        }
        TreeNode found = __USER__(root, first, second);
        if (found == null) throw new IllegalStateException("No node was returned.");
        return found.val;
    }
}
`,
  },
  'delete-node': {
    glue: `
class __CfGlue {
    public Object solve(ListNode head, int value) {
        ListNode node = head;
        while (node != null && node.val != value) node = node.next;
        __USER__(node);
        return head;
    }
}
`,
  },
  'bad-version': {
    definition: { name: 'VersionControl', note: 'isBadVersion(version) comes from VersionControl and returns true or false.', code: 'class VersionControl { static int __cfSecret; public boolean isBadVersion(int version) { return version >= __cfSecret; } }\n' },
    glue: `
class __CfGlue {
    public Object solve(int n, int bad) { VersionControl.__cfSecret = bad; return __USER__(n); }
}
`,
  },
  'guess-number': {
    definition: { name: 'GuessGame', note: 'guess(num) comes from GuessGame. It returns 0 if num is right, -1 if num is too large and 1 if num is too small.', code: 'class GuessGame { static int __cfSecret; public int guess(int num) { return Integer.compare(__cfSecret, num); } }\n' },
    glue: `
class __CfGlue {
    public Object solve(int n, int pick) { GuessGame.__cfSecret = pick; return __USER__(n); }
}
`,
  },
  'peeking-iterator': {
    glue: `
class __CfGlue {
    private final PeekingIterator it;
    public __CfGlue(int[] nums) { java.util.List<Integer> list = new java.util.ArrayList<>(); for (int num : nums) list.add(num); it = new PeekingIterator(list.iterator()); }
    public Object peek() { return it.peek(); }
    public Object next() { return it.next(); }
    public Object hasNext() { return it.hasNext(); }
}
`,
  },
  'tree-codec': {
    glue: `
class __CfGlue {
    public Object solve(TreeNode root) { return new __CODEC__().deserialize(new __CODEC__().serialize(root)); }
}
`,
  },
  'url-codec': {
    glue: `
class __CfGlue {
    public String solve(String url) { __CODEC__ codec = new __CODEC__(); return codec.decode(codec.encode(url)); }
}
`,
  },
  'nested-iterator': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: `
class __CfGlue {
    private int at = 0;
    private NestedInteger read(String s) {
        if (s.charAt(at) != '[') {
            int start = at; while (at < s.length() && ",]".indexOf(s.charAt(at)) < 0) at++;
            return new NestedInteger(Integer.parseInt(s.substring(start, at)));
        }
        NestedInteger made = new NestedInteger(); at++;
        while (s.charAt(at) != ']') { made.add(read(s)); if (s.charAt(at) == ',') at++; }
        at++; return made;
    }
    public Object solve(String text) {
        NestedIterator it = new NestedIterator(read(text).getList()); java.util.List<Object> out = new java.util.ArrayList<>();
        while (it.hasNext()) out.add(it.next());
        return out;
    }
}
`,
  },
  'nested-parser': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: `
class __CfGlue {
    private Object plain(NestedInteger value) {
        if (value.isInteger()) return value.getInteger();
        java.util.List<Object> out = new java.util.ArrayList<>(); for (NestedInteger item : value.getList()) out.add(plain(item)); return out;
    }
    public Object solve(String text) {
        NestedInteger made = __USER__(text);
        if (made == null) throw new IllegalStateException("No NestedInteger was returned.");
        return plain(made);
    }
}
`,
  },
  rand10: {
    definition: { name: 'SolBase', note: 'rand7() comes from SolBase and returns a random integer from 1 to 7.', code: 'class SolBase { private static final java.util.Random __cfRandom = new java.util.Random(); public int rand7() { return __cfRandom.nextInt(7) + 1; } }\n' },
    glue: `
class __CfGlue {
    public Object solve(int n) { int[] out = new int[n]; for (int i = 0; i < n; i++) out[i] = __USER__(); return out; }
}
`,
  },
  'quad-build': { definition: { name: 'Node', code: QUAD }, glue: `\nclass __CfGlue {${QUAD_SHOW}\n    public Object solve(int[][] grid) { return show(__USER__(grid)); }\n}\n` },
  'quad-or': {
    definition: { name: 'Node', code: QUAD },
    glue: `
class __CfGlue {${QUAD_SHOW}
    static Node read(int[][] rows) {
        Node[] nodes = new Node[rows.length]; int at = 1;
        for (int i = 0; i < rows.length; i++) nodes[i] = new Node(rows[i][1] == 1, rows[i][0] == 1, null, null, null, null);
        for (Node node : nodes) if (!node.isLeaf) { node.topLeft = nodes[at++]; node.topRight = nodes[at++]; node.bottomLeft = nodes[at++]; node.bottomRight = nodes[at++]; }
        return nodes[0];
    }
    public Object solve(int[][] a, int[][] b) { return show(__USER__(read(a), read(b))); }
}
`,
  },
  nary: {
    definition: { name: 'Node', code: NARY },
    glue: `
class __CfGlue {
    public Object solve(int[] vals, int[] parents) {
        Node[] nodes = new Node[vals.length];
        for (int i = 0; i < vals.length; i++) { nodes[i] = new Node(vals[i], new java.util.ArrayList<>()); if (parents[i] >= 0) nodes[parents[i]].children.add(nodes[i]); }
        return __USER__(nodes.length > 0 ? nodes[0] : null);
    }
}
`,
  },
  multilevel: {
    definition: { name: 'Node', code: `class Node {
    public int val;
    public Node prev;
    public Node next;
    public Node child;

    public Node() {}
    public Node(int val) { this.val = val; }
}
` },
    glue: `
class __CfGlue {
    public Object solve(int[] vals, int[] after, int[] child) {
        Node[] nodes = new Node[vals.length];
        for (int i = 0; i < vals.length; i++) { nodes[i] = new Node(); nodes[i].val = vals[i]; }
        for (int i = 0; i < vals.length; i++) { if (after[i] >= 0) { nodes[i].next = nodes[after[i]]; nodes[after[i]].prev = nodes[i]; } if (child[i] >= 0) nodes[i].child = nodes[child[i]]; }
        java.util.List<Integer> out = new java.util.ArrayList<>(); Node before = null;
        for (Node node = __USER__(nodes.length > 0 ? nodes[0] : null); node != null; node = node.next) {
            if (out.size() == nodes.length) throw new IllegalStateException("The returned list has too many nodes.");
            if (node.child != null) throw new IllegalStateException("Node " + node.val + " still has a child.");
            if (node.prev != before) throw new IllegalStateException("The prev link of node " + node.val + " is wrong.");
            out.add(node.val); before = node;
        }
        return out;
    }
}
`,
  },
  employee: {
    definition: { name: 'Employee', code: `class Employee {
    public int id;
    public int importance;
    public List<Integer> subordinates;
}
` },
    glue: `
class __CfGlue {
    public Object solve(int[] ids, int[] importance, int[][] subordinates, int id) {
        java.util.List<Employee> employees = new java.util.ArrayList<>();
        for (int i = 0; i < ids.length; i++) {
            Employee made = new Employee(); made.id = ids[i]; made.importance = importance[i]; made.subordinates = new java.util.ArrayList<>();
            for (int other : subordinates[i]) made.subordinates.add(other);
            employees.add(made);
        }
        return __USER__(employees, id);
    }
}
`,
  },
};
