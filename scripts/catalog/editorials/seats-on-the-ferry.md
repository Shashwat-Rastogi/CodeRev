### Approach: Prefix Sum over Changes

Counting the passengers of each group at each pier would repeat a lot of work. It is enough to write down what changes. A group adds its people at `from` and removes them at `to`.

We collect these changes in an array with one entry for each pier. Groups that get on and off at the same pier are added up in the same entry, which fits the rule that seats become free first.

Then we walk along the river and add up the changes. The running sum is the number of people on board after each pier. If it is ever larger than `seats`, the answer is `false`.

With $n$ groups and $P$ piers, the time complexity is $O(n + P)$ and the space complexity is $O(P)$.

#### Python3

```python
class Solution:
    def canCarryAll(self, groups: list[list[int]], seats: int) -> bool:
        change = [0] * 1001
        for people, start, end in groups:
            change[start] += people
            change[end] -= people
        on_board = 0
        for difference in change:
            on_board += difference
            if on_board > seats:
                return False
        return True
```

#### Java

```java
class Solution {
    public boolean canCarryAll(int[][] groups, int seats) {
        int[] change = new int[1001];
        for (int[] group : groups) {
            change[group[1]] += group[0];
            change[group[2]] -= group[0];
        }
        int onBoard = 0;
        for (int difference : change) {
            onBoard += difference;
            if (onBoard > seats) {
                return false;
            }
        }
        return true;
    }
}
```

#### C++

```cpp
class Solution {
public:
    bool canCarryAll(vector<vector<int>>& groups, int seats) {
        vector<int> change(1001);
        for (auto& group : groups) {
            change[group[1]] += group[0];
            change[group[2]] -= group[0];
        }
        int onBoard = 0;
        for (int difference : change) {
            onBoard += difference;
            if (onBoard > seats) {
                return false;
            }
        }
        return true;
    }
};
```
