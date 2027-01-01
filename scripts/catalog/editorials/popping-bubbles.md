### Approach: Stack

We hang up the bubbles one by one from left to right and keep the row of bubbles that survived so far. A new bubble can only touch the last bubble of this row.

- If both have the same colour, they pop. We remove the last bubble and do not add the new one. The bubble before it is now the last one and waits for the next bubble.
- Otherwise the new bubble is added at the end.

The row is only ever changed at its end, which is exactly how a stack works. Chains of popping bubbles need no extra code: after a pair has gone, the next bubble is compared with whatever is on top now.

With $n$ bubbles, the time complexity is $O(n)$ and the space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def popBubbles(self, bubbles: str) -> str:
        row = []
        for bubble in bubbles:
            if row and row[-1] == bubble:
                row.pop()
            else:
                row.append(bubble)
        return "".join(row)
```

#### Java

```java
class Solution {
    public String popBubbles(String bubbles) {
        StringBuilder row = new StringBuilder();
        for (char bubble : bubbles.toCharArray()) {
            int last = row.length() - 1;
            if (last >= 0 && row.charAt(last) == bubble) {
                row.deleteCharAt(last);
            } else {
                row.append(bubble);
            }
        }
        return row.toString();
    }
}
```

#### C++

```cpp
class Solution {
public:
    string popBubbles(string bubbles) {
        string row;
        for (char bubble : bubbles) {
            if (!row.empty() && row.back() == bubble) {
                row.pop_back();
            } else {
                row += bubble;
            }
        }
        return row;
    }
};
```
