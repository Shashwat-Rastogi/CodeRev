### Approach: Compare Both Trees Together

Two trees are the same if their roots match, their left subtrees are the same and their right subtrees are the same. This sentence can be written down directly as a recursive function that looks at one node of each tree at the same time:

- If both nodes are missing, this part matches.
- If only one of them is missing, the shapes differ.
- If the values differ, the trees differ.
- Otherwise we compare the two left children and the two right children.

The check for missing nodes has to come first, because a missing node has no value to read.

Every pair of nodes is visited at most once, so the time complexity is $O(n)$, where $n$ is the number of nodes in the smaller tree. The recursion is as deep as the tree is high, so the space complexity is $O(h)$ with $h$ as the height.

#### Python3

```python
class Solution:
    def isSameTree(self, p: Optional[TreeNode], q: Optional[TreeNode]) -> bool:
        if p is None or q is None:
            return p is q
        return p.val == q.val and self.isSameTree(p.left, q.left) and self.isSameTree(p.right, q.right)
```

#### Java

```java
class Solution {
    public boolean isSameTree(TreeNode p, TreeNode q) {
        if (p == null || q == null) {
            return p == q;
        }
        return p.val == q.val && isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
    }
}
```

#### C++

```cpp
class Solution {
public:
    bool isSameTree(TreeNode* p, TreeNode* q) {
        if (!p || !q) {
            return p == q;
        }
        return p->val == q->val && isSameTree(p->left, q->left) && isSameTree(p->right, q->right);
    }
};
```

#### Go

```go
func isSameTree(p *TreeNode, q *TreeNode) bool {
	if p == nil || q == nil {
		return p == q
	}
	return p.Val == q.Val && isSameTree(p.Left, q.Left) && isSameTree(p.Right, q.Right)
}
```

#### JavaScript

```js
function isSameTree(p, q) {
  if (!p || !q) return p === q;
  return p.val === q.val && isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
}
```
