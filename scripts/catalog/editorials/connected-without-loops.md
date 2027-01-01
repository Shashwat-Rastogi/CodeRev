### Approach: Union-Find

Each cable joins two groups of computers, and at the start every computer is a group of its own.

If the two ends of a cable are in different groups, the cable joins them and the number of groups goes down by one. If both ends are already in the same group, there was a way between them before, and the new cable closes a loop. In this case the answer is `false` at once.

If no cable closes a loop, the wiring is accepted when exactly one group is left. Since every cable lowered the number of groups by one, this means that there are exactly `n - 1` cables. We can check this number first and then only have to look for loops.

To find the group of a computer, each one points to another computer of its group, and the last one in this chain stands for the group. Shortening the chains while walking along them keeps this fast.

With $n$ computers, the time complexity is close to $O(n)$ and the space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def isLoopFree(self, n: int, links: list[list[int]]) -> bool:
        if len(links) != n - 1:
            return False
        parent = list(range(n))

        def top(x: int) -> int:
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        for a, b in links:
            a, b = top(a), top(b)
            if a == b:
                return False
            parent[a] = b
        return True
```

#### Java

```java
class Solution {
    public boolean isLoopFree(int n, int[][] links) {
        if (links.length != n - 1) {
            return false;
        }
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) {
            parent[i] = i;
        }
        for (int[] link : links) {
            int a = top(parent, link[0]), b = top(parent, link[1]);
            if (a == b) {
                return false;
            }
            parent[a] = b;
        }
        return true;
    }

    private int top(int[] parent, int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }
}
```

#### C++

```cpp
class Solution {
public:
    bool isLoopFree(int n, vector<vector<int>>& links) {
        if ((int) links.size() != n - 1) {
            return false;
        }
        vector<int> parent(n);
        iota(parent.begin(), parent.end(), 0);
        auto top = [&](int x) {
            while (parent[x] != x) {
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        };
        for (auto& link : links) {
            int a = top(link[0]), b = top(link[1]);
            if (a == b) {
                return false;
            }
            parent[a] = b;
        }
        return true;
    }
};
```
