### Approach: Write It Twice

The two descriptions must have the same length. Otherwise they cannot belong to the same necklace.

If `first` is opened at another place, its front part moves to the end. Written twice in a row, `first + first` contains every one of these versions: the one that starts at bead `i` is found at position `i`. So we only have to check whether `second` appears somewhere inside `first + first`.

For two descriptions of length $n$, a simple search compares up to $n$ letters at each of $n$ positions, which is $O(n^2)$ time in the worst case. That is fast enough for 1000 beads, and a search such as KMP would bring it down to $O(n)$. The space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def sameNecklace(self, first: str, second: str) -> bool:
        return len(first) == len(second) and second in first + first
```

#### Java

```java
class Solution {
    public boolean sameNecklace(String first, String second) {
        return first.length() == second.length() && (first + first).contains(second);
    }
}
```

#### C++

```cpp
class Solution {
public:
    bool sameNecklace(string first, string second) {
        return first.size() == second.size() && (first + first).find(second) != string::npos;
    }
};
```
