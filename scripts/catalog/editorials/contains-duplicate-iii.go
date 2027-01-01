func containsNearbyAlmostDuplicate(nums []int, k int, t int) bool {
	window := []int{} // the last k numbers, kept sorted
	for i, x := range nums {
		p := sort.SearchInts(window, x-t)
		if p < len(window) && window[p] <= x+t {
			return true
		}
		p = sort.SearchInts(window, x)
		window = append(window, 0)
		copy(window[p+1:], window[p:])
		window[p] = x
		if i >= k {
			p = sort.SearchInts(window, nums[i-k])
			window = append(window[:p], window[p+1:]...)
		}
	}
	return false
}
