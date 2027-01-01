### Approach: Monotonic Stack

Instead of finding the lowest point of each section, we ask for each height in how many sections it is the lowest point.

For position `i`, let `left` be the nearest position before it with a smaller height, and `right` the nearest position after it with a height that is smaller or equal. A section in which `heights[i]` counts as the lowest point starts after `left` and ends before `right`. So there are `(i - left) * (right - i)` of them. Treating equal heights differently on the two sides makes sure that a section with several equal lowest points is counted once.

Both neighbours come from one pass with a stack of positions whose heights increase from bottom to top. When a new height is smaller than or equal to the one on top, the new position is the `right` neighbour of the top, and the entry below the top is its `left` neighbour. We remove the top, add its share to the sum and repeat. An extra height of 0 at the end clears the stack.

Every position is added and removed once, so the time complexity is $O(n)$ for $n$ heights. The space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def sumOfLowest(self, heights: list[int]) -> int:
        total = 0
        stack = [-1]
        for right, height in enumerate(heights + [0]):
            while stack[-1] >= 0 and heights[stack[-1]] >= height:
                i = stack.pop()
                total += heights[i] * (i - stack[-1]) * (right - i)
            stack.append(right)
        return total % (10**9 + 7)
```

#### Java

```java
class Solution {
    public int sumOfLowest(int[] heights) {
        final int mod = 1_000_000_007;
        int n = heights.length;
        long total = 0;
        Deque<Integer> stack = new ArrayDeque<>();
        for (int right = 0; right <= n; right++) {
            int height = right < n ? heights[right] : 0;
            while (!stack.isEmpty() && heights[stack.peek()] >= height) {
                int i = stack.pop();
                int left = stack.isEmpty() ? -1 : stack.peek();
                total = (total + (long) (i - left) * (right - i) % mod * heights[i]) % mod;
            }
            stack.push(right);
        }
        return (int) total;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int sumOfLowest(vector<int>& heights) {
        const int mod = 1000000007;
        int n = heights.size();
        long long total = 0;
        vector<int> stack;
        for (int right = 0; right <= n; right++) {
            int height = right < n ? heights[right] : 0;
            while (!stack.empty() && heights[stack.back()] >= height) {
                int i = stack.back();
                stack.pop_back();
                int left = stack.empty() ? -1 : stack.back();
                total = (total + (long long) (i - left) * (right - i) % mod * heights[i]) % mod;
            }
            stack.push_back(right);
        }
        return total;
    }
};
```
