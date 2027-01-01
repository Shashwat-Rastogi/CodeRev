### Approach: Dynamic Programming with Binary Search

We sort the requests by their end. Let `best[i]` be the most coins that can be earned with the first `i` of them, so `best[0] = 0`.

For the next request there are two choices:

- Decline it. Then the result is the same as without it, `best[i]`.
- Accept it. Then all earlier accepted requests must have ended by its start. Because of the sorting, these are the first `j` requests for some `j`, and the result is `best[j] + pay`.

We find `j` with a binary search for the number of ends that are not later than the start. The larger of both values is `best[i + 1]`, and the last entry is the answer.

With $n$ requests, the time complexity is $O(n \times \log n)$ and the space complexity is $O(n)$.

#### Python3

```python
from bisect import bisect_right


class Solution:
    def bestPay(self, starts: list[int], ends: list[int], pay: list[int]) -> int:
        requests = sorted(zip(ends, starts, pay))
        sorted_ends = sorted(ends)
        best = [0]
        for i, (_, start, coins) in enumerate(requests):
            j = bisect_right(sorted_ends, start)
            best.append(max(best[i], best[j] + coins))
        return best[-1]
```

#### Java

```java
class Solution {
    public int bestPay(int[] starts, int[] ends, int[] pay) {
        int n = starts.length;
        int[][] requests = new int[n][];
        for (int i = 0; i < n; i++) {
            requests[i] = new int[] {ends[i], starts[i], pay[i]};
        }
        Arrays.sort(requests, (a, b) -> Integer.compare(a[0], b[0]));
        int[] best = new int[n + 1];
        for (int i = 0; i < n; i++) {
            int low = 0, high = i;
            while (low < high) {
                int middle = (low + high) / 2;
                if (requests[middle][0] <= requests[i][1]) {
                    low = middle + 1;
                } else {
                    high = middle;
                }
            }
            best[i + 1] = Math.max(best[i], best[low] + requests[i][2]);
        }
        return best[n];
    }
}
```

#### C++

```cpp
class Solution {
public:
    int bestPay(vector<int>& starts, vector<int>& ends, vector<int>& pay) {
        int n = starts.size();
        vector<array<int, 3>> requests;
        for (int i = 0; i < n; i++) {
            requests.push_back({ends[i], starts[i], pay[i]});
        }
        sort(requests.begin(), requests.end());
        sort(ends.begin(), ends.end());
        vector<int> best(n + 1);
        for (int i = 0; i < n; i++) {
            int j = upper_bound(ends.begin(), ends.end(), requests[i][1]) - ends.begin();
            best[i + 1] = max(best[i], best[j] + requests[i][2]);
        }
        return best[n];
    }
};
```
