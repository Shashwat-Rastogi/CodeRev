/**
 * Definition for singly-linked list.
 * type ListNode struct {
 *     Val int
 *     Next *ListNode
 * }
 */
func addTwoNumbers(l1 *ListNode, l2 *ListNode) *ListNode {
	s1, s2 := []int{}, []int{}
	for ; l1 != nil; l1 = l1.Next {
		s1 = append(s1, l1.Val)
	}
	for ; l2 != nil; l2 = l2.Next {
		s2 = append(s2, l2.Val)
	}
	carry, dummy := 0, new(ListNode)
	for len(s1) > 0 || len(s2) > 0 || carry > 0 {
		s := carry
		if len(s1) > 0 {
			s += s1[len(s1)-1]
			s1 = s1[:len(s1)-1]
		}
		if len(s2) > 0 {
			s += s2[len(s2)-1]
			s2 = s2[:len(s2)-1]
		}
		dummy.Next = &ListNode{s % 10, dummy.Next}
		carry = s / 10
	}
	return dummy.Next
}
