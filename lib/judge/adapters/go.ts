import type { AdapterCode, AdapterKey } from './index';

const NARY = 'type Node struct {\n    Val int\n    Children []*Node\n}\n';
const QUAD = 'type Node struct {\n    Val bool\n    IsLeaf bool\n    TopLeft *Node\n    TopRight *Node\n    BottomLeft *Node\n    BottomRight *Node\n}\n';
const QUAD_SHOW = `
func __cf_show_quad(root *Node) [][]int {
	if root == nil { __cf_fail("No tree was returned.") }
	rows := [][]int{}; queue := []*Node{root}
	for i := 0; i < len(queue); i++ {
		node := queue[i]
		if node == nil { __cf_fail("A node that is not a leaf needs four children.") }
		if node.IsLeaf { if node.Val { rows = append(rows, []int{1, 1}) } else { rows = append(rows, []int{1, 0}) }; continue }
		rows = append(rows, []int{0, 1}); queue = append(queue, node.TopLeft, node.TopRight, node.BottomLeft, node.BottomRight)
	}
	return rows
}
`;
const NESTED = `type NestedInteger struct {
    single bool
    value int
    list []*NestedInteger
}

func (this NestedInteger) IsInteger() bool { return this.single }
func (this NestedInteger) GetInteger() int { return this.value }
func (this *NestedInteger) SetInteger(value int) { this.single, this.value = true, value }
func (this *NestedInteger) Add(elem NestedInteger) { this.single = false; this.list = append(this.list, &elem) }
func (this NestedInteger) GetList() []*NestedInteger { return this.list }
`;
const LINK = `
func __cf_link(vals []int) []*ListNode {
	nodes := []*ListNode{}
	for i, val := range vals { nodes = append(nodes, &ListNode{Val: val}); if i > 0 { nodes[i-1].Next = nodes[i] } }
	return nodes
}
func __cf_position(nodes []*ListNode, found *ListNode, message string) int {
	if found == nil { return -1 }
	for i, node := range nodes { if node == found { return i } }
	__cf_fail(message); return -1
}
func __cf_head(nodes []*ListNode) *ListNode { if len(nodes) == 0 { return nil }; return nodes[0] }
`;
const HEAD = 'func __cf_head(nodes []*Node) *Node { if len(nodes) == 0 { return nil }; return nodes[0] }\n';

const NESTED_NOTE = 'NestedInteger is already defined and holds either one integer or a list.\nIsInteger(), GetInteger() and GetList() read it.\nNestedInteger{} is an empty list, SetInteger(5) makes it hold 5, and Add(elem) appends to the list.';

/** `@name(` becomes `Name(` or `name(`, whichever the solution declares. */
export const GO_ADAPTERS: Record<AdapterKey, AdapterCode> = {
  'next-pointers': {
    definition: { name: 'Node', code: 'type Node struct {\n    Val int\n    Left *Node\n    Right *Node\n    Next *Node\n}\n' },
    glue: `
${HEAD}func __cfSolve(vals []int, left []int, right []int) [][]int {
	nodes := []*Node{}
	for _, val := range vals { nodes = append(nodes, &Node{Val: val}) }
	for i, node := range nodes { if left[i] >= 0 { node.Left = nodes[left[i]] }; if right[i] >= 0 { node.Right = nodes[right[i]] } }
	rows := [][]int{}; seen := 0
	for start := __USER__(__cf_head(nodes)); start != nil; {
		row := []int{}; var below *Node
		for node := start; node != nil; node = node.Next {
			seen++
			if seen > len(nodes) { __cf_fail("The next pointers lead in a circle.") }
			row = append(row, node.Val)
			if below == nil { below = node.Left }
			if below == nil { below = node.Right }
		}
		rows = append(rows, row); start = below
	}
	return rows
}
`,
  },
  'clone-graph': {
    definition: { name: 'Node', code: 'type Node struct {\n    Val int\n    Neighbors []*Node\n}\n' },
    glue: `
${HEAD}func __cfSolve(adjacent [][]int) [][]int {
	nodes := []*Node{}; originals := map[*Node]bool{}; rows := [][]int{}
	for i := range adjacent { nodes = append(nodes, &Node{Val: i + 1}); originals[nodes[i]] = true; rows = append(rows, []int{}) }
	for i, others := range adjacent { for _, other := range others { nodes[i].Neighbors = append(nodes[i].Neighbors, nodes[other-1]) } }
	clone := __USER__(__cf_head(nodes)); seen := map[*Node]bool{}; queue := []*Node{}
	if clone != nil { queue = append(queue, clone) }
	for i := 0; i < len(queue); i++ {
		node := queue[i]
		if seen[node] { continue }
		seen[node] = true
		if originals[node] { __cf_fail("The copy contains a node of the original graph.") }
		if node.Val < 1 || node.Val > len(nodes) { __cf_fail("The copy contains a value that is not in the graph.") }
		count := make([]int, len(nodes)+1)
		for _, other := range node.Neighbors { if other.Val >= 1 && other.Val <= len(nodes) { count[other.Val]++ }; queue = append(queue, other) }
		row := []int{}
		for val, times := range count { for ; times > 0; times-- { row = append(row, val) } }
		rows[node.Val-1] = row
	}
	if len(nodes) > 0 && clone == nil { __cf_fail("No copy was returned.") }
	if len(seen) != len(nodes) { __cf_fail(__cf_fmt.Sprintf("The copy has %d nodes, but the graph has %d.", len(seen), len(nodes))) }
	return rows
}
`,
  },
  'random-list': {
    definition: { name: 'Node', code: 'type Node struct {\n    Val int\n    Next *Node\n    Random *Node\n}\n' },
    glue: `
${HEAD}func __cfSolve(vals []int, links []int) [][]interface{} {
	nodes := []*Node{}; originals := map[*Node]bool{}
	for i, val := range vals { nodes = append(nodes, &Node{Val: val}); originals[nodes[i]] = true; if i > 0 { nodes[i-1].Next = nodes[i] } }
	for i, node := range nodes { if links[i] >= 0 { node.Random = nodes[links[i]] } }
	index := map[*Node]int{}; order := []*Node{}
	for node := __USER__(__cf_head(nodes)); node != nil; node = node.Next {
		if _, ok := index[node]; ok { break }
		if originals[node] { __cf_fail("The copy contains a node of the original list.") }
		index[node] = len(order); order = append(order, node)
	}
	out := [][]interface{}{}
	for _, node := range order {
		if node.Random == nil { out = append(out, []interface{}{node.Val, nil}); continue }
		at, ok := index[node.Random]
		if !ok { __cf_fail("A random pointer leads out of the copied list.") }
		out = append(out, []interface{}{node.Val, at})
	}
	return out
}
`,
  },
  'cycle-start': {
    glue: `${LINK}
func __cfSolve(vals []int, pos int) int {
	nodes := __cf_link(vals)
	if len(nodes) > 0 && pos >= 0 { nodes[len(nodes)-1].Next = nodes[pos] }
	return __cf_position(nodes, __USER__(__cf_head(nodes)), "The returned node is not in the list.")
}
`,
  },
  intersection: {
    glue: `${LINK}
func __cfSolve(a []int, b []int, shared int) int {
	first, second := __cf_link(a), __cf_link(b[:len(b)-shared])
	var tail *ListNode
	if shared > 0 { tail = first[len(a)-shared] }
	head := tail
	if len(second) > 0 { second[len(second)-1].Next = tail; head = second[0] }
	return __cf_position(first, __USER__(first[0], head), "The returned node is not in list A.")
}
`,
  },
  'tree-ancestor': {
    glue: `
func __cfSolve(root *TreeNode, p int, q int) int {
	byValue := map[int]*TreeNode{}; queue := []*TreeNode{root}
	for i := 0; i < len(queue); i++ { if node := queue[i]; node != nil { byValue[node.Val] = node; queue = append(queue, node.Left, node.Right) } }
	found := __USER__(root, byValue[p], byValue[q])
	if found == nil { __cf_fail("No node was returned.") }
	return found.Val
}
`,
  },
  'delete-node': {
    glue: `
func __cfSolve(head *ListNode, value int) *ListNode {
	node := head
	for node != nil && node.Val != value { node = node.Next }
	__USER__(node)
	return head
}
`,
  },
  'bad-version': {
    definition: { name: 'isBadVersion', note: 'isBadVersion(version) is already defined and returns true or false.', code: 'var __cf_secret int\nfunc isBadVersion(version int) bool { return version >= __cf_secret }\n' },
    glue: '\nfunc __cfSolve(n int, bad int) int { __cf_secret = bad; return __USER__(n) }\n',
  },
  'guess-number': {
    definition: { name: 'guess', note: 'guess(num) is already defined. It returns 0 if num is right, -1 if num is too large and 1 if num is too small.', code: 'var __cf_secret int\nfunc guess(num int) int { if num == __cf_secret { return 0 }; if num > __cf_secret { return -1 }; return 1 }\n' },
    glue: '\nfunc __cfSolve(n int, pick int) int { __cf_secret = pick; return __USER__(n) }\n',
  },
  'peeking-iterator': {
    definition: { name: 'Iterator', note: 'Iterator is already defined. It has next() and hasNext().', code: `type Iterator struct {
    nums []int
    at int
}

func (this *Iterator) hasNext() bool { return this.at < len(this.nums) }
func (this *Iterator) next() int { if !this.hasNext() { return 0 }; this.at++; return this.nums[this.at-1] }
` },
    glue: `
type __CfGlue struct { peek func() int; next func() int; hasNext func() bool }
func (this *__CfGlue) Peek() int { return this.peek() }
func (this *__CfGlue) Next() int { return this.next() }
func (this *__CfGlue) HasNext() bool { return this.hasNext() }
func __cfNew(nums []int) *__CfGlue {
	it := Constructor(&Iterator{nums: nums})
	return &__CfGlue{func() int { return it.@peek() }, func() int { return it.@next() }, func() bool { return it.@hasNext() }}
}
`,
  },
  'tree-codec': {
    glue: `
func __cfSolve(root *TreeNode) *TreeNode {
	first, second := Constructor(), Constructor()
	return second.@deserialize(first.@serialize(root))
}
`,
  },
  'url-codec': {
    glue: '\nfunc __cfSolve(url string) string { codec := Constructor(); return codec.@decode(codec.@encode(url)) }\n',
  },
  'nested-iterator': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: `
func __cf_nested(value interface{}) *NestedInteger {
	made := &NestedInteger{}
	if items, ok := value.([]interface{}); ok { for _, item := range items { made.Add(*__cf_nested(item)) } } else { made.SetInteger(int(value.(float64))) }
	return made
}
func __cfSolve(text string) []int {
	var value interface{}
	if err := __cf_json.Unmarshal([]byte(text), &value); err != nil { __cf_fail(err.Error()) }
	it := Constructor(__cf_nested(value).GetList()); out := []int{}
	for it.@hasNext() { out = append(out, it.@next()) }
	return out
}
`,
  },
  'nested-parser': {
    definition: { name: 'NestedInteger', note: NESTED_NOTE, code: NESTED },
    glue: `
func __cf_unnest(value *NestedInteger) interface{} {
	if value.IsInteger() { return value.GetInteger() }
	out := []interface{}{}
	for _, item := range value.GetList() { out = append(out, __cf_unnest(item)) }
	return out
}
func __cfSolve(text string) interface{} {
	made := __USER__(text)
	if made == nil { __cf_fail("No NestedInteger was returned.") }
	return __cf_unnest(made)
}
`,
  },
  rand10: {
    definition: { name: 'rand7', note: 'rand7() is already defined and returns a random integer from 1 to 7.', code: 'func rand7() int { return rand.Intn(7) + 1 }\n' },
    glue: '\nfunc __cfSolve(n int) []int { out := []int{}; for i := 0; i < n; i++ { out = append(out, __USER__()) }; return out }\n',
  },
  'quad-build': { definition: { name: 'Node', code: QUAD }, glue: `${QUAD_SHOW}\nfunc __cfSolve(grid [][]int) [][]int { return __cf_show_quad(__USER__(grid)) }\n` },
  'quad-or': {
    definition: { name: 'Node', code: QUAD },
    glue: `${QUAD_SHOW}
func __cf_read_quad(rows [][]int) *Node {
	nodes := []*Node{}; at := 1
	for _, row := range rows { nodes = append(nodes, &Node{IsLeaf: row[0] == 1, Val: row[1] == 1}) }
	for _, node := range nodes { if !node.IsLeaf { node.TopLeft, node.TopRight, node.BottomLeft, node.BottomRight = nodes[at], nodes[at+1], nodes[at+2], nodes[at+3]; at += 4 } }
	return nodes[0]
}
func __cfSolve(a [][]int, b [][]int) [][]int { return __cf_show_quad(__USER__(__cf_read_quad(a), __cf_read_quad(b))) }
`,
  },
  nary: {
    definition: { name: 'Node', code: NARY },
    glue: `
${HEAD}func __cfSolve(vals []int, parents []int) interface{} {
	nodes := []*Node{}
	for i, val := range vals { nodes = append(nodes, &Node{Val: val}); if parents[i] >= 0 { nodes[parents[i]].Children = append(nodes[parents[i]].Children, nodes[i]) } }
	return __USER__(__cf_head(nodes))
}
`,
  },
  multilevel: {
    definition: { name: 'Node', code: 'type Node struct {\n    Val int\n    Prev *Node\n    Next *Node\n    Child *Node\n}\n' },
    glue: `
${HEAD}func __cfSolve(vals []int, after []int, child []int) []int {
	nodes := []*Node{}
	for _, val := range vals { nodes = append(nodes, &Node{Val: val}) }
	for i, node := range nodes { if after[i] >= 0 { node.Next = nodes[after[i]]; nodes[after[i]].Prev = node }; if child[i] >= 0 { node.Child = nodes[child[i]] } }
	out := []int{}; var before *Node
	for node := __USER__(__cf_head(nodes)); node != nil; node = node.Next {
		if len(out) == len(nodes) { __cf_fail("The returned list has too many nodes.") }
		if node.Child != nil { __cf_fail(__cf_fmt.Sprintf("Node %d still has a child.", node.Val)) }
		if node.Prev != before { __cf_fail(__cf_fmt.Sprintf("The prev link of node %d is wrong.", node.Val)) }
		out = append(out, node.Val); before = node
	}
	return out
}
`,
  },
  employee: {
    definition: { name: 'Employee', code: 'type Employee struct {\n    Id int\n    Importance int\n    Subordinates []int\n}\n' },
    glue: `
func __cfSolve(ids []int, importance []int, subordinates [][]int, id int) int {
	employees := []*Employee{}
	for i := range ids { employees = append(employees, &Employee{Id: ids[i], Importance: importance[i], Subordinates: subordinates[i]}) }
	return __USER__(employees, id)
}
`,
  },
};
