### Approach: Prefix Sum and Hash Table

Let `before[i]` be the number of apples in the first `i` baskets. The baskets from `i` to `j - 1` hold `before[j] - before[i]` apples. This can be shared without a rest exactly when `before[i]` and `before[j]` leave the same rest when divided by `friends`.

So we go through the baskets, keep the running sum as a rest, and count how often each rest appeared so far. If the current rest appeared `c` times before, there are `c` groups that end at the current basket, and we add `c` to the answer.

The rest 0 has appeared once at the beginning, for the sum of no baskets. This counts the groups that start at the first basket.

With $n$ baskets and $f$ friends, the time complexity is $O(n)$ and the space complexity is $O(\min(n, f))$.

#### Python3

```python
from collections import defaultdict


class Solution:
    def countShareable(self, apples: list[int], friends: int) -> int:
        seen = defaultdict(int)
        seen[0] = 1
        rest = ways = 0
        for count in apples:
            rest = (rest + count) % friends
            ways += seen[rest]
            seen[rest] += 1
        return ways
```

#### Java

```java
class Solution {
    public int countShareable(int[] apples, int friends) {
        int[] seen = new int[friends];
        seen[0] = 1;
        int rest = 0, ways = 0;
        for (int count : apples) {
            rest = (rest + count) % friends;
            ways += seen[rest]++;
        }
        return ways;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int countShareable(vector<int>& apples, int friends) {
        vector<int> seen(friends);
        seen[0] = 1;
        int rest = 0, ways = 0;
        for (int count : apples) {
            rest = (rest + count) % friends;
            ways += seen[rest]++;
        }
        return ways;
    }
};
```
