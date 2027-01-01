type MyCalendarTwo struct {
	diff map[int]int
}

func Constructor() MyCalendarTwo {
	return MyCalendarTwo{diff: map[int]int{}}
}

func (this *MyCalendarTwo) Book(startTime int, endTime int) bool {
	this.diff[startTime]++
	this.diff[endTime]--

	times := make([]int, 0, len(this.diff))
	for t := range this.diff {
		times = append(times, t)
	}
	sort.Ints(times)

	s := 0
	for _, t := range times {
		s += this.diff[t]
		if s > 2 {
			this.diff[startTime]--
			this.diff[endTime]++
			return false
		}
	}
	return true
}

/**
 * Your MyCalendarTwo object will be instantiated and called as such:
 * obj := Constructor();
 * param_1 := obj.Book(startTime,endTime);
 */
