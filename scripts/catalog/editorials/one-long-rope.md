### Approach: Greedy with a Priority Queue

The length of a piece is paid for again every time something that contains it is joined. So short pieces should be joined early and long pieces late. This leads to a simple rule: always join the two shortest pieces that exist at the moment.

The rule is safe. In any plan, the two pieces in the deepest join are paid for most often. If they are not the two shortest ones, swapping the shortest ones into their place cannot make the plan slower.

After a join there is a new piece, which may be short or long compared with the others. A priority queue always gives us the two shortest pieces, and the new one is put back into it.

With $n$ pieces there are $n - 1$ joins, so the time complexity is $O(n \times \log n)$ and the space complexity is $O(n)$.

#### Python3

```python
from heapq import heapify, heappop, heapreplace


class Solution:
    def cheapestJoin(self, ropes: list[int]) -> int:
        ropes = ropes[:]
        heapify(ropes)
        minutes = 0
        while len(ropes) > 1:
            joined = heappop(ropes) + ropes[0]
            heapreplace(ropes, joined)
            minutes += joined
        return minutes
```

#### Java

```java
class Solution {
    public int cheapestJoin(int[] ropes) {
        PriorityQueue<Integer> pieces = new PriorityQueue<>();
        for (int rope : ropes) {
            pieces.add(rope);
        }
        int minutes = 0;
        while (pieces.size() > 1) {
            int joined = pieces.poll() + pieces.poll();
            pieces.add(joined);
            minutes += joined;
        }
        return minutes;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int cheapestJoin(vector<int>& ropes) {
        priority_queue<int, vector<int>, greater<int>> pieces(ropes.begin(), ropes.end());
        int minutes = 0;
        while (pieces.size() > 1) {
            int joined = pieces.top();
            pieces.pop();
            joined += pieces.top();
            pieces.pop();
            pieces.push(joined);
            minutes += joined;
        }
        return minutes;
    }
};
```
