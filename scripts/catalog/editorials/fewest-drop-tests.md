### Approach: Dynamic Programming on the Number of Drops

Asking "how many drops do I need for this many floors?" leads to a slow solution, because every floor would have to be tried as the first one. The question becomes easy when we turn it around: how many floors can be tested with a given number of drops?

Let `reach[p]` be the largest number of floors that can be checked with `p` phones and the drops allowed so far. We make the first drop somewhere:

- If the phone breaks, `p - 1` phones and one drop less are left for the floors below, so there may be `reach[p - 1]` floors below.
- If it stays whole, `p` phones and one drop less are left for the floors above, so there may be `reach[p]` floors above.

Together with the floor of the first drop, one more drop changes the value to `reach[p - 1] + reach[p] + 1`. We start with zero drops and zero floors, and allow one more drop until `reach[phones]` is at least `floors`. Going through `p` from large to small makes sure that the values on the right still belong to the previous number of drops.

If the answer is $d$, the time complexity is $O(phones \times d)$. With two or more phones, $d$ grows at most like the square root of the number of floors. The space complexity is $O(phones)$.

#### Python3

```python
class Solution:
    def fewestTests(self, phones: int, floors: int) -> int:
        reach = [0] * (phones + 1)
        drops = 0
        while reach[phones] < floors:
            drops += 1
            for p in range(phones, 0, -1):
                reach[p] += reach[p - 1] + 1
        return drops
```

#### Java

```java
class Solution {
    public int fewestTests(int phones, int floors) {
        int[] reach = new int[phones + 1];
        int drops = 0;
        while (reach[phones] < floors) {
            drops++;
            for (int p = phones; p > 0; p--) {
                reach[p] += reach[p - 1] + 1;
            }
        }
        return drops;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int fewestTests(int phones, int floors) {
        vector<int> reach(phones + 1);
        int drops = 0;
        while (reach[phones] < floors) {
            drops++;
            for (int p = phones; p > 0; p--) {
                reach[p] += reach[p - 1] + 1;
            }
        }
        return drops;
    }
};
```
