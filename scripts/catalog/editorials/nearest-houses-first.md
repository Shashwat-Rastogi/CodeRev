### Approach: Two Pointers from Both Ends

The house with the largest distance is either the first or the last one in the list, because the distances grow towards both ends. Once we have taken it, the same is true for the houses that are left.

So we put one pointer at the first house and one at the last. We compare the two distances, write the larger one into the last free place of the answer and move that pointer inwards. The answer fills up from the back to the front.

With $n$ houses, the time complexity is $O(n)$. Besides the answer, the space complexity is $O(1)$.

#### Python3

```python
class Solution:
    def sortedDistances(self, houses: list[int]) -> list[int]:
        left, right = 0, len(houses) - 1
        answer = [0] * len(houses)
        for place in range(len(houses) - 1, -1, -1):
            if abs(houses[left]) > abs(houses[right]):
                answer[place] = abs(houses[left])
                left += 1
            else:
                answer[place] = abs(houses[right])
                right -= 1
        return answer
```

#### Java

```java
class Solution {
    public int[] sortedDistances(int[] houses) {
        int left = 0, right = houses.length - 1;
        int[] answer = new int[houses.length];
        for (int place = houses.length - 1; place >= 0; place--) {
            if (Math.abs(houses[left]) > Math.abs(houses[right])) {
                answer[place] = Math.abs(houses[left++]);
            } else {
                answer[place] = Math.abs(houses[right--]);
            }
        }
        return answer;
    }
}
```

#### C++

```cpp
class Solution {
public:
    vector<int> sortedDistances(vector<int>& houses) {
        int left = 0, right = (int) houses.size() - 1;
        vector<int> answer(houses.size());
        for (int place = right; place >= 0; place--) {
            if (abs(houses[left]) > abs(houses[right])) {
                answer[place] = abs(houses[left++]);
            } else {
                answer[place] = abs(houses[right--]);
            }
        }
        return answer;
    }
};
```
