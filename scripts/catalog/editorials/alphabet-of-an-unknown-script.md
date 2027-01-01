### Approach: Topological Sort

Only neighbouring words need to be compared. For two neighbours we look for the first position where they differ. The letter of the upper word comes before the letter of the lower word. The letters after this position tell us nothing. If there is no such position, the upper word must not be the longer one, otherwise the dictionary is broken and the answer is the empty string.

Now we have rules of the form "this letter comes before that one". For every letter we count how many different letters must come before it. A letter with the count 0 can be written next. We write it and lower the count of all letters that had to wait for it.

To get the first sequence in English dictionary order, we always write the smallest letter that is available, so we keep the available letters in a priority queue.

If some letters are never available, their rules contradict each other in a circle, and the answer is the empty string.

With $L$ letters in all words together, the time complexity is $O(L)$, because there are at most 26 different letters and $26^2$ rules. The space complexity is $O(1)$ for the same reason.

#### Python3

```python
from heapq import heapify, heappop, heappush


class Solution:
    def scriptAlphabet(self, words: list[str]) -> str:
        after = {letter: set() for word in words for letter in word}
        waiting = {letter: 0 for letter in after}
        for upper, lower in zip(words, words[1:]):
            for a, b in zip(upper, lower):
                if a != b:
                    if b not in after[a]:
                        after[a].add(b)
                        waiting[b] += 1
                    break
            else:
                if len(upper) > len(lower):
                    return ""

        ready = [letter for letter in waiting if waiting[letter] == 0]
        heapify(ready)
        alphabet = []
        while ready:
            letter = heappop(ready)
            alphabet.append(letter)
            for other in after[letter]:
                waiting[other] -= 1
                if waiting[other] == 0:
                    heappush(ready, other)
        return "".join(alphabet) if len(alphabet) == len(after) else ""
```

#### Java

```java
class Solution {
    public String scriptAlphabet(String[] words) {
        boolean[][] before = new boolean[26][26];
        boolean[] used = new boolean[26];
        int[] waiting = new int[26];
        int letters = 0;
        for (String word : words) {
            for (char c : word.toCharArray()) {
                if (!used[c - 'a']) {
                    used[c - 'a'] = true;
                    letters++;
                }
            }
        }
        for (int i = 1; i < words.length; i++) {
            String upper = words[i - 1], lower = words[i];
            int k = 0, shorter = Math.min(upper.length(), lower.length());
            while (k < shorter && upper.charAt(k) == lower.charAt(k)) {
                k++;
            }
            if (k == shorter) {
                if (upper.length() > lower.length()) {
                    return "";
                }
                continue;
            }
            int a = upper.charAt(k) - 'a', b = lower.charAt(k) - 'a';
            if (!before[a][b]) {
                before[a][b] = true;
                waiting[b]++;
            }
        }
        PriorityQueue<Integer> ready = new PriorityQueue<>();
        for (int c = 0; c < 26; c++) {
            if (used[c] && waiting[c] == 0) {
                ready.add(c);
            }
        }
        StringBuilder alphabet = new StringBuilder();
        while (!ready.isEmpty()) {
            int letter = ready.poll();
            alphabet.append((char) ('a' + letter));
            for (int other = 0; other < 26; other++) {
                if (before[letter][other] && --waiting[other] == 0) {
                    ready.add(other);
                }
            }
        }
        return alphabet.length() == letters ? alphabet.toString() : "";
    }
}
```

#### C++

```cpp
class Solution {
public:
    string scriptAlphabet(vector<string>& words) {
        map<char, set<char>> after;
        map<char, int> waiting;
        for (auto& word : words) {
            for (char c : word) {
                after[c];
                waiting[c] = 0;
            }
        }
        for (size_t i = 1; i < words.size(); i++) {
            string& upper = words[i - 1];
            string& lower = words[i];
            size_t k = 0, shorter = min(upper.size(), lower.size());
            while (k < shorter && upper[k] == lower[k]) {
                k++;
            }
            if (k == shorter) {
                if (upper.size() > lower.size()) {
                    return "";
                }
            } else if (after[upper[k]].insert(lower[k]).second) {
                waiting[lower[k]]++;
            }
        }
        priority_queue<char, vector<char>, greater<char>> ready;
        for (auto& [letter, count] : waiting) {
            if (count == 0) {
                ready.push(letter);
            }
        }
        string alphabet;
        while (!ready.empty()) {
            char letter = ready.top();
            ready.pop();
            alphabet += letter;
            for (char other : after[letter]) {
                if (--waiting[other] == 0) {
                    ready.push(other);
                }
            }
        }
        return alphabet.size() == after.size() ? alphabet : "";
    }
};
```
