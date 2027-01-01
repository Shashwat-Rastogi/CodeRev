### Approach: Smallest Last Values with Binary Search

We read the numbers from left to right and keep an array `tails`. The entry `tails[k]` is the smallest number with which an increasing subsequence of length `k + 1` can end, as far as we have read. A small last number is always the best one to have, because more numbers can still follow it.

For each number `x` we look for the first entry of `tails` that is not smaller than `x`:

- If there is none, `x` can be added to the longest subsequence so far. We add it at the end of `tails`.
- Otherwise `x` takes the place of that entry. A subsequence of the same length can now end with a smaller number.

The entries of `tails` always rise, so binary search finds the place. In the end, the length of `tails` is the answer. Note that `tails` itself is usually not a subsequence of the input. Only its length is right.

For `[4,10,4,3,8,9]`, `tails` becomes `[4]`, `[4,10]`, `[4,10]`, `[3,10]`, `[3,8]` and `[3,8,9]`, so the answer is `3`.

With $n$ numbers, the time complexity is $O(n \times \log n)$ and the space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def lengthOfLIS(self, nums: List[int]) -> int:
        tails = []
        for x in nums:
            place = bisect_left(tails, x)
            if place == len(tails):
                tails.append(x)
            else:
                tails[place] = x
        return len(tails)
```

#### Java

```java
class Solution {
    public int lengthOfLIS(int[] nums) {
        int[] tails = new int[nums.length];
        int length = 0;
        for (int x : nums) {
            int low = 0, high = length;
            while (low < high) {
                int middle = (low + high) / 2;
                if (tails[middle] < x) {
                    low = middle + 1;
                } else {
                    high = middle;
                }
            }
            tails[low] = x;
            if (low == length) {
                length++;
            }
        }
        return length;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int lengthOfLIS(vector<int>& nums) {
        vector<int> tails;
        for (int x : nums) {
            auto place = lower_bound(tails.begin(), tails.end(), x);
            if (place == tails.end()) {
                tails.push_back(x);
            } else {
                *place = x;
            }
        }
        return tails.size();
    }
};
```

#### Go

```go
func lengthOfLIS(nums []int) int {
	tails := []int{}
	for _, x := range nums {
		place := sort.SearchInts(tails, x)
		if place == len(tails) {
			tails = append(tails, x)
		} else {
			tails[place] = x
		}
	}
	return len(tails)
}
```

#### JavaScript

```js
function lengthOfLIS(nums) {
  const tails = [];
  for (const x of nums) {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (tails[middle] < x) low = middle + 1;
      else high = middle;
    }
    tails[low] = x;
  }
  return tails.length;
}
```
