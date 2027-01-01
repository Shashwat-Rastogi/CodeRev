### Approach: Two Pointers on the Sorted Weights

We sort the people by weight and look at the heaviest one who is still waiting. This person needs a kayak in any case. The only question is who can come along.

The best test is the lightest person who is waiting. If even the lightest one is too heavy, nobody fits, and the heaviest person goes alone. If the lightest one fits, we put both in the kayak. Taking somebody heavier instead would bring no advantage: everyone else who is waiting weighs at most as much as the heaviest person, so the lightest one could only be saved for a partner who accepts anybody that this person would accept.

Two pointers describe who is waiting, one at the lightest person and one at the heaviest. In every step the heaviest person leaves, and sometimes the lightest one too. Each step uses one kayak.

With $n$ people, sorting takes $O(n \times \log n)$ time and the walk $O(n)$. Besides sorting, the space complexity is $O(1)$.

#### Python3

```python
class Solution:
    def fewestKayaks(self, weights: list[int], limit: int) -> int:
        weights = sorted(weights)
        light, heavy = 0, len(weights) - 1
        kayaks = 0
        while light <= heavy:
            if weights[light] + weights[heavy] <= limit:
                light += 1
            heavy -= 1
            kayaks += 1
        return kayaks
```

#### Java

```java
class Solution {
    public int fewestKayaks(int[] weights, int limit) {
        Arrays.sort(weights);
        int light = 0, heavy = weights.length - 1, kayaks = 0;
        while (light <= heavy) {
            if (weights[light] + weights[heavy] <= limit) {
                light++;
            }
            heavy--;
            kayaks++;
        }
        return kayaks;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int fewestKayaks(vector<int>& weights, int limit) {
        sort(weights.begin(), weights.end());
        int light = 0, heavy = (int) weights.size() - 1, kayaks = 0;
        while (light <= heavy) {
            if (weights[light] + weights[heavy] <= limit) {
                light++;
            }
            heavy--;
            kayaks++;
        }
        return kayaks;
    }
};
```
