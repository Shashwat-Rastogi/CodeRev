### Approach: Sliding Window

We look for the longest part of the street that contains at most `repairs` broken lamps.

We grow a part to the right, one lamp at a time, and count the broken lamps in it. When there are too many, we drop lamps from the left end until the count is allowed again. Lamps that were dropped never have to come back: a part that starts there and ends further right would contain at least as many broken lamps.

After each step the part is the longest allowed one that ends at the current lamp. The answer is the longest of them.

Each lamp is added once and dropped at most once, so the time complexity is $O(n)$ for $n$ lamps, and the space complexity is $O(1)$.

#### Python3

```python
class Solution:
    def longestLit(self, lamps: list[int], repairs: int) -> int:
        left = broken = longest = 0
        for right, lamp in enumerate(lamps):
            broken += lamp == 0
            while broken > repairs:
                broken -= lamps[left] == 0
                left += 1
            longest = max(longest, right - left + 1)
        return longest
```

#### Java

```java
class Solution {
    public int longestLit(int[] lamps, int repairs) {
        int left = 0, broken = 0, longest = 0;
        for (int right = 0; right < lamps.length; right++) {
            if (lamps[right] == 0) {
                broken++;
            }
            while (broken > repairs) {
                if (lamps[left] == 0) {
                    broken--;
                }
                left++;
            }
            longest = Math.max(longest, right - left + 1);
        }
        return longest;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int longestLit(vector<int>& lamps, int repairs) {
        int left = 0, broken = 0, longest = 0;
        for (int right = 0; right < (int) lamps.size(); right++) {
            broken += lamps[right] == 0;
            while (broken > repairs) {
                broken -= lamps[left] == 0;
                left++;
            }
            longest = max(longest, right - left + 1);
        }
        return longest;
    }
};
```
