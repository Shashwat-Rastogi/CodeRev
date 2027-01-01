### Approach: Prefix Sum with XOR

XOR has a handy property: a value XOR itself is 0. So something that was added to a XOR result can be removed by XOR-ing it once more.

Let `before[i]` be the XOR of the first `i` numbers, with `before[0] = 0`. The value `before[right + 1]` covers everything from the start to `right`. The part we do not want is everything before `left`, which is `before[left]`. XOR-ing the two cancels that part:

`answer = before[right + 1] ^ before[left]`

This is the same idea as with sums, where the unwanted part would be subtracted.

With $n$ numbers and $q$ questions, the time complexity is $O(n + q)$. Besides the answers, the space complexity is $O(n)$.

#### Python3

```python
class Solution:
    def rangeXor(self, nums: list[int], queries: list[list[int]]) -> list[int]:
        before = [0]
        for num in nums:
            before.append(before[-1] ^ num)
        return [before[right + 1] ^ before[left] for left, right in queries]
```

#### Java

```java
class Solution {
    public int[] rangeXor(int[] nums, int[][] queries) {
        int[] before = new int[nums.length + 1];
        for (int i = 0; i < nums.length; i++) {
            before[i + 1] = before[i] ^ nums[i];
        }
        int[] answer = new int[queries.length];
        for (int i = 0; i < queries.length; i++) {
            answer[i] = before[queries[i][1] + 1] ^ before[queries[i][0]];
        }
        return answer;
    }
}
```

#### C++

```cpp
class Solution {
public:
    vector<int> rangeXor(vector<int>& nums, vector<vector<int>>& queries) {
        vector<int> before(nums.size() + 1);
        for (size_t i = 0; i < nums.size(); i++) {
            before[i + 1] = before[i] ^ nums[i];
        }
        vector<int> answer;
        for (auto& query : queries) {
            answer.push_back(before[query[1] + 1] ^ before[query[0]]);
        }
        return answer;
    }
};
```
