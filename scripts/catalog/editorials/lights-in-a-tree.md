### Approach: DFS and BFS

The light moves in all directions, but a tree node only knows its children. So we first walk through the tree once and write down the neighbours of every node, its parent and its children.

Now the question is how far the farthest node is from `start`. We spread the light step by step: we begin with the node `start`, and in every minute we go on to all neighbours of the current nodes that are not lit yet. The number of steps until no new node is found is the answer.

For a tree with $n$ nodes, both parts visit each node once. The time complexity is $O(n)$ and the space complexity is $O(n)$.

#### Python3

```python
from collections import defaultdict


class Solution:
    def minutesToLight(self, root: Optional[TreeNode], start: int) -> int:
        neighbours = defaultdict(list)
        waiting = [root]
        while waiting:
            node = waiting.pop()
            for child in (node.left, node.right):
                if child:
                    neighbours[node.val].append(child.val)
                    neighbours[child.val].append(node.val)
                    waiting.append(child)

        lit = {start}
        current = [start]
        minutes = -1
        while current:
            minutes += 1
            following = []
            for value in current:
                for other in neighbours[value]:
                    if other not in lit:
                        lit.add(other)
                        following.append(other)
            current = following
        return minutes
```

#### Java

```java
class Solution {
    private final Map<Integer, List<Integer>> neighbours = new HashMap<>();

    public int minutesToLight(TreeNode root, int start) {
        collect(root, null);
        Set<Integer> lit = new HashSet<>();
        lit.add(start);
        List<Integer> current = List.of(start);
        int minutes = -1;
        while (!current.isEmpty()) {
            minutes++;
            List<Integer> following = new ArrayList<>();
            for (int value : current) {
                for (int other : neighbours.get(value)) {
                    if (lit.add(other)) {
                        following.add(other);
                    }
                }
            }
            current = following;
        }
        return minutes;
    }

    private void collect(TreeNode node, TreeNode parent) {
        if (node == null) {
            return;
        }
        neighbours.put(node.val, new ArrayList<>());
        if (parent != null) {
            neighbours.get(node.val).add(parent.val);
            neighbours.get(parent.val).add(node.val);
        }
        collect(node.left, node);
        collect(node.right, node);
    }
}
```

#### C++

```cpp
class Solution {
    unordered_map<int, vector<int>> neighbours;

    void collect(TreeNode* node, TreeNode* parent) {
        if (!node) {
            return;
        }
        if (parent) {
            neighbours[node->val].push_back(parent->val);
            neighbours[parent->val].push_back(node->val);
        }
        collect(node->left, node);
        collect(node->right, node);
    }

public:
    int minutesToLight(TreeNode* root, int start) {
        collect(root, nullptr);
        unordered_set<int> lit{start};
        vector<int> current{start};
        int minutes = -1;
        while (!current.empty()) {
            minutes++;
            vector<int> following;
            for (int value : current) {
                for (int other : neighbours[value]) {
                    if (lit.insert(other).second) {
                        following.push_back(other);
                    }
                }
            }
            current = following;
        }
        return minutes;
    }
};
```
