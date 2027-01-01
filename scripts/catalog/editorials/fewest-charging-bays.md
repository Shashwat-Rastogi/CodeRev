### Approach: Priority Queue

We look at the cars in the order of their arrival. For each bay in use we only need to know when it becomes free, and the bay that matters is the one that becomes free first.

So we keep the departure times of all used bays in a priority queue with the smallest time on top. When a car arrives:

- If the smallest departure time is not later than the arrival, that bay is free. We remove the old time.
- Otherwise every bay is still taken, and the car needs a new one.

In both cases we add the departure time of the new car. A bay is never removed without being reused at once, so the size of the queue at the end is the number of bays we had to install.

With $n$ cars, the time complexity is $O(n \times \log n)$ and the space complexity is $O(n)$.

#### Python3

```python
from heapq import heappush, heapreplace


class Solution:
    def fewestBays(self, arrivals: list[int], departures: list[int]) -> int:
        bays = []
        for arrival, departure in sorted(zip(arrivals, departures)):
            if bays and bays[0] <= arrival:
                heapreplace(bays, departure)
            else:
                heappush(bays, departure)
        return len(bays)
```

#### Java

```java
class Solution {
    public int fewestBays(int[] arrivals, int[] departures) {
        int n = arrivals.length;
        int[][] cars = new int[n][];
        for (int i = 0; i < n; i++) {
            cars[i] = new int[] {arrivals[i], departures[i]};
        }
        Arrays.sort(cars, (a, b) -> Integer.compare(a[0], b[0]));
        PriorityQueue<Integer> bays = new PriorityQueue<>();
        for (int[] car : cars) {
            if (!bays.isEmpty() && bays.peek() <= car[0]) {
                bays.poll();
            }
            bays.add(car[1]);
        }
        return bays.size();
    }
}
```

#### C++

```cpp
class Solution {
public:
    int fewestBays(vector<int>& arrivals, vector<int>& departures) {
        vector<pair<int, int>> cars;
        for (size_t i = 0; i < arrivals.size(); i++) {
            cars.push_back({arrivals[i], departures[i]});
        }
        sort(cars.begin(), cars.end());
        priority_queue<int, vector<int>, greater<int>> bays;
        for (auto& [arrival, departure] : cars) {
            if (!bays.empty() && bays.top() <= arrival) {
                bays.pop();
            }
            bays.push(departure);
        }
        return bays.size();
    }
};
```
