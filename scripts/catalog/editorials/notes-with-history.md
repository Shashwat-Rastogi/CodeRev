### Approach: Hash Table and Binary Search

A hash table leads from a title to the history of that note. Since the saving times only ever grow, we can simply add every new version at the end, and each history is sorted by time without any extra work.

To read a note at some moment, we need the last version whose time is not after that moment. In a sorted history a binary search finds the number of versions with such a time. If this number is zero, the note did not exist yet. Otherwise the version we want is the last one of them.

Saving takes $O(1)$ time, and reading takes $O(\log m)$ for a note with $m$ versions. The space complexity is $O(n)$ for $n$ saved versions.

#### Python3

```python
from bisect import bisect_right
from collections import defaultdict


class NoteStore:
    def __init__(self):
        self.times = defaultdict(list)
        self.texts = defaultdict(list)

    def save(self, title: str, text: str, time: int) -> None:
        self.times[title].append(time)
        self.texts[title].append(text)

    def read(self, title: str, time: int) -> str:
        versions = bisect_right(self.times[title], time)
        return self.texts[title][versions - 1] if versions else ""
```

#### Java

```java
class NoteStore {
    private final Map<String, TreeMap<Integer, String>> notes = new HashMap<>();

    public NoteStore() {
    }

    public void save(String title, String text, int time) {
        notes.computeIfAbsent(title, key -> new TreeMap<>()).put(time, text);
    }

    public String read(String title, int time) {
        TreeMap<Integer, String> history = notes.get(title);
        Map.Entry<Integer, String> version = history == null ? null : history.floorEntry(time);
        return version == null ? "" : version.getValue();
    }
}
```

#### C++

```cpp
class NoteStore {
    unordered_map<string, vector<pair<int, string>>> notes;

public:
    NoteStore() {}

    void save(string title, string text, int time) {
        notes[title].push_back({time, text});
    }

    string read(string title, int time) {
        auto& history = notes[title];
        int low = 0, high = history.size();
        while (low < high) {
            int middle = (low + high) / 2;
            if (history[middle].first <= time) {
                low = middle + 1;
            } else {
                high = middle;
            }
        }
        return low ? history[low - 1].second : "";
    }
};
```
