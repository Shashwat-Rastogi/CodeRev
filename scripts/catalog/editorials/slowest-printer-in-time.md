### Approach: Binary Search on the Answer

If a speed is fast enough, every higher speed is fast enough too. So the speeds from 1 to the largest job split into a part that is too slow, followed by a part that works, and we look for the first speed of the second part.

To test a speed `s`, we add up the hours of all jobs. A job with `p` pages needs `p / s` hours, rounded up, which is `(p + s - 1) / s` in whole numbers. The speed works if the sum is at most `hours`.

We keep a range of speeds and test the middle one. If it works, the answer is the middle or lower, and otherwise it is higher. The largest job is always a valid speed, because then each job takes one hour and there are at least as many hours as jobs.

With $n$ jobs and a largest job of $M$ pages, the time complexity is $O(n \times \log M)$ and the space complexity is $O(1)$.

#### Python3

```python
class Solution:
    def slowestPrinter(self, jobs: list[int], hours: int) -> int:
        low, high = 1, max(jobs)
        while low < high:
            speed = (low + high) // 2
            if sum((pages + speed - 1) // speed for pages in jobs) <= hours:
                high = speed
            else:
                low = speed + 1
        return low
```

#### Java

```java
class Solution {
    public int slowestPrinter(int[] jobs, int hours) {
        int low = 1, high = 1;
        for (int pages : jobs) {
            high = Math.max(high, pages);
        }
        while (low < high) {
            int speed = low + (high - low) / 2;
            long needed = 0;
            for (int pages : jobs) {
                needed += ((long) pages + speed - 1) / speed;
            }
            if (needed <= hours) {
                high = speed;
            } else {
                low = speed + 1;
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
    int slowestPrinter(vector<int>& jobs, int hours) {
        int low = 1, high = *max_element(jobs.begin(), jobs.end());
        while (low < high) {
            int speed = low + (high - low) / 2;
            long long needed = 0;
            for (int pages : jobs) {
                needed += ((long long) pages + speed - 1) / speed;
            }
            if (needed <= hours) {
                high = speed;
            } else {
                low = speed + 1;
            }
        }
        return low;
    }
};
```
