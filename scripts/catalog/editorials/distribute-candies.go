func distributeCandies(candyType []int) int {
	s := map[int]bool{}
	for _, c := range candyType {
		s[c] = true
	}
	return min(len(candyType)>>1, len(s))
}
