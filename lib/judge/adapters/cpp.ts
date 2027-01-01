import type { AdapterCode, AdapterKey } from './index';

/** Everything is written with std::, because a solution may not open the namespace. */
const NARY = `class Node {
public:
    int val;
    std::vector<Node*> children;
    Node() : val(0) {}
    Node(int _val) : val(_val) {}
    Node(int _val, std::vector<Node*> _children) : val(_val), children(_children) {}
};
`;
const QUAD = `class Node {
public:
    bool val;
    bool isLeaf;
    Node* topLeft;
    Node* topRight;
    Node* bottomLeft;
    Node* bottomRight;
    Node() : Node(false, false) {}
    Node(bool _val, bool _isLeaf) : Node(_val, _isLeaf, nullptr, nullptr, nullptr, nullptr) {}
    Node(bool _val, bool _isLeaf, Node* _topLeft, Node* _topRight, Node* _bottomLeft, Node* _bottomRight)
        : val(_val), isLeaf(_isLeaf), topLeft(_topLeft), topRight(_topRight), bottomLeft(_bottomLeft), bottomRight(_bottomRight) {}
};
`;
const FAIL = 'static void __cf_stop(const std::string& message) { std::cerr << message << std::endl; std::exit(1); }\n';
const QUAD_SHOW = `
${FAIL}static std::vector<std::vector<int>> __cf_show_quad(Node* root) {
    std::vector<std::vector<int>> rows; std::vector<Node*> queue{root};
    if (!root) __cf_stop("No tree was returned.");
    for (size_t i = 0; i < queue.size(); i++) {
        Node* node = queue[i];
        if (!node) __cf_stop("A node that is not a leaf needs four children.");
        if (node->isLeaf) { rows.push_back({1, node->val ? 1 : 0}); continue; }
        rows.push_back({0, 1}); for (Node* child : {node->topLeft, node->topRight, node->bottomLeft, node->bottomRight}) queue.push_back(child);
    }
    return rows;
}
`;
const NESTED = `class NestedInteger {
    bool single = false;
    int value = 0;
    std::vector<NestedInteger> list;
public:
    NestedInteger() {}
    NestedInteger(int _value) : single(true), value(_value) {}
    bool isInteger() const { return single; }
    int getInteger() const { return value; }
    void setInteger(int _value) { single = true; value = _value; }
    void add(const NestedInteger& elem) { single = false; list.push_back(elem); }
    std::vector<NestedInteger>& getList() { return list; }
    const std::vector<NestedInteger>& getList() const { return list; }
};
`;
const LINK = `
${FAIL}static std::vector<ListNode*> __cf_link(const std::vector<int>& vals) {
    std::vector<ListNode*> nodes; for (int val : vals) { nodes.push_back(new ListNode(val)); nodes.back()->next = nullptr; }
    for (size_t i = 1; i < nodes.size(); i++) nodes[i - 1]->next = nodes[i];
    return nodes;
}
static int __cf_position(const std::vector<ListNode*>& nodes, ListNode* found, const char* message) {
    if (!found) return -1;
    for (size_t i = 0; i < nodes.size(); i++) if (nodes[i] == found) return static_cast<int>(i);
    __cf_stop(message); return -1;
}
`;

const NESTED_NOTE = 'NestedInteger is already defined and holds either one integer or a list.\nisInteger(), getInteger() and getList() read it.\nNestedInteger() is an empty list, NestedInteger(5) holds 5, and add(elem) appends to the list.';

export const CPP_ADAPTERS: Record<AdapterKey, AdapterCode> = {
  'next-pointers': {
    definition: { name: 'Node', code: `class Node {
public:
    int val;
    Node* left;
    Node* right;
    Node* next;
    Node() : Node(0) {}
    Node(int _val) : Node(_val, nullptr, nullptr, nullptr) {}
    Node(int _val, Node* _left, Node* _right, Node* _next) : val(_val), left(_left), right(_right), next(_next) {}
};
` },
    glue: `
${FAIL}class __CfGlue {
public:
    std::vector<std::vector<int>> solve(std::vector<int> vals, std::vector<int> left, std::vector<int> right) {
        std::vector<Node*> nodes; for (int val : vals) nodes.push_back(new Node(val));
        for (size_t i = 0; i < nodes.size(); i++) { if (left[i] >= 0) nodes[i]->left = nodes[left[i]]; if (right[i] >= 0) nodes[i]->right = nodes[right[i]]; }
        std::vector<std::vector<int>> rows; size_t seen = 0;
        for (Node* start = __USER__(nodes.empty() ? nullptr : nodes[0]); start;) {
            std::vector<int> row; Node* below = nullptr;
            for (Node* node = start; node; node = node->next) {
                if (++seen > nodes.size()) __cf_stop("The next pointers lead in a circle.");
                row.push_back(node->val); if (!below) below = node->left ? node->left : node->right;
            }
            rows.push_back(row); start = below;
        }
        return rows;
    }
};
`,
  },
  'clone-graph': {
    definition: { name: 'Node', code: `class Node {
public:
    int val;
    std::vector<Node*> neighbors;
    Node() : val(0) {}
    Node(int _val) : val(_val) {}
    Node(int _val, std::vector<Node*> _neighbors) : val(_val), neighbors(_neighbors) {}
};
` },
    glue: `
${FAIL}class __CfGlue {
public:
    std::vector<std::vector<int>> solve(std::vector<std::vector<int>> adjacent) {
        int n = static_cast<int>(adjacent.size()); std::vector<Node*> nodes;
        for (int i = 0; i < n; i++) nodes.push_back(new Node(i + 1));
        for (int i = 0; i < n; i++) for (int other : adjacent[i]) nodes[i]->neighbors.push_back(nodes[other - 1]);
        Node* copy = __USER__(n ? nodes[0] : nullptr);
        std::vector<std::vector<int>> rows(n); std::set<Node*> originals(nodes.begin(), nodes.end()), seen; std::vector<Node*> queue; if (copy) queue.push_back(copy);
        for (size_t i = 0; i < queue.size(); i++) {
            Node* node = queue[i];
            if (!seen.insert(node).second) continue;
            if (originals.count(node)) __cf_stop("The copy contains a node of the original graph.");
            if (node->val < 1 || node->val > n) __cf_stop("The copy contains a value that is not in the graph.");
            std::vector<int> row; for (Node* other : node->neighbors) { row.push_back(other->val); queue.push_back(other); }
            std::sort(row.begin(), row.end()); rows[node->val - 1] = row;
        }
        if (n && !copy) __cf_stop("No copy was returned.");
        if (static_cast<int>(seen.size()) != n) __cf_stop("The copy has " + std::to_string(seen.size()) + " nodes, but the graph has " + std::to_string(n) + ".");
        return rows;
    }
};
`,
  },
  'random-list': {
    definition: { name: 'Node', code: `class Node {
public:
    int val;
    Node* next;
    Node* random;
    Node(int _val) : val(_val), next(nullptr), random(nullptr) {}
};
` },
    glue: `
${FAIL}struct __CfLink { int val; int at; };
static std::ostream& operator<<(std::ostream& out, const __CfLink& link) { out << '[' << link.val << ','; if (link.at < 0) out << "null"; else out << link.at; return out << ']'; }
class __CfGlue {
public:
    std::vector<__CfLink> solve(std::vector<int> vals, std::vector<int> links) {
        std::vector<Node*> nodes; for (int val : vals) nodes.push_back(new Node(val));
        for (size_t i = 0; i < nodes.size(); i++) { nodes[i]->next = i + 1 < nodes.size() ? nodes[i + 1] : nullptr; nodes[i]->random = links[i] >= 0 ? nodes[links[i]] : nullptr; }
        std::set<Node*> originals(nodes.begin(), nodes.end()); std::map<Node*, int> index; std::vector<Node*> order;
        for (Node* node = __USER__(nodes.empty() ? nullptr : nodes[0]); node && !index.count(node); node = node->next) {
            if (originals.count(node)) __cf_stop("The copy contains a node of the original list.");
            index[node] = static_cast<int>(order.size()); order.push_back(node);
        }
        std::vector<__CfLink> out;
        for (Node* node : order) {
            if (node->random && !index.count(node->random)) __cf_stop("A random pointer leads out of the copied list.");
            out.push_back({node->val, node->random ? index[node->random] : -1});
        }
        return out;
    }
};
`,
  },
  'cycle-start': {
    glue: `${LINK}
class __CfGlue {
public:
    int solve(std::vector<int> vals, int pos) {
        std::vector<ListNode*> nodes = __cf_link(vals);
        if (!nodes.empty() && pos >= 0) nodes.back()->next = nodes[pos];
        return __cf_position(nodes, __USER__(nodes.empty() ? nullptr : nodes[0]), "The returned node is not in the list.");
    }
};
`,
  },
  intersection: {
    glue: `${LINK}
class __CfGlue {
public:
    int solve(std::vector<int> a, std::vector<int> b, int shared) {
        b.resize(b.size() - shared);
        std::vector<ListNode*> first = __cf_link(a), second = __cf_link(b); ListNode* tail = shared ? first[a.size() - shared] : nullptr;
        if (!second.empty()) second.back()->next = tail;
        return __cf_position(first, __USER__(first[0], second.empty() ? tail : second[0]), "The returned node is not in list A.");
    }
};
`,
  },
  'tree-ancestor': {
    glue: `
${FAIL}class __CfGlue {
public:
    int solve(TreeNode* root, int p, int q) {
        TreeNode *first = nullptr, *second = nullptr; std::vector<TreeNode*> queue{root};
        for (size_t i = 0; i < queue.size(); i++) {
            TreeNode* node = queue[i]; if (!node) continue;
            if (node->val == p) first = node; if (node->val == q) second = node;
            queue.push_back(node->left); queue.push_back(node->right);
        }
        TreeNode* found = __USER__(root, first, second);
        if (!found) __cf_stop("No node was returned.");
        return found->val;
    }
};
`,
  },
  'delete-node': {
    glue: `
class __CfGlue {
public:
    ListNode* solve(ListNode* head, int value) {
        ListNode* node = head;
        while (node && node->val != value) node = node->next;
        __USER__(node);
        return head;
    }
};
`,
  },
  'bad-version': {
    definition: { name: 'isBadVersion', note: 'isBadVersion(version) is already defined and returns true or false.', code: 'static int __cf_secret = 0;\nbool isBadVersion(int version) { return version >= __cf_secret; }\n' },
    glue: `
class __CfGlue {
public:
    int solve(int n, int bad) { __cf_secret = bad; return __USER__(n); }
};
`,
  },
  'guess-number': {
    definition: { name: 'guess', note: 'guess(num) is already defined. It returns 0 if num is right, -1 if num is too large and 1 if num is too small.', code: 'static int __cf_secret = 0;\nint guess(int num) { return (__cf_secret > num) - (__cf_secret < num); }\n' },
    glue: `
class __CfGlue {
public:
    int solve(int n, int pick) { __cf_secret = pick; return __USER__(n); }
};
`,
  },
  'peeking-iterator': {
    definition: { name: 'Iterator', note: 'Iterator is already defined. It has next() and hasNext().', code: `class Iterator {
    std::vector<int> __cf_items;
    size_t __cf_at;
public:
    Iterator(const std::vector<int>& items) : __cf_items(items), __cf_at(0) {}
    int next() { return __cf_items[__cf_at++]; }
    bool hasNext() const { return __cf_at < __cf_items.size(); }
};
` },
    glue: `
class __CfGlue {
    PeekingIterator it;
public:
    __CfGlue(std::vector<int>& nums) : it(nums) {}
    int peek() { return it.peek(); }
    int next() { return it.next(); }
    bool hasNext() { return it.hasNext(); }
};
`,
  },
  'tree-codec': {
    glue: `
class __CfGlue {
public:
    TreeNode* solve(TreeNode* root) { __CODEC__ first, second; std::string data = first.serialize(root); return second.deserialize(data); }
};
`,
  },
  'url-codec': {
    glue: `
class __CfGlue {
public:
    std::string solve(std::string url) { __CODEC__ codec; std::string shorter = codec.encode(url); return codec.decode(shorter); }
};
`,
  },
  'nested-iterator': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: `
class __CfGlue {
    size_t at = 0;
    NestedInteger read(const std::string& s) {
        if (s[at] != '[') { size_t used = 0; int value = std::stoi(s.substr(at), &used); at += used; return NestedInteger(value); }
        NestedInteger made; at++;
        while (s[at] != ']') { made.add(read(s)); if (s[at] == ',') at++; }
        at++; return made;
    }
public:
    std::vector<int> solve(std::string text) {
        std::vector<NestedInteger> list = read(text).getList(); NestedIterator it(list); std::vector<int> out;
        while (it.hasNext()) out.push_back(it.next());
        return out;
    }
};
`,
  },
  'nested-parser': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: `
struct __CfText { std::string text; };
static std::ostream& operator<<(std::ostream& out, const __CfText& value) { return out << value.text; }
class __CfGlue {
    std::string plain(const NestedInteger& value) {
        if (value.isInteger()) return std::to_string(value.getInteger());
        std::string out = "["; for (const auto& item : value.getList()) { if (out.size() > 1) out += ','; out += plain(item); } return out + "]";
    }
public:
    __CfText solve(std::string text) { return {plain(__USER__(text))}; }
};
`,
  },
  rand10: {
    definition: { name: 'rand7', note: 'rand7() is already defined and returns a random integer from 1 to 7.', code: 'int rand7() { static std::mt19937 engine{std::random_device{}()}; return std::uniform_int_distribution<int>(1, 7)(engine); }\n' },
    glue: `
class __CfGlue {
public:
    std::vector<int> solve(int n) { std::vector<int> out; for (int i = 0; i < n; i++) out.push_back(__USER__()); return out; }
};
`,
  },
  'quad-build': {
    definition: { name: 'Node', code: QUAD },
    glue: `${QUAD_SHOW}
class __CfGlue {
public:
    std::vector<std::vector<int>> solve(std::vector<std::vector<int>> grid) { return __cf_show_quad(__USER__(grid)); }
};
`,
  },
  'quad-or': {
    definition: { name: 'Node', code: QUAD },
    glue: `${QUAD_SHOW}
class __CfGlue {
    Node* read(const std::vector<std::vector<int>>& rows) {
        std::vector<Node*> nodes; size_t at = 1;
        for (const auto& row : rows) nodes.push_back(new Node(row[1] == 1, row[0] == 1));
        for (Node* node : nodes) if (!node->isLeaf) { node->topLeft = nodes[at++]; node->topRight = nodes[at++]; node->bottomLeft = nodes[at++]; node->bottomRight = nodes[at++]; }
        return nodes[0];
    }
public:
    std::vector<std::vector<int>> solve(std::vector<std::vector<int>> a, std::vector<std::vector<int>> b) { return __cf_show_quad(__USER__(read(a), read(b))); }
};
`,
  },
  nary: {
    definition: { name: 'Node', code: NARY },
    glue: `
class __CfGlue {
public:
    auto solve(std::vector<int> vals, std::vector<int> parents) {
        std::vector<Node*> nodes;
        for (size_t i = 0; i < vals.size(); i++) { nodes.push_back(new Node(vals[i], std::vector<Node*>())); if (parents[i] >= 0) nodes[parents[i]]->children.push_back(nodes[i]); }
        return __USER__(nodes.empty() ? nullptr : nodes[0]);
    }
};
`,
  },
  multilevel: {
    definition: { name: 'Node', code: `class Node {
public:
    int val;
    Node* prev;
    Node* next;
    Node* child;
    Node(int _val = 0) : val(_val), prev(nullptr), next(nullptr), child(nullptr) {}
};
` },
    glue: `
${FAIL}class __CfGlue {
public:
    std::vector<int> solve(std::vector<int> vals, std::vector<int> after, std::vector<int> child) {
        std::vector<Node*> nodes; for (int val : vals) { nodes.push_back(new Node()); nodes.back()->val = val; }
        for (size_t i = 0; i < nodes.size(); i++) { if (after[i] >= 0) { nodes[i]->next = nodes[after[i]]; nodes[after[i]]->prev = nodes[i]; } if (child[i] >= 0) nodes[i]->child = nodes[child[i]]; }
        std::vector<int> out; Node* before = nullptr;
        for (Node* node = __USER__(nodes.empty() ? nullptr : nodes[0]); node; node = node->next) {
            if (out.size() == nodes.size()) __cf_stop("The returned list has too many nodes.");
            if (node->child) __cf_stop("Node " + std::to_string(node->val) + " still has a child.");
            if (node->prev != before) __cf_stop("The prev link of node " + std::to_string(node->val) + " is wrong.");
            out.push_back(node->val); before = node;
        }
        return out;
    }
};
`,
  },
  employee: {
    definition: { name: 'Employee', code: `class Employee {
public:
    int id;
    int importance;
    std::vector<int> subordinates;
};
` },
    glue: `
class __CfGlue {
public:
    int solve(std::vector<int> ids, std::vector<int> importance, std::vector<std::vector<int>> subordinates, int id) {
        std::vector<Employee*> employees;
        for (size_t i = 0; i < ids.size(); i++) { Employee* made = new Employee(); made->id = ids[i]; made->importance = importance[i]; made->subordinates = subordinates[i]; employees.push_back(made); }
        return __USER__(employees, id);
    }
};
`,
  },
};
