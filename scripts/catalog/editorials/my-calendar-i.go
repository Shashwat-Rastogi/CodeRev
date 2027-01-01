type MyCalendar struct {
	events [][2]int // {start, end}, sorted by end
}

func Constructor() MyCalendar {
	return MyCalendar{}
}

func (this *MyCalendar) Book(startTime int, endTime int) bool {
	p := sort.Search(len(this.events), func(i int) bool { return this.events[i][1] > startTime })
	if p < len(this.events) && this.events[p][0] < endTime {
		return false
	}
	this.events = append(this.events, [2]int{})
	copy(this.events[p+1:], this.events[p:])
	this.events[p] = [2]int{startTime, endTime}
	return true
}

/**
 * Your MyCalendar object will be instantiated and called as such:
 * obj := Constructor();
 * param_1 := obj.Book(startTime,endTime);
 */
