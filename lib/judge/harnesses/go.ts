/** Go 1.13-compatible driver built on reflect. Imports are aliased so they never clash with user imports. */
export const GO_IMPORTS = '__cf_json "encoding/json"; __cf_fmt "fmt"; __cf_os "os"; __cf_reflect "reflect"; __cf_strings "strings"; __cf_crc "hash/crc32"; __cf_time "time"';

export const GO_NODES = {
  TreeNode: 'type TreeNode struct { Val int; Left *TreeNode; Right *TreeNode }\n',
  ListNode: 'type ListNode struct { Val int; Next *ListNode }\n',
};

/** Standard packages that are imported automatically when the solution refers to them. */
export const GO_AUTO_IMPORTS: Record<string, string> = {
  fmt: 'fmt', sort: 'sort', strings: 'strings', strconv: 'strconv', math: 'math', heap: 'container/heap', list: 'container/list',
  bytes: 'bytes', unicode: 'unicode', rand: 'math/rand', bits: 'math/bits', slices: 'slices', maps: 'maps', bufio: 'bufio', os: 'os', regexp: 'regexp', big: 'math/big', errors: 'errors', time: 'time', cmp: 'cmp', sync: 'sync',
};

export const GO_HARNESS = String.raw`
var __cf_cycle = -1

func __cf_fail(message string) { __cf_fmt.Fprintln(__cf_os.Stderr, message); __cf_os.Exit(1) }

func __cf_convert(value interface{}, target __cf_reflect.Type) __cf_reflect.Value {
	out := __cf_reflect.New(target).Elem()
	switch target.Kind() {
	case __cf_reflect.Slice:
		items, _ := value.([]interface{})
		out = __cf_reflect.MakeSlice(target, len(items), len(items))
		for i, item := range items { out.Index(i).Set(__cf_convert(item, target.Elem())) }
	case __cf_reflect.Ptr:
		if target.Elem().Kind() != __cf_reflect.Struct { break }
		items, isList := value.([]interface{})
		if !isList && value != nil { items = []interface{}{value} }
		if len(items) == 0 || items[0] == nil { break }
		make1 := func(item interface{}) __cf_reflect.Value {
			node := __cf_reflect.New(target.Elem()); field := node.Elem().FieldByName("Val"); field.Set(__cf_convert(item, field.Type())); return node
		}
		nodes := []__cf_reflect.Value{make1(items[0])}
		if target.Elem().Name() == "TreeNode" {
			for i, q := 1, 0; i < len(items) && q < len(nodes); q++ {
				for _, side := range []string{"Left", "Right"} {
					if i < len(items) && items[i] != nil { child := make1(items[i]); nodes[q].Elem().FieldByName(side).Set(child); nodes = append(nodes, child) }
					i++
				}
			}
		} else {
			for _, item := range items[1:] { next := make1(item); nodes[len(nodes)-1].Elem().FieldByName("Next").Set(next); nodes = append(nodes, next) }
			if __cf_cycle >= 0 && __cf_cycle < len(nodes) { nodes[len(nodes)-1].Elem().FieldByName("Next").Set(nodes[__cf_cycle]) }
		}
		return nodes[0]
	case __cf_reflect.String:
		out.SetString(__cf_fmt.Sprint(value))
	case __cf_reflect.Bool:
		flag, _ := value.(bool); out.SetBool(flag)
	default:
		if text, ok := value.(string); ok && len(text) > 0 {
			if target.Kind() == __cf_reflect.Uint8 { out.SetUint(uint64(text[0])); break }
			if target.Kind() == __cf_reflect.Int32 { out.SetInt(int64([]rune(text)[0])); break }
		}
		if err := __cf_json.Unmarshal([]byte(__cf_fmt.Sprint(value)), out.Addr().Interface()); err != nil { __cf_fail("Cannot read " + __cf_fmt.Sprint(value) + " as " + target.String()) }
		if number, ok := value.(__cf_json.Number); ok && target.Kind() == __cf_reflect.Uint8 { out.SetUint(uint64(number.String()[0])) }
	}
	return out
}

func __cf_plain(value __cf_reflect.Value) interface{} {
	switch value.Kind() {
	case __cf_reflect.Slice, __cf_reflect.Array:
		out := []interface{}{}
		for i := 0; i < value.Len(); i++ { out = append(out, __cf_plain(value.Index(i))) }
		return out
	case __cf_reflect.Uint8:
		return string(rune(value.Uint()))
	case __cf_reflect.Interface:
		if value.IsNil() { return nil }
		return __cf_plain(value.Elem())
	case __cf_reflect.Ptr:
		out := []interface{}{}
		if value.IsNil() { return out }
		if value.Elem().Kind() != __cf_reflect.Struct { return __cf_plain(value.Elem()) }
		if value.Type().Elem().Name() == "TreeNode" {
			nodes := []__cf_reflect.Value{value}
			for i := 0; i < len(nodes); i++ {
				if nodes[i].IsNil() { out = append(out, nil); continue }
				out = append(out, nodes[i].Elem().FieldByName("Val").Interface())
				nodes = append(nodes, nodes[i].Elem().FieldByName("Left"), nodes[i].Elem().FieldByName("Right"))
			}
			for len(out) > 0 && out[len(out)-1] == nil { out = out[:len(out)-1] }
			return out
		}
		seen := map[uintptr]bool{}
		for node := value; !node.IsNil() && !seen[node.Pointer()]; node = node.Elem().FieldByName("Next") {
			seen[node.Pointer()] = true; out = append(out, node.Elem().FieldByName("Val").Interface())
		}
		return out
	}
	return value.Interface()
}

func __cf_show(value interface{}) string {
	var out __cf_strings.Builder
	encoder := __cf_json.NewEncoder(&out); encoder.SetEscapeHTML(false)
	if err := encoder.Encode(value); err != nil { __cf_fail(err.Error()) }
	return __cf_strings.TrimSpace(out.String())
}

func __cf_invoke(target __cf_reflect.Value, values []interface{}) ([]__cf_reflect.Value, []__cf_reflect.Value) {
	count := target.Type().NumIn()
	if count == 1 && len(values) > 1 { values = []interface{}{values} }
	if len(values) < count { __cf_fail(__cf_fmt.Sprintf("Input has %d value(s) but the function takes %d.", len(values), count)) }
	in := make([]__cf_reflect.Value, count)
	for i := range in { in[i] = __cf_convert(values[i], target.Type().In(i)) }
	return target.Call(in), in
}

func main() {
	var request []interface{}
	decoder := __cf_json.NewDecoder(__cf_os.Stdin); decoder.UseNumber()
	if err := decoder.Decode(&request); err != nil { __cf_fail(err.Error()) }
	if request[0] != "batch" { __cf_fmt.Println(__cf_answer(request)); return }
	longest, _ := request[3].(__cf_json.Number).Int64()
	for index, one := range request[2].([]interface{}) {
		__cf_fmt.Printf("\n%sS%d\n", request[1], index)
		started := __cf_time.Now()
		text := __cf_answer(one.([]interface{}))
		spent := __cf_time.Since(started).Milliseconds()
		if packed := []byte(__cf_strings.NewReplacer(" ", "", ".0,", ",", ".0]", "]").Replace(text)); len(packed) > int(longest) {
			text = __cf_fmt.Sprintf("#cf:%d:%08x", len(packed), __cf_crc.ChecksumIEEE(packed))
		}
		__cf_fmt.Printf("\n%sE%d %d\n%s\n", request[1], index, spent, text)
	}
	__cf_fmt.Printf("\n%sZ\n", request[1])
}

func __cf_answer(request []interface{}) string {
	args := request[1].([]interface{})
	if cycle, err := request[5].(__cf_json.Number).Int64(); err == nil { __cf_cycle = int(cycle) }
	target := __cf_reflect.ValueOf(__CF_ENTRY__)
	if request[0] == "design" {
		operations, parameters := args[0].([]interface{}), args[1].([]interface{})
		made, _ := __cf_invoke(target, parameters[0].([]interface{}))
		instance := made[0]
		if instance.Kind() != __cf_reflect.Ptr { pointer := __cf_reflect.New(instance.Type()); pointer.Elem().Set(instance); instance = pointer }
		results := []interface{}{nil}
		for i := 1; i < len(operations); i++ {
			name := operations[i].(string)
			method := instance.MethodByName(__cf_strings.ToUpper(name[:1]) + name[1:])
			if !method.IsValid() { __cf_fail("Missing method " + name) }
			out, _ := __cf_invoke(method, parameters[i].([]interface{}))
			if len(out) == 0 { results = append(results, nil) } else { results = append(results, __cf_plain(out[0])) }
		}
		return __cf_show(results)
	}
	out, in := __cf_invoke(target, args)
	if len(out) == 0 {
		if len(in) > 0 { return __cf_show(__cf_plain(in[0])) }
		return ""
	}
	if request[4].(__cf_json.Number).String() == "1" && out[0].Kind() == __cf_reflect.Int {
		k := int(out[0].Int()); return __cf_fmt.Sprintf("%d, nums = %s", k, __cf_show(__cf_plain(in[0].Slice(0, k))))
	}
	return __cf_show(__cf_plain(out[0]))
}
`;
