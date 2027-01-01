### Approach: Binary Search on the Answer

We first sort the spots. Suppose we ask for a gap of at least `gap` between all stalls. Then it is best to put the first stall on the first spot and every next stall on the first spot that is at least `gap` further. Taking a later spot would only leave less road for the others. Counting the stalls placed this way tells us whether `gap` is possible.

If a gap is possible, every smaller gap is possible as well. So we search for the largest gap that works. We keep a range of gaps and test its middle, rounded up. If it works, we continue with the middle and everything above, otherwise with everything below.

With $n$ spots and a road of length $D$, the time complexity is $O(n \times \log n + n \times \log D)$. Besides sorting, the space complexity is $O(1)$.

#### Python3

```python
class Solution:
    def widestGap(self, spots: list[int], stalls: int) -> int:
        spots = sorted(spots)

        def fits(gap: int) -> bool:
            placed, last = 1, spots[0]
            for spot in spots:
                if spot - last >= gap:
                    placed += 1
                    last = spot
            return placed >= stalls

        low, high = 1, spots[-1] - spots[0]
        while low < high:
            gap = (low + high + 1) // 2
            if fits(gap):
                low = gap
            else:
                high = gap - 1
        return low
```

#### Java

```java
class Solution {
    public int widestGap(int[] spots, int stalls) {
        Arrays.sort(spots);
        int low = 1, high = spots[spots.length - 1] - spots[0];
        while (low < high) {
            int gap = low + (high - low + 1) / 2;
            int placed = 1, last = spots[0];
            for (int spot : spots) {
                if (spot - last >= gap) {
                    placed++;
                    last = spot;
                }
            }
            if (placed >= stalls) {
                low = gap;
            } else {
                high = gap - 1;
            }
        }
        return low;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int widestGap(vector<int>& spots, int stalls) {
        sort(spots.begin(), spots.end());
        int low = 1, high = spots.back() - spots[0];
        while (low < high) {
            int gap = low + (high - low + 1) / 2;
            int placed = 1, last = spots[0];
            for (int spot : spots) {
                if (spot - last >= gap) {
                    placed++;
                    last = spot;
                }
            }
            if (placed >= stalls) {
                low = gap;
            } else {
                high = gap - 1;
            }
        }
        return low;
    }
};
```
