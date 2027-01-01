### Approach: Dynamic Programming

Let `best[c]` be the highest number of points in a backpack that may hold `c` kilograms, using only the items seen so far. At first no item has been seen, so all entries are 0.

For a new item with weight `w` and value `v` there are two choices for every `c` that is at least `w`. Leave the item, and `best[c]` stays as it is. Take it, and there are `c - w` kilograms for the earlier items, which gives `best[c - w] + v`. We keep the larger one.

The order matters. We go through `c` from large to small, so that `best[c - w]` does not contain the new item yet. In the other direction an item could be packed twice.

With $n$ items and a capacity of $C$, the time complexity is $O(n \times C)$ and the space complexity is $O(C)$.

#### Python3

```python
class Solution:
    def mostValuable(self, weights: list[int], values: list[int], capacity: int) -> int:
        best = [0] * (capacity + 1)
        for w, v in zip(weights, values):
            for c in range(capacity, w - 1, -1):
                best[c] = max(best[c], best[c - w] + v)
        return best[capacity]
```

#### Java

```java
class Solution {
    public int mostValuable(int[] weights, int[] values, int capacity) {
        int[] best = new int[capacity + 1];
        for (int i = 0; i < weights.length; i++) {
            for (int c = capacity; c >= weights[i]; c--) {
                best[c] = Math.max(best[c], best[c - weights[i]] + values[i]);
            }
        }
        return best[capacity];
    }
}
```

#### C++

```cpp
class Solution {
public:
    int mostValuable(vector<int>& weights, vector<int>& values, int capacity) {
        vector<int> best(capacity + 1);
        for (size_t i = 0; i < weights.size(); i++) {
            for (int c = capacity; c >= weights[i]; c--) {
                best[c] = max(best[c], best[c - weights[i]] + values[i]);
            }
        }
        return best[capacity];
    }
};
```
