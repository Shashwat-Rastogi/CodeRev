### Approach: Union-Find

We sort the cables by price and look at them from cheap to expensive. A cable is useful only if its two villages cannot reach each other yet. If they can, the cable would close a loop, and everything in that loop is already linked by cables that cost no more.

To answer "can these two reach each other?" quickly, we keep the villages in groups. Each group is a small tree of pointers with one village at the top. Two villages are in the same group if they lead to the same top. Laying a cable joins two groups by pointing one top at the other.

Each useful cable lowers the number of groups by one. We stop as soon as one group is left. If cables run out before that, the answer is `-1`.

With $m$ cables, the time complexity is $O(m \times \log m)$ for the sorting, and the group operations add almost nothing. The space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def cheapestNetwork(self, n: int, cables: list[list[int]]) -> int:
        parent = list(range(n))

        def top(x: int) -> int:
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        total, groups = 0, n
        for a, b, price in sorted(cables, key=lambda cable: cable[2]):
            a, b = top(a), top(b)
            if a != b:
                parent[a] = b
                total += price
                groups -= 1
        return total if groups == 1 else -1
```

#### Java

```java
class Solution {
    private int[] parent;

    public int cheapestNetwork(int n, int[][] cables) {
        parent = new int[n];
        for (int i = 0; i < n; i++) {
            parent[i] = i;
        }
        Arrays.sort(cables, (x, y) -> Integer.compare(x[2], y[2]));
        int total = 0, groups = n;
        for (int[] cable : cables) {
            int a = top(cable[0]), b = top(cable[1]);
            if (a != b) {
                parent[a] = b;
                total += cable[2];
                groups--;
            }
        }
        return groups == 1 ? total : -1;
    }

    private int top(int x) {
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
    int cheapestNetwork(int n, vector<vector<int>>& cables) {
        vector<int> parent(n);
        iota(parent.begin(), parent.end(), 0);
        auto top = [&](int x) {
            while (parent[x] != x) {
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        };
        sort(cables.begin(), cables.end(), [](const auto& x, const auto& y) { return x[2] < y[2]; });
        int total = 0, groups = n;
        for (auto& cable : cables) {
            int a = top(cable[0]), b = top(cable[1]);
            if (a != b) {
                parent[a] = b;
                total += cable[2];
                groups--;
            }
        }
        return groups == 1 ? total : -1;
    }
};
```
