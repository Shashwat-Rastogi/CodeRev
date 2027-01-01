### Approach: DFS with Entry Times

A road can be closed safely exactly when it is part of a loop. We find the other roads in a single walk through the city.

We number the squares in the order in which the walk enters them. For each square we also compute `low`, the smallest number that can be reached from it or from any square entered after it below it, if one road is allowed that leads back to a square that was entered earlier.

Suppose the walk goes from `a` to a new square `b`. After `b` is finished, there are two cases:

- `low[b] <= number[a]`: something below `b` has another road back to `a` or even further up. The road is part of a loop.
- `low[b] > number[a]`: the road is the only way back, so it must be in the answer.

We must not use the road we just came by as a way back, so we remember its position. The city may have several parts, so we start a walk from every square that has no number yet.

With $m$ roads, the time complexity is $O(n + m)$, plus sorting the answer, and the space complexity is $O(n + m)$.

#### Python3

```python
class Solution:
    def criticalRoads(self, n: int, roads: list[list[int]]) -> list[int]:
        graph = [[] for _ in range(n)]
        for i, (a, b) in enumerate(roads):
            graph[a].append((b, i))
            graph[b].append((a, i))
        number, low = [0] * n, [0] * n
        count = 0
        answer = []

        def walk(a: int, came_by: int) -> None:
            nonlocal count
            count += 1
            number[a] = low[a] = count
            for b, road in graph[a]:
                if road == came_by:
                    continue
                if number[b]:
                    low[a] = min(low[a], number[b])
                else:
                    walk(b, road)
                    low[a] = min(low[a], low[b])
                    if low[b] > number[a]:
                        answer.append(road)

        for square in range(n):
            if not number[square]:
                walk(square, -1)
        return sorted(answer)
```

#### Java

```java
class Solution {
    private List<int[]>[] graph;
    private int[] number, low;
    private int count;
    private List<Integer> answer = new ArrayList<>();

    @SuppressWarnings("unchecked")
    public int[] criticalRoads(int n, int[][] roads) {
        graph = new List[n];
        for (int i = 0; i < n; i++) {
            graph[i] = new ArrayList<>();
        }
        for (int i = 0; i < roads.length; i++) {
            graph[roads[i][0]].add(new int[] {roads[i][1], i});
            graph[roads[i][1]].add(new int[] {roads[i][0], i});
        }
        number = new int[n];
        low = new int[n];
        for (int square = 0; square < n; square++) {
            if (number[square] == 0) {
                walk(square, -1);
            }
        }
        return answer.stream().mapToInt(Integer::intValue).sorted().toArray();
    }

    private void walk(int a, int cameBy) {
        number[a] = low[a] = ++count;
        for (int[] next : graph[a]) {
            int b = next[0], road = next[1];
            if (road == cameBy) {
                continue;
            }
            if (number[b] > 0) {
                low[a] = Math.min(low[a], number[b]);
            } else {
                walk(b, road);
                low[a] = Math.min(low[a], low[b]);
                if (low[b] > number[a]) {
                    answer.add(road);
                }
            }
        }
    }
}
```

#### C++

```cpp
class Solution {
public:
    vector<int> criticalRoads(int n, vector<vector<int>>& roads) {
        vector<vector<pair<int, int>>> graph(n);
        for (int i = 0; i < (int) roads.size(); i++) {
            graph[roads[i][0]].push_back({roads[i][1], i});
            graph[roads[i][1]].push_back({roads[i][0], i});
        }
        vector<int> number(n), low(n), answer;
        int count = 0;
        function<void(int, int)> walk = [&](int a, int cameBy) {
            number[a] = low[a] = ++count;
            for (auto& [b, road] : graph[a]) {
                if (road == cameBy) {
                    continue;
                }
                if (number[b]) {
                    low[a] = min(low[a], number[b]);
                } else {
                    walk(b, road);
                    low[a] = min(low[a], low[b]);
                    if (low[b] > number[a]) {
                        answer.push_back(road);
                    }
                }
            }
        };
        for (int square = 0; square < n; square++) {
            if (!number[square]) {
                walk(square, -1);
            }
        }
        sort(answer.begin(), answer.end());
        return answer;
    }
};
```
