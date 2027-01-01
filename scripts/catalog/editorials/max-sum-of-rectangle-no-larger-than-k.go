func maxSumSubmatrix(matrix [][]int, k int) int {
	m, n := len(matrix), len(matrix[0])
	const inf = 1 << 30
	ans := -inf
	for i := 0; i < m; i++ {
		nums := make([]int, n)
		for j := i; j < m; j++ {
			for h := 0; h < n; h++ {
				nums[h] += matrix[j][h]
			}
			s := 0
			ts := []int{0} // prefix sums so far, kept sorted
			for _, x := range nums {
				s += x
				if p := sort.SearchInts(ts, s-k); p < len(ts) {
					ans = max(ans, s-ts[p])
				}
				p := sort.SearchInts(ts, s)
				ts = append(ts, 0)
				copy(ts[p+1:], ts[p:])
				ts[p] = s
			}
		}
	}
	return ans
}
