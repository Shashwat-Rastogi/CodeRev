### Approach: A Stack for Each Direction

The last change is the first one to be taken back, and the last one taken back is the first one to be repeated. Both follow the rule "last in, first out", so we use one stack for each.

The first stack holds the lines as they were before each change, the second one the lines that were left by an undo.

- A change puts the current line on the first stack, replaces the line and clears the second stack.
- `undo` puts the current line on the second stack and continues with the line from the top of the first one.
- `redo` does the same in the other direction.

Keeping whole lines is simple, and in most languages a line is only stored once even if it is referred to several times. If the lines were very long, one could store only the added or removed text instead.

For a line of length $L$, each change takes $O(L)$ time, while undo and redo take $O(1)$ where lines are not copied. With $n$ calls, the space complexity is $O(n \times L)$.

#### Python3

```python
class LineEditor:
    def __init__(self):
        self.line = ""
        self.past = []
        self.future = []

    def _change(self, line: str) -> None:
        self.past.append(self.line)
        self.future.clear()
        self.line = line

    def write(self, text: str) -> None:
        self._change(self.line + text)

    def erase(self, count: int) -> None:
        self._change(self.line[: max(0, len(self.line) - count)])

    def undo(self) -> bool:
        if not self.past:
            return False
        self.future.append(self.line)
        self.line = self.past.pop()
        return True

    def redo(self) -> bool:
        if not self.future:
            return False
        self.past.append(self.line)
        self.line = self.future.pop()
        return True

    def show(self) -> str:
        return self.line
```

#### Java

```java
class LineEditor {
    private String line = "";
    private final Deque<String> past = new ArrayDeque<>();
    private final Deque<String> future = new ArrayDeque<>();

    public LineEditor() {
    }

    private void change(String next) {
        past.push(line);
        future.clear();
        line = next;
    }

    public void write(String text) {
        change(line + text);
    }

    public void erase(int count) {
        change(line.substring(0, Math.max(0, line.length() - count)));
    }

    public boolean undo() {
        if (past.isEmpty()) {
            return false;
        }
        future.push(line);
        line = past.pop();
        return true;
    }

    public boolean redo() {
        if (future.isEmpty()) {
            return false;
        }
        past.push(line);
        line = future.pop();
        return true;
    }

    public String show() {
        return line;
    }
}
```

#### C++

```cpp
class LineEditor {
    string line;
    vector<string> past, future;

    void change(string next) {
        past.push_back(line);
        future.clear();
        line = next;
    }

public:
    LineEditor() {}

    void write(string text) {
        change(line + text);
    }

    void erase(int count) {
        change(line.substr(0, max(0, (int) line.size() - count)));
    }

    bool undo() {
        if (past.empty()) {
            return false;
        }
        future.push_back(line);
        line = past.back();
        past.pop_back();
        return true;
    }

    bool redo() {
        if (future.empty()) {
            return false;
        }
        past.push_back(line);
        line = future.back();
        future.pop_back();
        return true;
    }

    string show() {
        return line;
    }
};
```
