### Approach: Priority Queue of Size k

To compare distances we do not need square roots. The truck with the smaller `x * x + y * y` is nearer.

Sorting all trucks works, but we only need `k` of them. So we keep the best `k` trucks seen so far in a priority queue that has the worst of them on top. Worst means the largest distance and, for equal distances, the larger position. We add each truck, and if the queue then holds more than `k`, we remove the top.

At the end we take the trucks out from worst to best and reverse the result.

With $n$ trucks, the time complexity is $O(n \times \log k)$ and the space complexity is $O(k)$.

#### Python3

```python
from heapq import heappop, heappush


class Solution:
    def nearestTrucks(self, trucks: list[list[int]], k: int) -> list[int]:
        # Python keeps the smallest entry on top, so both numbers are stored negated.
        best = []
        for i, (x, y) in enumerate(trucks):
            heappush(best, (-(x * x + y * y), -i))
            if len(best) > k:
                heappop(best)
        answer = []
        while best:
            answer.append(-heappop(best)[1])
        return answer[::-1]
```

#### Java

```java
class Solution {
    public int[] nearestTrucks(int[][] trucks, int k) {
        PriorityQueue<int[]> best = new PriorityQueue<>((a, b) -> a[0] != b[0] ? Integer.compare(b[0], a[0]) : Integer.compare(b[1], a[1]));
        for (int i = 0; i < trucks.length; i++) {
            int x = trucks[i][0], y = trucks[i][1];
            best.add(new int[] {x * x + y * y, i});
            if (best.size() > k) {
                best.poll();
            }
        }
        int[] answer = new int[k];
        for (int i = k - 1; i >= 0; i--) {
            answer[i] = best.poll()[1];
        }
        return answer;
    }
}
```

#### C++

```cpp
class Solution {
public:
    vector<int> nearestTrucks(vector<vector<int>>& trucks, int k) {
        priority_queue<pair<int, int>> best;
        for (int i = 0; i < (int) trucks.size(); i++) {
            int x = trucks[i][0], y = trucks[i][1];
            best.push({x * x + y * y, i});
            if ((int) best.size() > k) {
                best.pop();
            }
        }
        vector<int> answer(k);
        for (int i = k - 1; i >= 0; i--) {
            answer[i] = best.top().second;
            best.pop();
        }
        return answer;
    }
};
```
