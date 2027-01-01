/**
 * "Catch the Bug": code that looks finished and passes its example, with one wrong line in it.
 * `npm run test:understanding` checks that every bug fails, and that every fix passes.
 */
export type BugKind = 'boundary' | 'edge' | 'start' | 'logic';
export type BugLanguage = 'python' | 'cpp';

interface Version {
  /** The code as shown, with the bug in it. */
  code: string;
  /** The wrong line without its indentation. It appears exactly once in `code`. */
  wrong: string;
  right: string;
}

interface Bug {
  /** Matches the catalog, because the judge finds the function by the problem it belongs to. */
  id: string;
  title: string;
  kind: BugKind;
  task: string;
  why: string;
  example: { input: string; output: string };
  /** The first one always fails with the bug in place. */
  tests: Array<{ input: string; output: string }>;
  versions: Record<BugLanguage, Version>;
}

export const BUGS: Bug[] = [
  {
    id: 'binary-search',
    title: 'Binary Search',
    kind: 'boundary',
    task: 'Return the index of target in the sorted list nums, or -1 when it is not there.',
    why: 'When left and right meet, one item is still unchecked. Stopping at < skips it, so a list with one item is never searched.',
    example: { input: 'nums = [-1,0,3,5,9,12], target = 9', output: '4' },
    tests: [{ input: 'nums = [5], target = 5', output: '0' }, { input: 'nums = [1,3,5], target = 2', output: '-1' }],
    versions: {
      python: {
        code: `class Solution:
    def search(self, nums, target):
        left, right = 0, len(nums) - 1
        while left < right:
            mid = (left + right) // 2
            if nums[mid] == target:
                return mid
            if nums[mid] < target:
                left = mid + 1
            else:
                right = mid - 1
        return -1`,
        wrong: 'while left < right:',
        right: 'while left <= right:',
      },
      cpp: {
        code: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int left = 0, right = (int)nums.size() - 1;
        while (left < right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) left = mid + 1;
            else right = mid - 1;
        }
        return -1;
    }
};`,
        wrong: 'while (left < right) {',
        right: 'while (left <= right) {',
      },
    },
  },
  {
    id: 'maximum-subarray',
    title: 'Maximum Subarray',
    kind: 'start',
    task: 'Return the largest sum of any run of neighbouring numbers in nums. The run must hold at least one number.',
    why: 'Starting best at 0 allows an empty run. When every number is negative, the answer should be negative too, so start from the first number.',
    example: { input: 'nums = [-2,1,-3,4,-1,2,1,-5,4]', output: '6' },
    tests: [{ input: 'nums = [-3,-1,-2]', output: '-1' }, { input: 'nums = [5,4,-1,7,8]', output: '23' }],
    versions: {
      python: {
        code: `class Solution:
    def maxSubArray(self, nums):
        best = 0
        current = 0
        for num in nums:
            current = max(num, current + num)
            best = max(best, current)
        return best`,
        wrong: 'best = 0',
        right: 'best = nums[0]',
      },
      cpp: {
        code: `class Solution {
public:
    int maxSubArray(vector<int>& nums) {
        int best = 0;
        int current = 0;
        for (int num : nums) {
            current = max(num, current + num);
            best = max(best, current);
        }
        return best;
    }
};`,
        wrong: 'int best = 0;',
        right: 'int best = nums[0];',
      },
    },
  },
  {
    id: 'valid-parentheses',
    title: 'Valid Parentheses',
    kind: 'edge',
    task: 'Return true when every bracket in s is closed by the same type, in the right order.',
    why: 'Reaching the end only proves that nothing was closed wrongly. Brackets that were opened and never closed are still on the stack.',
    example: { input: 's = "()[]{}"', output: 'true' },
    tests: [{ input: 's = "(("', output: 'false' }, { input: 's = "(]"', output: 'false' }],
    versions: {
      python: {
        code: `class Solution:
    def isValid(self, s):
        pairs = {')': '(', ']': '[', '}': '{'}
        stack = []
        for char in s:
            if char not in pairs:
                stack.append(char)
            elif not stack or stack.pop() != pairs[char]:
                return False
        return True`,
        wrong: 'return True',
        right: 'return not stack',
      },
      cpp: {
        code: `class Solution {
public:
    bool isValid(string s) {
        unordered_map<char, char> pairs = {{')', '('}, {']', '['}, {'}', '{'}};
        stack<char> open;
        for (char c : s) {
            if (!pairs.count(c)) {
                open.push(c);
            } else {
                if (open.empty() || open.top() != pairs[c]) return false;
                open.pop();
            }
        }
        return true;
    }
};`,
        wrong: 'return true;',
        right: 'return open.empty();',
      },
    },
  },
  {
    id: 'longest-substring-without-repeating-characters',
    title: 'Longest Substring Without Repeating Characters',
    kind: 'logic',
    task: 'Return the length of the longest part of s in which no character repeats.',
    why: 'The last place a character was seen can be before the window. Jumping there moves left backwards and lets old repeats in again.',
    example: { input: 's = "abcabcbb"', output: '3' },
    tests: [{ input: 's = "abba"', output: '2' }, { input: 's = "pwwkew"', output: '3' }],
    versions: {
      python: {
        code: `class Solution:
    def lengthOfLongestSubstring(self, s):
        last = {}
        left = 0
        best = 0
        for right, char in enumerate(s):
            if char in last:
                left = last[char] + 1
            last[char] = right
            best = max(best, right - left + 1)
        return best`,
        wrong: 'if char in last:',
        right: 'if char in last and last[char] >= left:',
      },
      cpp: {
        code: `class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        unordered_map<char, int> last;
        int left = 0, best = 0;
        for (int right = 0; right < (int)s.size(); right++) {
            if (last.count(s[right])) {
                left = last[s[right]] + 1;
            }
            last[s[right]] = right;
            best = max(best, right - left + 1);
        }
        return best;
    }
};`,
        wrong: 'if (last.count(s[right])) {',
        right: 'if (last.count(s[right]) && last[s[right]] >= left) {',
      },
    },
  },
  {
    id: 'merge-intervals',
    title: 'Merge Intervals',
    kind: 'edge',
    task: 'Merge every pair of intervals that overlap, and return the intervals that are left.',
    why: 'An interval can sit fully inside the one before it. Copying its end then makes the merged interval shorter, so keep the larger end.',
    example: { input: 'intervals = [[1,3],[2,6],[8,10],[15,18]]', output: '[[1,6],[8,10],[15,18]]' },
    tests: [{ input: 'intervals = [[1,9],[2,3]]', output: '[[1,9]]' }, { input: 'intervals = [[1,4],[4,5]]', output: '[[1,5]]' }],
    versions: {
      python: {
        code: `class Solution:
    def merge(self, intervals):
        intervals.sort()
        merged = [intervals[0]]
        for start, end in intervals[1:]:
            if start <= merged[-1][1]:
                merged[-1][1] = end
            else:
                merged.append([start, end])
        return merged`,
        wrong: 'merged[-1][1] = end',
        right: 'merged[-1][1] = max(merged[-1][1], end)',
      },
      cpp: {
        code: `class Solution {
public:
    vector<vector<int>> merge(vector<vector<int>>& intervals) {
        sort(intervals.begin(), intervals.end());
        vector<vector<int>> merged = {intervals[0]};
        for (auto& interval : intervals) {
            if (interval[0] <= merged.back()[1]) {
                merged.back()[1] = interval[1];
            } else {
                merged.push_back(interval);
            }
        }
        return merged;
    }
};`,
        wrong: 'merged.back()[1] = interval[1];',
        right: 'merged.back()[1] = max(merged.back()[1], interval[1]);',
      },
    },
  },
  {
    id: 'two-sum',
    title: 'Two Sum',
    kind: 'boundary',
    task: 'Return the positions of the two different items in nums that add up to target.',
    why: 'Starting the second loop at i pairs an item with itself. With 3 and a target of 6, it uses the same 3 twice.',
    example: { input: 'nums = [2,7,11,15], target = 9', output: '[0,1]' },
    tests: [{ input: 'nums = [3,2,4], target = 6', output: '[1,2]' }, { input: 'nums = [3,3], target = 6', output: '[0,1]' }],
    versions: {
      python: {
        code: `class Solution:
    def twoSum(self, nums, target):
        n = len(nums)
        for i in range(n):
            for j in range(i, n):
                if nums[i] + nums[j] == target:
                    return [i, j]
        return []`,
        wrong: 'for j in range(i, n):',
        right: 'for j in range(i + 1, n):',
      },
      cpp: {
        code: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        int n = nums.size();
        for (int i = 0; i < n; i++) {
            for (int j = i; j < n; j++) {
                if (nums[i] + nums[j] == target) return {i, j};
            }
        }
        return {};
    }
};`,
        wrong: 'for (int j = i; j < n; j++) {',
        right: 'for (int j = i + 1; j < n; j++) {',
      },
    },
  },
  {
    id: 'search-insert-position',
    title: 'Search Insert Position',
    kind: 'boundary',
    task: 'Return the position of target in the sorted list nums, or the position where it should be added.',
    why: 'A target larger than everything belongs after the last item. That position is the length of the list, so the search has to be able to reach it.',
    example: { input: 'nums = [1,3,5,6], target = 5', output: '2' },
    tests: [{ input: 'nums = [1,3,5,6], target = 7', output: '4' }, { input: 'nums = [1,3,5,6], target = 0', output: '0' }],
    versions: {
      python: {
        code: `class Solution:
    def searchInsert(self, nums, target):
        left = 0
        right = len(nums) - 1
        while left < right:
            mid = (left + right) // 2
            if nums[mid] < target:
                left = mid + 1
            else:
                right = mid
        return left`,
        wrong: 'right = len(nums) - 1',
        right: 'right = len(nums)',
      },
      cpp: {
        code: `class Solution {
public:
    int searchInsert(vector<int>& nums, int target) {
        int left = 0;
        int right = (int)nums.size() - 1;
        while (left < right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] < target) left = mid + 1;
            else right = mid;
        }
        return left;
    }
};`,
        wrong: 'int right = (int)nums.size() - 1;',
        right: 'int right = (int)nums.size();',
      },
    },
  },
  {
    id: 'coin-change',
    title: 'Coin Change',
    kind: 'edge',
    task: 'Return the fewest coins that add up to amount, or -1 when no set of coins does.',
    why: 'Some amounts cannot be made at all. The table then still holds its "impossible" value, which has to be turned into -1.',
    example: { input: 'coins = [1,2,5], amount = 11', output: '3' },
    tests: [{ input: 'coins = [2], amount = 3', output: '-1' }, { input: 'coins = [1], amount = 0', output: '0' }],
    versions: {
      python: {
        code: `class Solution:
    def coinChange(self, coins, amount):
        fewest = [0] + [amount + 1] * amount
        for total in range(1, amount + 1):
            for coin in coins:
                if coin <= total:
                    fewest[total] = min(fewest[total], fewest[total - coin] + 1)
        return fewest[amount]`,
        wrong: 'return fewest[amount]',
        right: 'return fewest[amount] if fewest[amount] <= amount else -1',
      },
      cpp: {
        code: `class Solution {
public:
    int coinChange(vector<int>& coins, int amount) {
        vector<int> fewest(amount + 1, amount + 1);
        fewest[0] = 0;
        for (int total = 1; total <= amount; total++) {
            for (int coin : coins) {
                if (coin <= total) fewest[total] = min(fewest[total], fewest[total - coin] + 1);
            }
        }
        return fewest[amount];
    }
};`,
        wrong: 'return fewest[amount];',
        right: 'return fewest[amount] <= amount ? fewest[amount] : -1;',
      },
    },
  },
  {
    id: 'plus-one',
    title: 'Plus One',
    kind: 'edge',
    task: 'The list digits holds a whole number, one digit per item. Add one to it and return its digits.',
    why: 'When every digit is 9, the loop turns them all into 0 and ends. The new 1 at the front is still missing.',
    example: { input: 'digits = [1,2,9]', output: '[1,3,0]' },
    tests: [{ input: 'digits = [9,9]', output: '[1,0,0]' }, { input: 'digits = [0]', output: '[1]' }],
    versions: {
      python: {
        code: `class Solution:
    def plusOne(self, digits):
        for i in range(len(digits) - 1, -1, -1):
            if digits[i] < 9:
                digits[i] += 1
                break
            digits[i] = 0
        return digits`,
        wrong: 'return digits',
        right: 'return digits if any(digits) else [1] + digits',
      },
      cpp: {
        code: `class Solution {
public:
    vector<int> plusOne(vector<int>& digits) {
        int i = (int)digits.size() - 1;
        while (i >= 0 && digits[i] == 9) digits[i--] = 0;
        if (i >= 0) digits[i]++;
        return digits;
    }
};`,
        wrong: 'if (i >= 0) digits[i]++;',
        right: 'if (i >= 0) digits[i]++; else digits.insert(digits.begin(), 1);',
      },
    },
  },
  {
    id: 'valid-anagram',
    title: 'Valid Anagram',
    kind: 'logic',
    task: 'Return true when t uses exactly the letters of s, each the same number of times.',
    why: 'Letters missing from s push a count below zero. Checking only for counts above zero never notices the extra letters in t.',
    example: { input: 's = "anagram", t = "nagaram"', output: 'true' },
    tests: [{ input: 's = "a", t = "ab"', output: 'false' }, { input: 's = "rat", t = "car"', output: 'false' }],
    versions: {
      python: {
        code: `class Solution:
    def isAnagram(self, s, t):
        counts = {}
        for char in s:
            counts[char] = counts.get(char, 0) + 1
        for char in t:
            counts[char] = counts.get(char, 0) - 1
        for count in counts.values():
            if count > 0:
                return False
        return True`,
        wrong: 'if count > 0:',
        right: 'if count != 0:',
      },
      cpp: {
        code: `class Solution {
public:
    bool isAnagram(string s, string t) {
        unordered_map<char, int> counts;
        for (char c : s) counts[c]++;
        for (char c : t) counts[c]--;
        for (auto& [letter, count] : counts) {
            if (count > 0) return false;
        }
        return true;
    }
};`,
        wrong: 'if (count > 0) return false;',
        right: 'if (count != 0) return false;',
      },
    },
  },
  {
    id: 'subarray-sum-equals-k',
    title: 'Subarray Sum Equals K',
    kind: 'start',
    task: 'Return how many runs of neighbouring numbers in nums add up to k.',
    why: 'A run that starts at the first item has nothing before it, which is a sum of 0. That 0 has to be counted once before the loop begins.',
    example: { input: 'nums = [5,1,2], k = 3', output: '1' },
    tests: [{ input: 'nums = [1,1,1], k = 2', output: '2' }, { input: 'nums = [1,2,3], k = 3', output: '2' }],
    versions: {
      python: {
        code: `class Solution:
    def subarraySum(self, nums, k):
        seen = {}
        total = 0
        found = 0
        for num in nums:
            total += num
            found += seen.get(total - k, 0)
            seen[total] = seen.get(total, 0) + 1
        return found`,
        wrong: 'seen = {}',
        right: 'seen = {0: 1}',
      },
      cpp: {
        code: `class Solution {
public:
    int subarraySum(vector<int>& nums, int k) {
        unordered_map<int, int> seen;
        int total = 0, found = 0;
        for (int num : nums) {
            total += num;
            if (seen.count(total - k)) found += seen[total - k];
            seen[total]++;
        }
        return found;
    }
};`,
        wrong: 'unordered_map<int, int> seen;',
        right: 'unordered_map<int, int> seen = {{0, 1}};',
      },
    },
  },
  {
    id: 'minimum-depth-of-binary-tree',
    title: 'Minimum Depth of Binary Tree',
    kind: 'edge',
    task: 'Return the number of nodes on the shortest path from the root down to a leaf. A leaf has no children.',
    why: 'A node with one child is not a leaf. The missing side counts as 0, so min picks a path that does not exist.',
    example: { input: 'root = [3,9,20,null,null,15,7]', output: '2' },
    tests: [{ input: 'root = [2,null,3,null,4]', output: '3' }, { input: 'root = [1]', output: '1' }],
    versions: {
      python: {
        code: `class Solution:
    def minDepth(self, root):
        if not root:
            return 0
        left = self.minDepth(root.left)
        right = self.minDepth(root.right)
        return 1 + min(left, right)`,
        wrong: 'return 1 + min(left, right)',
        right: 'return 1 + (min(left, right) or max(left, right))',
      },
      cpp: {
        code: `class Solution {
public:
    int minDepth(TreeNode* root) {
        if (!root) return 0;
        int left = minDepth(root->left);
        int right = minDepth(root->right);
        return 1 + min(left, right);
    }
};`,
        wrong: 'return 1 + min(left, right);',
        right: 'return 1 + (left && right ? min(left, right) : max(left, right));',
      },
    },
  },
  {
    id: 'search-in-rotated-sorted-array',
    title: 'Search in Rotated Sorted Array',
    kind: 'boundary',
    task: 'nums was sorted, then its front part was moved to the back. Return the index of target, or -1.',
    why: 'With two items left, left and mid are the same place. The left half is then one sorted item, which only <= recognises.',
    example: { input: 'nums = [4,5,6,7,0,1,2], target = 0', output: '4' },
    tests: [{ input: 'nums = [3,1], target = 1', output: '1' }, { input: 'nums = [1], target = 0', output: '-1' }],
    versions: {
      python: {
        code: `class Solution:
    def search(self, nums, target):
        left, right = 0, len(nums) - 1
        while left <= right:
            mid = (left + right) // 2
            if nums[mid] == target:
                return mid
            if nums[left] < nums[mid]:
                if nums[left] <= target < nums[mid]:
                    right = mid - 1
                else:
                    left = mid + 1
            elif nums[mid] < target <= nums[right]:
                left = mid + 1
            else:
                right = mid - 1
        return -1`,
        wrong: 'if nums[left] < nums[mid]:',
        right: 'if nums[left] <= nums[mid]:',
      },
      cpp: {
        code: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int left = 0, right = (int)nums.size() - 1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) return mid;
            if (nums[left] < nums[mid]) {
                if (nums[left] <= target && target < nums[mid]) right = mid - 1;
                else left = mid + 1;
            } else {
                if (nums[mid] < target && target <= nums[right]) left = mid + 1;
                else right = mid - 1;
            }
        }
        return -1;
    }
};`,
        wrong: 'if (nums[left] < nums[mid]) {',
        right: 'if (nums[left] <= nums[mid]) {',
      },
    },
  },
];

export interface PublicBug {
  id: string;
  title: string;
  task: string;
  example: { input: string; output: string };
  code: Record<BugLanguage, string>;
}

export const BUG_KINDS: readonly BugKind[] = ['boundary', 'edge', 'start', 'logic'];
export const isBugLanguage = (value: unknown): value is BugLanguage => value === 'python' || value === 'cpp';
export const findBug = (id: unknown) => BUGS.find((bug) => bug.id === id);

/** What the browser may see: neither the kind nor the wrong line. */
export function publicBug({ id, title, task, example, versions }: Bug): PublicBug {
  return { id, title, task, example, code: { python: versions.python.code, cpp: versions.cpp.code } };
}

/** 1-based line of the bug. */
export function bugLine(bug: Bug, language: BugLanguage): number {
  const { code, wrong } = bug.versions[language];
  return code.split('\n').findIndex((line) => line.trim() === wrong) + 1;
}

/** The code with its wrong line replaced by what the user typed. */
export function applyFix(bug: Bug, language: BugLanguage, replacement: string): string {
  const lines = bug.versions[language].code.split('\n');
  lines[bugLine(bug, language) - 1] = replacement;
  return lines.join('\n');
}
