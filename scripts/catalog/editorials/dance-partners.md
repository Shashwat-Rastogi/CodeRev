### Approach: Fast and Slow Pointers, Then Reverse

In a linked list we can only walk forward, but the partners are met from both ends. If the second half of the line were turned around, we could walk through both halves at the same time.

1. Find the middle. One pointer moves one node at a time and another one moves two nodes. When the fast one reaches the end, the slow one is at the first node of the second half.
2. Reverse the second half by pointing each node at the one before it.
3. Walk from the first node and from the new head of the second half together, add up the two values, and keep the largest sum.

With $n$ nodes, the time complexity is $O(n)$. Only a few pointers are needed, so the space complexity is $O(1)$.

#### Python3

```python
class Solution:
    def bestPair(self, head: Optional[ListNode]) -> int:
        slow = fast = head
        while fast:
            slow = slow.next
            fast = fast.next.next

        back = None
        while slow:
            following = slow.next
            slow.next = back
            back = slow
            slow = following

        best = float("-inf")
        while back:
            best = max(best, head.val + back.val)
            head = head.next
            back = back.next
        return best
```

#### Java

```java
class Solution {
    public int bestPair(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        ListNode back = null;
        while (slow != null) {
            ListNode following = slow.next;
            slow.next = back;
            back = slow;
            slow = following;
        }
        int best = Integer.MIN_VALUE;
        while (back != null) {
            best = Math.max(best, head.val + back.val);
            head = head.next;
            back = back.next;
        }
        return best;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int bestPair(ListNode* head) {
        ListNode* slow = head;
        ListNode* fast = head;
        while (fast) {
            slow = slow->next;
            fast = fast->next->next;
        }
        ListNode* back = nullptr;
        while (slow) {
            ListNode* following = slow->next;
            slow->next = back;
            back = slow;
            slow = following;
        }
        int best = INT_MIN;
        while (back) {
            best = max(best, head->val + back->val);
            head = head->next;
            back = back->next;
        }
        return best;
    }
};
```
