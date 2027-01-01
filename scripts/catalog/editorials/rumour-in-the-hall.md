### Approach: BFS from Many Starts

The rumour spreads like a wave. After one minute it has reached all people one step away from somebody who knew it, after two minutes all people two steps away, and so on.

So we put all people who know the rumour at the beginning into a queue together. In each round we take out everybody who is in the queue at that moment and tell their neighbours. A neighbour who hears it for the first time is marked as `2` and joins the queue for the next round.

We count the people who have not heard the rumour yet. As long as this number is above zero and the queue is not empty, another minute passes. If people are left when the queue runs empty, they cannot be reached and the answer is `-1`.

For a hall with $m$ rows and $n$ columns, the time complexity is $O(m \times n)$ and the space complexity is $O(m \times n)$.

#### Python3

```python
from collections import deque


class Solution:
    def minutesToSpread(self, hall: list[list[int]]) -> int:
        m, n = len(hall), len(hall[0])
        queue = deque((r, c) for r in range(m) for c in range(n) if hall[r][c] == 2)
        left = sum(row.count(1) for row in hall)
        minutes = 0
        while left and queue:
            minutes += 1
            for _ in range(len(queue)):
                r, c = queue.popleft()
                for x, y in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                    if 0 <= x < m and 0 <= y < n and hall[x][y] == 1:
                        hall[x][y] = 2
                        left -= 1
                        queue.append((x, y))
        return -1 if left else minutes
```

#### Java

```java
class Solution {
    public int minutesToSpread(int[][] hall) {
        int m = hall.length, n = hall[0].length, left = 0, minutes = 0;
        Deque<int[]> queue = new ArrayDeque<>();
        for (int r = 0; r < m; r++) {
            for (int c = 0; c < n; c++) {
                if (hall[r][c] == 2) {
                    queue.add(new int[] {r, c});
                } else if (hall[r][c] == 1) {
                    left++;
                }
            }
        }
        int[] steps = {1, 0, -1, 0, 1};
        while (left > 0 && !queue.isEmpty()) {
            minutes++;
            for (int i = queue.size(); i > 0; i--) {
                int[] seat = queue.poll();
                for (int d = 0; d < 4; d++) {
                    int x = seat[0] + steps[d], y = seat[1] + steps[d + 1];
                    if (x >= 0 && x < m && y >= 0 && y < n && hall[x][y] == 1) {
                        hall[x][y] = 2;
                        left--;
                        queue.add(new int[] {x, y});
                    }
                }
            }
        }
        return left > 0 ? -1 : minutes;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int minutesToSpread(vector<vector<int>>& hall) {
        int m = hall.size(), n = hall[0].size(), left = 0, minutes = 0;
        queue<pair<int, int>> queue;
        for (int r = 0; r < m; r++) {
            for (int c = 0; c < n; c++) {
                if (hall[r][c] == 2) {
                    queue.push({r, c});
                } else if (hall[r][c] == 1) {
                    left++;
                }
            }
        }
        int steps[] = {1, 0, -1, 0, 1};
        while (left > 0 && !queue.empty()) {
            minutes++;
            for (int i = queue.size(); i > 0; i--) {
                auto [r, c] = queue.front();
                queue.pop();
                for (int d = 0; d < 4; d++) {
                    int x = r + steps[d], y = c + steps[d + 1];
                    if (x >= 0 && x < m && y >= 0 && y < n && hall[x][y] == 1) {
                        hall[x][y] = 2;
                        left--;
                        queue.push({x, y});
                    }
                }
            }
        }
        return left > 0 ? -1 : minutes;
    }
};
```
