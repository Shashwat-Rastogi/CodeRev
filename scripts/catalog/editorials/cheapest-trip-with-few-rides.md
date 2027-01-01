### Approach: Dynamic Programming by Number of Rides

Let `cost[x]` be the lowest price for reaching town `x` with at most `r` buses. For `r = 0` only `start` can be reached, for 0 coins.

To allow one more bus, we go through all rides. A ride `[a, b, price]` offers to reach `b` for `cost[a] + price`. If this is cheaper than what we had for `b`, we take it.

It is important to read from the old prices and write into a copy. If we changed `cost` directly, a price could be built from several rides in the same round, and the trip would use more buses than we counted.

After `maxRides` rounds, `cost[goal]` is the answer. If it was never reached, the answer is `-1`.

With $m$ rides and $k$ allowed buses, the time complexity is $O(k \times (n + m))$ and the space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def cheapestTrip(self, n: int, rides: list[list[int]], start: int, goal: int, maxRides: int) -> int:
        cost = [float("inf")] * n
        cost[start] = 0
        for _ in range(maxRides):
            after = cost[:]
            for a, b, price in rides:
                after[b] = min(after[b], cost[a] + price)
            cost = after
        return cost[goal] if cost[goal] < float("inf") else -1
```

#### Java

```java
class Solution {
    public int cheapestTrip(int n, int[][] rides, int start, int goal, int maxRides) {
        int unreachable = 1_000_000_000;
        int[] cost = new int[n];
        Arrays.fill(cost, unreachable);
        cost[start] = 0;
        for (int round = 0; round < maxRides; round++) {
            int[] after = cost.clone();
            for (int[] ride : rides) {
                after[ride[1]] = Math.min(after[ride[1]], cost[ride[0]] + ride[2]);
            }
            cost = after;
        }
        return cost[goal] < unreachable ? cost[goal] : -1;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int cheapestTrip(int n, vector<vector<int>>& rides, int start, int goal, int maxRides) {
        const int unreachable = 1000000000;
        vector<int> cost(n, unreachable);
        cost[start] = 0;
        for (int round = 0; round < maxRides; round++) {
            vector<int> after = cost;
            for (auto& ride : rides) {
                after[ride[1]] = min(after[ride[1]], cost[ride[0]] + ride[2]);
            }
            cost = after;
        }
        return cost[goal] < unreachable ? cost[goal] : -1;
    }
};
```
