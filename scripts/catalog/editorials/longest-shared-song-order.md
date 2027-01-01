### Approach: Dynamic Programming

Let `f[i][j]` be the answer for the first `i` songs of `first` and the first `j` songs of `second`. With no songs in one of the lists the answer is 0.

Look at the last song of both parts:

- If they are the same song, both can stay, and the rest is the same question with one song less on each side: `f[i][j] = f[i - 1][j - 1] + 1`.
- If they differ, they cannot both stay, so one of them is crossed out: `f[i][j] = max(f[i - 1][j], f[i][j - 1])`.

We fill the table row by row. A row only needs the row above it, so two rows are enough.

With lists of lengths $m$ and $n$, the time complexity is $O(m \times n)$ and the space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def longestSharedOrder(self, first: list[int], second: list[int]) -> int:
        above = [0] * (len(second) + 1)
        for song in first:
            row = [0]
            for j, other in enumerate(second):
                if song == other:
                    row.append(above[j] + 1)
                else:
                    row.append(max(above[j + 1], row[j]))
            above = row
        return above[-1]
```

#### Java

```java
class Solution {
    public int longestSharedOrder(int[] first, int[] second) {
        int n = second.length;
        int[] above = new int[n + 1];
        for (int song : first) {
            int[] row = new int[n + 1];
            for (int j = 1; j <= n; j++) {
                if (song == second[j - 1]) {
                    row[j] = above[j - 1] + 1;
                } else {
                    row[j] = Math.max(above[j], row[j - 1]);
                }
            }
            above = row;
        }
        return above[n];
    }
}
```

#### C++

```cpp
class Solution {
public:
    int longestSharedOrder(vector<int>& first, vector<int>& second) {
        int n = second.size();
        vector<int> above(n + 1);
        for (int song : first) {
            vector<int> row(n + 1);
            for (int j = 1; j <= n; j++) {
                if (song == second[j - 1]) {
                    row[j] = above[j - 1] + 1;
                } else {
                    row[j] = max(above[j], row[j - 1]);
                }
            }
            above = row;
        }
        return above[n];
    }
};
```
