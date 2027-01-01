/** Java 13-compatible driver that calls the solution through reflection. */
export const JAVA_PRELUDE = 'import java.util.*; import java.util.function.*; import java.util.stream.*; import java.math.*; ';

export const JAVA_NODES = {
  TreeNode: 'class TreeNode { int val; TreeNode left; TreeNode right; TreeNode() {} TreeNode(int val) { this.val = val; } TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; } }\n',
  ListNode: 'class ListNode { int val; ListNode next; ListNode() {} ListNode(int val) { this.val = val; } ListNode(int val, ListNode next) { this.val = val; this.next = next; } }\n',
};

export const JAVA_HARNESS = String.raw`
public class Main {
    static String text; static int at; static int cycle = -1;

    static Object parse() {
        skip(); char c = text.charAt(at);
        if (c == '[') {
            java.util.List<Object> list = new java.util.ArrayList<>(); at++; skip();
            while (text.charAt(at) != ']') { list.add(parse()); skip(); if (text.charAt(at) == ',') at++; skip(); }
            at++; return list;
        }
        if (c == '"') {
            StringBuilder out = new StringBuilder(); at++;
            while (text.charAt(at) != '"') {
                char d = text.charAt(at++);
                if (d == '\\') {
                    d = text.charAt(at++);
                    if (d == 'n') d = '\n'; else if (d == 't') d = '\t'; else if (d == 'r') d = '\r'; else if (d == 'b') d = '\b'; else if (d == 'f') d = '\f';
                    else if (d == 'u') { d = (char) Integer.parseInt(text.substring(at, at + 4), 16); at += 4; }
                }
                out.append(d);
            }
            at++; return out.toString();
        }
        int start = at;
        while (at < text.length() && ",]} \n".indexOf(text.charAt(at)) < 0) at++;
        String token = text.substring(start, at);
        if (token.equals("null")) return null;
        if (token.equals("true")) return true;
        if (token.equals("false")) return false;
        return new java.math.BigDecimal(token);
    }
    static void skip() { while (at < text.length() && Character.isWhitespace(text.charAt(at))) at++; }

    static java.lang.reflect.Field field(Class<?> type, String name) throws Exception {
        java.lang.reflect.Field f = type.getDeclaredField(name); f.setAccessible(true); return f;
    }
    static Object node(Class<?> type, Object value) throws Exception {
        Object made = null;
        for (java.lang.reflect.Constructor<?> c : type.getDeclaredConstructors()) {
            c.setAccessible(true);
            if (c.getParameterCount() == 1) { made = c.newInstance(convert(value, int.class)); break; }
            if (c.getParameterCount() == 0) made = c.newInstance();
        }
        if (made == null) throw new IllegalStateException(type.getName() + " needs a constructor taking a single int.");
        field(type, "val").set(made, convert(value, int.class)); return made;
    }
    static Object convert(Object value, java.lang.reflect.Type target) throws Exception {
        if (target instanceof java.lang.reflect.ParameterizedType) {
            java.lang.reflect.Type item = ((java.lang.reflect.ParameterizedType) target).getActualTypeArguments()[0];
            java.util.List<Object> out = new java.util.ArrayList<>();
            for (Object entry : (java.util.List<?>) value) out.add(convert(entry, item));
            return out;
        }
        if (!(target instanceof Class)) return value;
        Class<?> type = (Class<?>) target;
        if (type.isArray()) {
            java.util.List<?> items = (java.util.List<?>) value;
            Object out = java.lang.reflect.Array.newInstance(type.getComponentType(), items.size());
            for (int i = 0; i < items.size(); i++) java.lang.reflect.Array.set(out, i, convert(items.get(i), type.getComponentType()));
            return out;
        }
        if (type.getSimpleName().equals("TreeNode")) {
            java.util.List<?> v = value instanceof java.util.List ? (java.util.List<?>) value : java.util.Collections.singletonList(value);
            if (v.isEmpty() || v.get(0) == null) return null;
            Object root = node(type, v.get(0)); java.util.Queue<Object> queue = new java.util.LinkedList<>(); queue.add(root);
            for (int i = 1; i < v.size() && !queue.isEmpty();) {
                Object parent = queue.poll();
                for (String side : new String[] {"left", "right"}) {
                    if (i < v.size() && v.get(i) != null) { Object child = node(type, v.get(i)); field(type, side).set(parent, child); queue.add(child); }
                    i++;
                }
            }
            return root;
        }
        if (type.getSimpleName().equals("ListNode")) {
            if (value == null) return null;
            java.util.List<Object> nodes = new java.util.ArrayList<>();
            for (Object entry : (java.util.List<?>) value) {
                Object next = node(type, entry);
                if (!nodes.isEmpty()) field(type, "next").set(nodes.get(nodes.size() - 1), next);
                nodes.add(next);
            }
            if (cycle >= 0 && cycle < nodes.size()) field(type, "next").set(nodes.get(nodes.size() - 1), nodes.get(cycle));
            return nodes.isEmpty() ? null : nodes.get(0);
        }
        if (value == null) return null;
        String s = value.toString();
        if (type == int.class || type == Integer.class) return new java.math.BigDecimal(s).intValueExact();
        if (type == long.class || type == Long.class) return new java.math.BigDecimal(s).longValueExact();
        if (type == double.class || type == Double.class) return Double.parseDouble(s);
        if (type == float.class || type == Float.class) return Float.parseFloat(s);
        if (type == boolean.class || type == Boolean.class) return Boolean.parseBoolean(s);
        if (type == char.class || type == Character.class) return s.charAt(0);
        if (type == String.class) return s;
        return value;
    }
    static void quote(String value, StringBuilder out) {
        out.append('"');
        for (char c : value.toCharArray()) {
            if (c == '"' || c == '\\') out.append('\\').append(c);
            else if (c == '\n') out.append("\\n"); else if (c == '\t') out.append("\\t"); else if (c == '\r') out.append("\\r");
            else out.append(c);
        }
        out.append('"');
    }
    static void show(Object value, StringBuilder out) throws Exception {
        if (value == null) { out.append("null"); return; }
        Class<?> type = value.getClass();
        if (type.isArray()) {
            out.append('[');
            for (int i = 0; i < java.lang.reflect.Array.getLength(value); i++) { if (i > 0) out.append(','); show(java.lang.reflect.Array.get(value, i), out); }
            out.append(']');
        } else if (value instanceof Iterable) {
            out.append('['); boolean first = true;
            for (Object item : (Iterable<?>) value) { if (!first) out.append(','); first = false; show(item, out); }
            out.append(']');
        } else if (type.getSimpleName().equals("TreeNode")) {
            java.util.List<Object> nodes = new java.util.ArrayList<>(); nodes.add(value); java.util.List<Object> values = new java.util.ArrayList<>();
            for (int i = 0; i < nodes.size(); i++) {
                Object n = nodes.get(i); values.add(n == null ? null : field(type, "val").get(n));
                if (n != null) { nodes.add(field(type, "left").get(n)); nodes.add(field(type, "right").get(n)); }
            }
            while (!values.isEmpty() && values.get(values.size() - 1) == null) values.remove(values.size() - 1);
            show(values, out);
        } else if (type.getSimpleName().equals("ListNode")) {
            java.util.Set<Object> seen = java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<>()); java.util.List<Object> values = new java.util.ArrayList<>();
            for (Object n = value; n != null && seen.add(n); n = field(type, "next").get(n)) values.add(field(type, "val").get(n));
            show(values, out);
        } else if (value instanceof Number || value instanceof Boolean) out.append(value);
        else quote(value.toString(), out);
    }
    static java.lang.reflect.Method method(Class<?> type, String name, int arity) {
        java.lang.reflect.Method found = null;
        for (java.lang.reflect.Method m : type.getDeclaredMethods()) {
            if (!m.getName().equals(name) || m.isSynthetic()) continue;
            if (found == null || m.getParameterCount() == arity) found = m;
        }
        if (found == null) throw new IllegalStateException(type.getName() + " has no method named " + name + ".");
        found.setAccessible(true); return found;
    }
    static Object[] arguments(java.lang.reflect.Executable target, java.util.List<?> values) throws Exception {
        java.lang.reflect.Type[] types = target.getGenericParameterTypes();
        if (types.length == 1 && values.size() > 1) values = java.util.Collections.singletonList(values);
        if (values.size() < types.length) throw new IllegalArgumentException("Input has " + values.size() + " value(s) but the function takes " + types.length + ".");
        Object[] out = new Object[types.length];
        for (int i = 0; i < types.length; i++) out[i] = convert(values.get(i), types[i]);
        return out;
    }
    static void run() throws Exception {
        java.util.Scanner scanner = new java.util.Scanner(System.in, "UTF-8").useDelimiter("\\A");
        text = scanner.hasNext() ? scanner.next() : "[]";
        java.util.List<?> request = (java.util.List<?>) parse();
        if (!request.get(0).equals("batch")) { System.out.println(answer(request)); return; }
        int index = 0;
        for (Object one : (java.util.List<?>) request.get(2)) {
            System.out.println("\n" + request.get(1) + "S" + index); System.out.flush();
            long started = System.nanoTime();
            String result = answer((java.util.List<?>) one).toString();
            long spent = (System.nanoTime() - started) / 1000000;
            System.out.println("\n" + request.get(1) + "E" + index++ + " " + spent + "\n" + digest(result, ((java.math.BigDecimal) request.get(3)).intValue())); System.out.flush();
        }
        System.out.println("\n" + request.get(1) + "Z");
    }
    static String digest(String result, int longest) {
        byte[] bytes = result.replace(" ", "").replace(".0,", ",").replace(".0]", "]").getBytes(java.nio.charset.StandardCharsets.UTF_8);
        if (bytes.length <= longest) return result;
        java.util.zip.CRC32 crc = new java.util.zip.CRC32(); crc.update(bytes, 0, bytes.length);
        return String.format("#cf:%d:%08x", bytes.length, crc.getValue());
    }
    static StringBuilder answer(java.util.List<?> request) throws Exception {
        java.util.List<?> args = (java.util.List<?>) request.get(1);
        boolean prefix = ((java.math.BigDecimal) request.get(4)).intValue() == 1;
        cycle = ((java.math.BigDecimal) request.get(5)).intValue();
        Class<?> type = Class.forName("__CF_CLASS__");
        StringBuilder out = new StringBuilder();
        if (request.get(0).equals("design")) {
            java.util.List<?> operations = (java.util.List<?>) args.get(0), parameters = (java.util.List<?>) args.get(1);
            java.util.List<?> first = (java.util.List<?>) parameters.get(0); java.lang.reflect.Constructor<?> chosen = type.getDeclaredConstructors()[0];
            for (java.lang.reflect.Constructor<?> c : type.getDeclaredConstructors()) if (c.getParameterCount() == first.size()) chosen = c;
            chosen.setAccessible(true); Object instance = chosen.newInstance(arguments(chosen, first));
            out.append("[null");
            for (int i = 1; i < operations.size(); i++) {
                java.util.List<?> values = (java.util.List<?>) parameters.get(i);
                java.lang.reflect.Method m = method(type, (String) operations.get(i), values.size());
                out.append(','); show(m.invoke(instance, arguments(m, values)), out);
            }
            return out.append(']');
        }
        java.lang.reflect.Method m = method(type, "__CF_METHOD__", args.size());
        java.lang.reflect.Constructor<?> constructor = type.getDeclaredConstructor(); constructor.setAccessible(true);
        Object[] values = arguments(m, args);
        Object result = m.invoke(constructor.newInstance(), values);
        if (m.getReturnType() == void.class) { if (values.length > 0) result = values[0]; }
        if (prefix && result instanceof Integer) {
            out.append(result).append(", nums = [");
            for (int i = 0; i < (Integer) result; i++) { if (i > 0) out.append(','); show(java.lang.reflect.Array.get(values[0], i), out); }
            out.append(']');
        } else if (result == null && !(m.getReturnType() == String.class)) out.append("[]");
        else show(result, out);
        return out;
    }
    public static void main(String[] ignored) throws Exception {
        Throwable[] failure = new Throwable[1];
        Thread worker = new Thread(null, () -> { try { run(); } catch (java.lang.reflect.InvocationTargetException e) { failure[0] = e.getCause(); } catch (Throwable e) { failure[0] = e; } }, "solution", 1L << 26);
        worker.start(); worker.join(); System.out.flush();
        if (failure[0] != null) { failure[0].printStackTrace(); System.exit(1); }
    }
}
`;
