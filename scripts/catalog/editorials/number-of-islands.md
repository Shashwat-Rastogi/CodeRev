### Approach: Flood Fill

We go through the grid cell by cell. When we meet a `1`, we have found an island that was not counted before, so the answer grows by one.

Then we walk over the whole island and turn each of its cells into `0`. From a land cell we can go up, down, left and right. Because the land is gone afterwards, no later cell can count the same island again.

The walk keeps the cells it still has to visit in a list. A recursive version is shorter, but on a grid with $300 \times 300$ cells of land it can go 90,000 calls deep, which is more than some languages allow. A cell is turned into `0` at the moment it is put on the list, so that it is never added twice.

With $m$ rows and $n$ columns, the time complexity is $O(m \times n)$, because every cell is put on the list at most once. The space complexity is $O(m \times n)$.

#### Python3

```python
class Solution:
    def numIslands(self, grid: List[List[str]]) -> int:
        rows, columns = len(grid), len(grid[0])
        islands = 0
        for r in range(rows):
            for c in range(columns):
                if grid[r][c] != "1":
                    continue
                islands += 1
                grid[r][c] = "0"
                waiting = [(r, c)]
                while waiting:
                    y, x = waiting.pop()
                    for a, b in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                        if 0 <= a < rows and 0 <= b < columns and grid[a][b] == "1":
                            grid[a][b] = "0"
                            waiting.append((a, b))
        return islands
```

#### Java

```java
class Solution {
    public int numIslands(char[][] grid) {
        int rows = grid.length, columns = grid[0].length;
        int[][] steps = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int islands = 0;
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < columns; c++) {
                if (grid[r][c] != '1') {
                    continue;
                }
                islands++;
                grid[r][c] = '0';
                Deque<int[]> waiting = new ArrayDeque<>();
                waiting.push(new int[] {r, c});
                while (!waiting.isEmpty()) {
                    int[] cell = waiting.pop();
                    for (int[] step : steps) {
                        int a = cell[0] + step[0], b = cell[1] + step[1];
                        if (a >= 0 && a < rows && b >= 0 && b < columns && grid[a][b] == '1') {
                            grid[a][b] = '0';
                            waiting.push(new int[] {a, b});
                        }
                    }
                }
            }
        }
        return islands;
    }
}
```

#### C++

```cpp
class Solution {
public:
    int numIslands(vector<vector<char>>& grid) {
        int rows = grid.size(), columns = grid[0].size();
        const int steps[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int islands = 0;
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < columns; c++) {
                if (grid[r][c] != '1') {
                    continue;
                }
                islands++;
                grid[r][c] = '0';
                vector<pair<int, int>> waiting = {{r, c}};
                while (!waiting.empty()) {
                    auto [y, x] = waiting.back();
                    waiting.pop_back();
                    for (auto& step : steps) {
                        int a = y + step[0], b = x + step[1];
                        if (a >= 0 && a < rows && b >= 0 && b < columns && grid[a][b] == '1') {
                            grid[a][b] = '0';
                            waiting.push_back({a, b});
                        }
                    }
                }
            }
        }
        return islands;
    }
};
```

#### Go

```go
func numIslands(grid [][]byte) int {
	rows, columns := len(grid), len(grid[0])
	steps := [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
	islands := 0
	for r := 0; r < rows; r++ {
		for c := 0; c < columns; c++ {
			if grid[r][c] != '1' {
				continue
			}
			islands++
			grid[r][c] = '0'
			waiting := [][2]int{{r, c}}
			for len(waiting) > 0 {
				cell := waiting[len(waiting)-1]
				waiting = waiting[:len(waiting)-1]
				for _, step := range steps {
					a, b := cell[0]+step[0], cell[1]+step[1]
					if a >= 0 && a < rows && b >= 0 && b < columns && grid[a][b] == '1' {
						grid[a][b] = '0'
						waiting = append(waiting, [2]int{a, b})
					}
				}
			}
		}
	}
	return islands
}
```

#### JavaScript

```js
function numIslands(grid) {
  const rows = grid.length;
  const columns = grid[0].length;
  let islands = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (grid[r][c] !== '1') continue;
      islands++;
      grid[r][c] = '0';
      const waiting = [[r, c]];
      while (waiting.length > 0) {
        const [y, x] = waiting.pop();
        for (const [a, b] of [[y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]]) {
          if (a >= 0 && a < rows && b >= 0 && b < columns && grid[a][b] === '1') {
            grid[a][b] = '0';
            waiting.push([a, b]);
          }
        }
      }
    }
  }
  return islands;
}
```
