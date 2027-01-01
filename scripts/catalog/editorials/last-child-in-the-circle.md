### Approach: Going Backwards

Playing the game works, but there is a shorter way. We number the places from 0 and only ask where the last child stands.

With one child in the circle, the last child is at place 0. Now suppose we know the place `last` for a circle of `size - 1` children, and look at a circle of `size` children. The first child to leave is at place `k - 1`, or further around the circle if `k` is large. After that, a circle of `size - 1` children is left, and its counting starts at place `k`. So place 0 of the smaller circle is place `k` of the larger one, place 1 is `k + 1`, and so on:

`last(size) = (last(size - 1) + k) % size`

We start with size 1 and go up to `n`. At the end we add 1, because the children are numbered from 1.

The time complexity is $O(n)$ and the space complexity is $O(1)$.

#### Python3

```python
class Solution:
    def lastChild(self, n: int, k: int) -> int:
        last = 0
        for size in range(2, n + 1):
            last = (last + k) % size
        return last + 1
```

#### Java

```java
class Solution {
    public int lastChild(int n, int k) {
        int last = 0;
        for (int size = 2; size <= n; size++) {
            last = (last + k) % size;
        }
        return last + 1;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int lastChild(int n, int k) {
        int last = 0;
        for (int size = 2; size <= n; size++) {
            last = (last + k) % size;
        }
        return last + 1;
    }
};
```
