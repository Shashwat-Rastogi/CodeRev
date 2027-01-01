/** C++14-compatible driver. Argument types are deduced from the solution's own signature. */
export const CPP_NODES = {
  TreeNode: 'struct TreeNode { int val; TreeNode *left; TreeNode *right; TreeNode() : val(0), left(nullptr), right(nullptr) {} TreeNode(int x) : val(x), left(nullptr), right(nullptr) {} TreeNode(int x, TreeNode *l, TreeNode *r) : val(x), left(l), right(r) {} };\n',
  ListNode: 'struct ListNode { int val; ListNode *next; ListNode() : val(0), next(nullptr) {} ListNode(int x) : val(x), next(nullptr) {} ListNode(int x, ListNode *n) : val(x), next(n) {} };\n',
};

export const CPP_HARNESS = String.raw`
struct __cf_value { char kind = 'n'; std::string text; std::vector<__cf_value> items; };
static int __cf_cycle = -1;
static void __cf_fail(const std::string& message) { std::cerr << message << std::endl; std::exit(1); }
struct __cf_reader {
    const std::string& s; size_t at = 0;
    explicit __cf_reader(const std::string& text) : s(text) {}
    void skip() { while (at < s.size() && std::isspace(static_cast<unsigned char>(s[at]))) at++; }
    __cf_value read() {
        __cf_value v; skip();
        if (at >= s.size()) return v;
        if (s[at] == '[') {
            v.kind = 'a'; at++; skip();
            while (at < s.size() && s[at] != ']') { v.items.push_back(read()); skip(); if (at < s.size() && s[at] == ',') at++; skip(); }
            at++; return v;
        }
        if (s[at] == '"') {
            v.kind = 's'; at++;
            while (at < s.size() && s[at] != '"') {
                char c = s[at++];
                if (c == '\\') { c = s[at++]; if (c == 'n') c = '\n'; else if (c == 't') c = '\t'; else if (c == 'r') c = '\r'; else if (c == 'u') { c = static_cast<char>(std::stoi(s.substr(at, 4), nullptr, 16)); at += 4; } }
                v.text += c;
            }
            at++; return v;
        }
        while (at < s.size() && s[at] != ',' && s[at] != ']' && !std::isspace(static_cast<unsigned char>(s[at]))) v.text += s[at++];
        v.kind = v.text == "null" ? 'n' : 'l'; return v;
    }
};

template <typename T> struct __cf_io {
    static T from(const __cf_value& v) { std::stringstream in(v.text); T out = T(); in >> out; return out; }
    static void show(std::ostream& out, const T& value) { out << value; }
};
template <> struct __cf_io<bool> {
    static bool from(const __cf_value& v) { return v.text == "true" || v.text == "1"; }
    static void show(std::ostream& out, bool value) { out << (value ? "true" : "false"); }
};
template <> struct __cf_io<std::string> {
    static std::string from(const __cf_value& v) { return v.text; }
    static void show(std::ostream& out, const std::string& value) {
        out << '"';
        for (char c : value) { if (c == '"' || c == '\\') out << '\\' << c; else if (c == '\n') out << "\\n"; else if (c == '\t') out << "\\t"; else out << c; }
        out << '"';
    }
};
template <> struct __cf_io<char> {
    static char from(const __cf_value& v) { return v.text.empty() ? '\0' : v.text[0]; }
    static void show(std::ostream& out, char value) { __cf_io<std::string>::show(out, std::string(1, value)); }
};
template <typename T> struct __cf_io<std::vector<T>> {
    static std::vector<T> from(const __cf_value& v) { std::vector<T> out; for (const auto& item : v.items) out.push_back(__cf_io<T>::from(item)); return out; }
    static void show(std::ostream& out, const std::vector<T>& value) { out << '['; for (size_t i = 0; i < value.size(); i++) { if (i) out << ','; __cf_io<T>::show(out, value[i]); } out << ']'; }
};
__CF_NODE_IO__
template <typename Tuple, size_t... I> static Tuple __cf_read(const std::vector<__cf_value>& args, std::index_sequence<I...>) { (void)args; return Tuple{__cf_io<typename std::tuple_element<I, Tuple>::type>::from(args[I])...}; }
template <typename Tuple> static Tuple __cf_arguments(std::vector<__cf_value> args) {
    const size_t count = std::tuple_size<Tuple>::value;
    if (count == 1 && args.size() > 1) { __cf_value packed; packed.kind = 'a'; packed.items = args; args = {packed}; }
    if (args.size() < count) __cf_fail("Input has " + std::to_string(args.size()) + " value(s) but the function takes " + std::to_string(count) + ".");
    return __cf_read<Tuple>(args, std::make_index_sequence<std::tuple_size<Tuple>::value>());
}
template <typename T> static void __cf_first(std::ostream& out, const T& value, int) { __cf_io<T>::show(out, value); }
static void __cf_nothing(std::ostream& out) { out << "null"; }
template <typename T> static void __cf_prefix(std::ostream& out, const T&, int) { (void)out; }
template <typename T> static void __cf_prefix(std::ostream& out, const std::vector<T>& value, int k) { out << ", nums = "; __cf_io<std::vector<T>>::show(out, std::vector<T>(value.begin(), value.begin() + std::max(0, std::min<int>(k, value.size())))); }
template <typename Tuple, size_t N> struct __cf_inplace {
    static void show(std::ostream& out, const Tuple& values) { __cf_io<typename std::tuple_element<0, Tuple>::type>::show(out, std::get<0>(values)); }
    static void prefix(std::ostream& out, const Tuple& values, int k) { __cf_prefix(out, std::get<0>(values), k); }
};
template <typename Tuple> struct __cf_inplace<Tuple, 0> { static void show(std::ostream& out, const Tuple&) { __cf_nothing(out); } static void prefix(std::ostream&, const Tuple&, int) {} };
static inline int __cf_count(int value) { return value; }
template <typename T> static int __cf_count(const T&) { return 0; }

template <typename R> struct __cf_result {
    template <typename Call, typename Tuple> static void run(std::ostream& out, Call call, Tuple& values, bool, bool prefix) {
        auto result = call(); __cf_io<typename std::decay<R>::type>::show(out, result);
        if (prefix) __cf_inplace<Tuple, std::tuple_size<Tuple>::value>::prefix(out, values, __cf_count(result));
    }
};
template <> struct __cf_result<void> {
    template <typename Call, typename Tuple> static void run(std::ostream& out, Call call, Tuple& values, bool inplace, bool) {
        call(); if (inplace) __cf_inplace<Tuple, std::tuple_size<Tuple>::value>::show(out, values); else __cf_nothing(out);
    }
};
template <typename R, typename... A, typename Bound, size_t... I> static void __cf_apply(std::ostream& out, Bound bound, const std::vector<__cf_value>& args, bool inplace, bool prefix, std::index_sequence<I...>) {
    typedef std::tuple<typename std::decay<A>::type...> Tuple;
    Tuple values = __cf_arguments<Tuple>(args);
    __cf_result<R>::run(out, [&]() -> R { return bound(static_cast<A&&>(std::get<I>(values))...); }, values, inplace, prefix);
}
template <typename C, typename R, typename... A> static void __cf_call(std::ostream& out, C& self, R (C::*fn)(A...), const std::vector<__cf_value>& args, bool inplace, bool prefix) {
    __cf_apply<R, A...>(out, [&](A... a) -> R { return (self.*fn)(static_cast<A&&>(a)...); }, args, inplace, prefix, std::index_sequence_for<A...>());
}
template <typename C, typename R, typename... A> static void __cf_call(std::ostream& out, C& self, R (C::*fn)(A...) const, const std::vector<__cf_value>& args, bool inplace, bool prefix) {
    __cf_apply<R, A...>(out, [&](A... a) -> R { return (self.*fn)(static_cast<A&&>(a)...); }, args, inplace, prefix, std::index_sequence_for<A...>());
}
struct __cf_free {};
template <typename R, typename... A> static void __cf_call(std::ostream& out, __cf_free&, R (*fn)(A...), const std::vector<__cf_value>& args, bool inplace, bool prefix) {
    __cf_apply<R, A...>(out, [&](A... a) -> R { return fn(static_cast<A&&>(a)...); }, args, inplace, prefix, std::index_sequence_for<A...>());
}

static void __cf_answer(const __cf_value& __cf_request, std::ostream& __cf_out) {
    const std::vector<__cf_value>& __cf_args = __cf_request.items[1].items; (void)__cf_args;
    const bool __cf_with_prefix = __cf_request.items[4].text == "1"; (void)__cf_with_prefix;
    __cf_cycle = std::stoi(__cf_request.items[5].text);
__CF_MAIN__
}
static std::string __cf_digest(const std::string& text, size_t longest) {
    unsigned crc = ~0u; size_t length = 0;
    for (size_t i = 0; i < text.size(); i++) { char c = text[i]; if (c == ' ') continue; if (c == '.' && i + 2 < text.size() && text[i + 1] == '0' && (text[i + 2] == ',' || text[i + 2] == ']')) { i++; continue; } length++; crc ^= static_cast<unsigned char>(c); for (int k = 0; k < 8; k++) crc = (crc >> 1) ^ (crc & 1 ? 0xedb88320u : 0u); }
    if (length <= longest) return text;
    char out[48]; std::snprintf(out, sizeof out, "#cf:%d:%08x", static_cast<int>(length), ~crc); return out;
}

int main() {
    std::string __cf_text((std::istreambuf_iterator<char>(std::cin)), std::istreambuf_iterator<char>());
    __cf_value __cf_request = __cf_reader(__cf_text).read();
    if (__cf_request.items[0].text != "batch") {
        std::ostringstream out; out << std::setprecision(12);
        __cf_answer(__cf_request, out); std::cout << out.str() << std::endl; return 0;
    }
    const std::string& tag = __cf_request.items[1].text;
    const size_t longest = std::stoul(__cf_request.items[3].text);
    for (size_t i = 0; i < __cf_request.items[2].items.size(); i++) {
        std::cout << "\n" << tag << "S" << i << std::endl;
        std::ostringstream out; out << std::setprecision(12);
        const auto started = std::chrono::steady_clock::now();
        __cf_answer(__cf_request.items[2].items[i], out);
        const long spent = static_cast<long>(std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - started).count());
        std::fflush(stdout);
        std::cout << std::dec << "\n" << tag << "E" << i << " " << spent << "\n" << __cf_digest(out.str(), longest) << std::endl;
    }
    std::cout << "\n" << tag << "Z" << std::endl;
    return 0;
}
`;

export const CPP_NODE_IO = {
  TreeNode: String.raw`
template <> struct __cf_io<TreeNode*> {
    static TreeNode* from(const __cf_value& source) {
        std::vector<__cf_value> v = source.kind == 'a' ? source.items : std::vector<__cf_value>{source};
        if (v.empty() || v[0].kind == 'n') return nullptr;
        TreeNode* root = new TreeNode(std::stoi(v[0].text)); std::vector<TreeNode*> nodes{root};
        for (size_t i = 1, q = 0; i < v.size() && q < nodes.size(); q++) {
            if (v[i].kind != 'n') { TreeNode* child = new TreeNode(std::stoi(v[i].text)); nodes[q]->left = child; nodes.push_back(child); } i++;
            if (i < v.size() && v[i].kind != 'n') { TreeNode* child = new TreeNode(std::stoi(v[i].text)); nodes[q]->right = child; nodes.push_back(child); } i++;
        }
        return root;
    }
    static void show(std::ostream& out, TreeNode* root) {
        std::vector<std::string> values; std::vector<TreeNode*> nodes{root};
        for (size_t i = 0; i < nodes.size(); i++) {
            TreeNode* node = nodes[i];
            if (!node) { values.push_back("null"); continue; }
            values.push_back(std::to_string(node->val)); nodes.push_back(node->left); nodes.push_back(node->right);
        }
        while (!values.empty() && values.back() == "null") values.pop_back();
        out << '['; for (size_t i = 0; i < values.size(); i++) out << (i ? "," : "") << values[i]; out << ']';
    }
};
`,
  ListNode: String.raw`
template <> struct __cf_io<ListNode*> {
    static ListNode* from(const __cf_value& v) {
        std::vector<ListNode*> nodes;
        for (const auto& item : v.items) { ListNode* node = new ListNode(std::stoi(item.text)); if (!nodes.empty()) nodes.back()->next = node; nodes.push_back(node); }
        if (!nodes.empty() && __cf_cycle >= 0 && __cf_cycle < static_cast<int>(nodes.size())) nodes.back()->next = nodes[__cf_cycle];
        return nodes.empty() ? nullptr : nodes[0];
    }
    static void show(std::ostream& out, ListNode* node) {
        std::set<ListNode*> seen; out << '[';
        for (bool first = true; node && seen.insert(node).second; node = node->next, first = false) out << (first ? "" : ",") << node->val;
        out << ']';
    }
};
`,
};
