func evalRPN(tokens []string) int {
	stk := []int{}
	for _, token := range tokens {
		if len(token) > 1 || token[0] >= '0' && token[0] <= '9' {
			num, _ := strconv.Atoi(token)
			stk = append(stk, num)
			continue
		}
		n := len(stk)
		x, y := stk[n-2], stk[n-1]
		stk = stk[:n-2]
		switch token {
		case "+":
			stk = append(stk, x+y)
		case "-":
			stk = append(stk, x-y)
		case "*":
			stk = append(stk, x*y)
		default:
			stk = append(stk, x/y)
		}
	}
	return stk[0]
}
