### Approach: DFS with Column Numbers

We give the root the column 0. Then a left child has the column of its parent minus 1, and a right child has the column of its parent plus 1.

While walking through the tree we pass the column along and add each value to the sum of its column. The sums are kept in a table from column to sum, because the columns to the left of the root have negative numbers.

Between the leftmost and the rightmost column there is no gap: every step in the tree changes the column by exactly one. So at the end we can read the sums from the smallest column to the largest.

For a tree with $n$ nodes, the time complexity is $O(n)$ when we count from the smallest column to the largest, and the space complexity is $O(n)$.

#### Python3

```python
from collections import defaultdict


class Solution:
    def columnSums(self, root: Optional[TreeNode]) -> list[int]:
        sums = defaultdict(int)

        def walk(node: Optional[TreeNode], column: int) -> None:
            if node:
                sums[column] += node.val
                walk(node.left, column - 1)
                walk(node.right, column + 1)

        walk(root, 0)
        return [sums[column] for column in range(min(sums), max(sums) + 1)]
```

#### Java

```java
class Solution {
    private final TreeMap<Integer, Integer> sums = new TreeMap<>();

    public int[] columnSums(TreeNode root) {
        walk(root, 0);
        int[] answer = new int[sums.size()];
        int i = 0;
        for (int sum : sums.values()) {
            answer[i++] = sum;
        }
        return answer;
    }

    private void walk(TreeNode node, int column) {
        if (node == null) {
            return;
        }
        sums.merge(column, node.val, Integer::sum);
        walk(node.left, column - 1);
        walk(node.right, column + 1);
    }
}
```

#### C++

```cpp
class Solution {
    map<int, int> sums;

    void walk(TreeNode* node, int column) {
        if (!node) {
            return;
        }
        sums[column] += node->val;
        walk(node->left, column - 1);
        walk(node->right, column + 1);
    }

public:
    vector<int> columnSums(TreeNode* root) {
        walk(root, 0);
        vector<int> answer;
        for (auto& [column, sum] : sums) {
            answer.push_back(sum);
        }
        return answer;
    }
};
```
