### Approach: Monotonic Stack

The count for day `i` ends at the nearest earlier day that was hotter. If that is day `j`, the answer is `i - j`. If there is no hotter day, it is `i + 1`.

Once day `i` is at least as hot as some earlier day `d`, no later day has to look at `d` again: whenever `d` would be hotter than the later day, day `i` is as well, and it is nearer.

So we keep a stack of the days that can still matter. Their temperatures fall from bottom to top. For a new day we remove all days from the top that are not hotter than it. The day that is then on top is the nearest hotter one. After reading the answer, we put the new day on top.

Every day is added once and removed at most once, so the time complexity is $O(n)$ for $n$ days, and the space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def heatStreaks(self, temps: list[int]) -> list[int]:
        stack = []
        answer = []
        for i, temp in enumerate(temps):
            while stack and temps[stack[-1]] <= temp:
                stack.pop()
            answer.append(i - stack[-1] if stack else i + 1)
            stack.append(i)
        return answer
```

#### Java

```java
class Solution {
    public int[] heatStreaks(int[] temps) {
        int[] answer = new int[temps.length];
        Deque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < temps.length; i++) {
            while (!stack.isEmpty() && temps[stack.peek()] <= temps[i]) {
                stack.pop();
            }
            answer[i] = stack.isEmpty() ? i + 1 : i - stack.peek();
            stack.push(i);
        }
        return answer;
    }
}
```

#### C++

```cpp
class Solution {
public:
    vector<int> heatStreaks(vector<int>& temps) {
        vector<int> answer, stack;
        for (int i = 0; i < (int) temps.size(); i++) {
            while (!stack.empty() && temps[stack.back()] <= temps[i]) {
                stack.pop_back();
            }
            answer.push_back(stack.empty() ? i + 1 : i - stack.back());
            stack.push_back(i);
        }
        return answer;
    }
};
```
