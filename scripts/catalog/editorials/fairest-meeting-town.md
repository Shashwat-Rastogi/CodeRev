### Approach: All Shortest Paths (Floyd-Warshall)

We need the fastest time between every pair of towns. Let `time[a][b]` be the fastest known way from `a` to `b`. At the start this is the direct road, 0 for a town to itself, and unknown for all other pairs.

Then we allow the towns as stops, one after another. When town `k` becomes available, a way from `a` to `b` can go through it, so we compare `time[a][b]` with `time[a][k] + time[k][b]` and keep the smaller value. After all towns have been allowed, the table holds the fastest times.

The loop over `k` has to be the outer one, because each round builds on the finished table of the previous round.

In the end we take the largest value of each row, which is the longest drive to that town, and return the first row where it is smallest.

The time complexity is $O(n^3)$ and the space complexity is $O(n^2)$.

#### Python3

```python
class Solution:
    def fairestTown(self, n: int, roads: list[list[int]]) -> int:
        time = [[float("inf")] * n for _ in range(n)]
        for town in range(n):
            time[town][town] = 0
        for a, b, minutes in roads:
            time[a][b] = time[b][a] = minutes
        for k in range(n):
            for a in range(n):
                for b in range(n):
                    time[a][b] = min(time[a][b], time[a][k] + time[k][b])
        return min(range(n), key=lambda town: max(time[town]))
```

#### Java

```java
class Solution {
    public int fairestTown(int n, int[][] roads) {
        int[][] time = new int[n][n];
        for (int a = 0; a < n; a++) {
            Arrays.fill(time[a], 1_000_000_000);
            time[a][a] = 0;
        }
        for (int[] road : roads) {
            time[road[0]][road[1]] = road[2];
            time[road[1]][road[0]] = road[2];
        }
        for (int k = 0; k < n; k++) {
            for (int a = 0; a < n; a++) {
                for (int b = 0; b < n; b++) {
                    time[a][b] = Math.min(time[a][b], time[a][k] + time[k][b]);
                }
            }
        }
        int best = 0, shortest = Integer.MAX_VALUE;
        for (int a = 0; a < n; a++) {
            int longest = 0;
            for (int minutes : time[a]) {
                longest = Math.max(longest, minutes);
            }
            if (longest < shortest) {
                shortest = longest;
                best = a;
            }
        }
        return best;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int fairestTown(int n, vector<vector<int>>& roads) {
        vector<vector<int>> time(n, vector<int>(n, 1000000000));
        for (int a = 0; a < n; a++) {
            time[a][a] = 0;
        }
        for (auto& road : roads) {
            time[road[0]][road[1]] = time[road[1]][road[0]] = road[2];
        }
        for (int k = 0; k < n; k++) {
            for (int a = 0; a < n; a++) {
                for (int b = 0; b < n; b++) {
                    time[a][b] = min(time[a][b], time[a][k] + time[k][b]);
                }
            }
        }
        int best = 0, shortest = INT_MAX;
        for (int a = 0; a < n; a++) {
            int longest = *max_element(time[a].begin(), time[a].end());
            if (longest < shortest) {
                shortest = longest;
                best = a;
            }
        }
        return best;
    }
};
```
