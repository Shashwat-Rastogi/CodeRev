### Approach: Sliding Window, Twice

Counting stretches with exactly `k` artists directly is hard, because adding a song can keep the number of artists or raise it. Counting stretches with at most `k` artists is easy, and that is enough:

exactly `k` = (at most `k`) - (at most `k - 1`)

For "at most `k`" we move the right end over the list one song at a time and count how often each artist appears in the current part. When there are more than `k` artists, we drop songs from the left end until it is `k` again. Then every stretch that ends at the right end and starts at the left end or later is allowed, which adds `right - left + 1` stretches.

With $n$ songs, both counts take $O(n)$ time, and the space complexity is $O(n)$.

#### Python3

```python
from collections import Counter


class Solution:
    def countStretches(self, artists: list[int], k: int) -> int:
        def at_most(limit: int) -> int:
            count = Counter()
            left = total = 0
            for right, artist in enumerate(artists):
                count[artist] += 1
                while len(count) > limit:
                    first = artists[left]
                    count[first] -= 1
                    if count[first] == 0:
                        del count[first]
                    left += 1
                total += right - left + 1
            return total

        return at_most(k) - at_most(k - 1)
```

#### Java

```java
class Solution {
    public int countStretches(int[] artists, int k) {
        return atMost(artists, k) - atMost(artists, k - 1);
    }

    private int atMost(int[] artists, int limit) {
        int[] count = new int[artists.length + 1];
        int left = 0, different = 0, total = 0;
        for (int right = 0; right < artists.length; right++) {
            if (count[artists[right]]++ == 0) {
                different++;
            }
            while (different > limit) {
                if (--count[artists[left]] == 0) {
                    different--;
                }
                left++;
            }
            total += right - left + 1;
        }
        return total;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int countStretches(vector<int>& artists, int k) {
        return atMost(artists, k) - atMost(artists, k - 1);
    }

private:
    int atMost(vector<int>& artists, int limit) {
        vector<int> count(artists.size() + 1);
        int left = 0, different = 0, total = 0;
        for (int right = 0; right < (int) artists.size(); right++) {
            if (count[artists[right]]++ == 0) {
                different++;
            }
            while (different > limit) {
                if (--count[artists[left]] == 0) {
                    different--;
                }
                left++;
            }
            total += right - left + 1;
        }
        return total;
    }
};
```
