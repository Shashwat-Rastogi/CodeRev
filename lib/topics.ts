export interface TopicGuide {
  slug: string;
  name: string;
  matchTags: string[];
  title: string;
  description: string;
  intro: string;
  commonMistakes: string[];
  faq: Array<{ q: string; a: string }>;
}

export const DSA_TOPICS: TopicGuide[] = [
  {
    slug: 'binary-search',
    name: 'Binary Search',
    matchTags: ['Binary Search'],
    title: 'Binary Search Practice Problems & Common Mistakes',
    description: 'Master Binary Search invariants, loop bounds, and search-on-answer problems with mistake diagnosis and spaced repetition.',
    intro: 'Binary Search reduces sorted or monotonic search spaces from O(N) to O(log N). Most failures come from off-by-one loop bounds or misidentifying the monotonic predicate.',
    commonMistakes: [
      'Using left < right vs left <= right inconsistently with mid updates.',
      'Integer overflow on (left + right) / 2 in C++ and Java.',
      'Applying binary search before verifying monotonicity.',
    ],
    faq: [
      {
        q: 'When should I use left <= right vs left < right?',
        a: 'Use left <= right when returning an exact match inside the loop, and left < right when narrowing to a boundary candidate.',
      },
      {
        q: 'How does AlgoLamp help with Binary Search bugs?',
        a: 'Off-by-one misses are automatically classified as Edge Case or Implementation mistakes and scheduled in your Revision Deck.',
      },
    ],
  },
  {
    slug: 'sliding-window',
    name: 'Sliding Window',
    matchTags: ['Sliding Window'],
    title: 'Sliding Window Practice Problems & Patterns',
    description: 'Practice fixed and variable Sliding Window DSA problems in 5 languages with automated edge-case diagnosis.',
    intro: 'Sliding Window maintains a contiguous subarray or substring state in O(N) time by expanding the right pointer and shrinking the left pointer when an invariant breaks.',
    commonMistakes: [
      'Using if instead of while when shrinking the left boundary.',
      'Forgetting to update frequency maps before advancing left.',
      'Handling empty or single-character inputs incorrectly.',
    ],
    faq: [
      {
        q: 'When does Sliding Window fail?',
        a: 'When negative numbers break monotonicity of the window sum; prefix sums with a hash map are needed instead.',
      },
    ],
  },
  {
    slug: 'dynamic-programming',
    name: 'Dynamic Programming',
    matchTags: ['Dynamic Programming', 'DP'],
    title: 'Dynamic Programming Problems & State Transitions',
    description: 'Learn 1D, 2D, knapsack, and interval Dynamic Programming problems with step-by-step visualizers and mistake tracking.',
    intro: 'Dynamic Programming solves overlapping subproblems by caching state transitions. Defining the exact state meaning and base cases is critical before writing loops.',
    commonMistakes: [
      'Iterating capacity/index in the wrong direction during space optimization.',
      'Missing base cases for index 0 or empty subsequences.',
      'Recomputing subproblems without memoization, causing TLE.',
    ],
    faq: [
      {
        q: 'Should I start with top-down or bottom-up DP?',
        a: 'Start with top-down memoization to validate state transitions cleanly, then convert to bottom-up when optimizing space.',
      },
    ],
  },
  {
    slug: 'graphs',
    name: 'Graphs',
    matchTags: ['Graph', 'Graphs', 'BFS', 'DFS', 'Topological Sort'],
    title: 'Graph Algorithms: BFS, DFS & Shortest Path Problems',
    description: 'Practice BFS, DFS, cycle detection, and shortest path graph problems with interactive visualizers and complexity diagnosis.',
    intro: 'Graph problems model networks, grids, and dependencies. Choosing between BFS for unweighted shortest paths and DFS for connectivity or topological ordering is key.',
    commonMistakes: [
      'Forgetting to mark nodes visited before pushing onto a BFS queue, causing TLE.',
      'Using DFS instead of BFS for unweighted shortest-path problems.',
      'Failing to handle disconnected components.',
    ],
    faq: [
      {
        q: 'When should BFS mark a node visited?',
        a: 'Mark nodes visited when enqueuing them, not when dequeuing, to prevent duplicate queue entries.',
      },
    ],
  },
  {
    slug: 'trees',
    name: 'Trees',
    matchTags: ['Tree', 'Trees', 'Binary Tree', 'BST'],
    title: 'Binary Tree & BST Practice Problems',
    description: 'Solve Binary Tree, BST, LCA, and tree traversal problems with recursive invariant checks and spaced repetition.',
    intro: 'Tree problems rely on clear recursive subproblem contracts: decide what each node receives from its parent and what it returns upward.',
    commonMistakes: [
      'Confusing global answer tracking with the value returned to the parent.',
      'Missing null-node base cases.',
      'Validating BSTs using only immediate children instead of min/max bounds.',
    ],
    faq: [
      {
        q: 'How do I avoid BST validation bugs?',
        a: 'Pass valid (minBound, maxBound) ranges down each recursive call rather than checking only left.val < node.val < right.val.',
      },
    ],
  },
  {
    slug: 'two-pointers',
    name: 'Two Pointers',
    matchTags: ['Two Pointers'],
    title: 'Two Pointers Practice Problems & Techniques',
    description: 'Master opposite-direction and fast/slow Two Pointers problems with automated duplicate and boundary diagnosis.',
    intro: 'Two Pointers eliminates nested O(N^2) scans on sorted arrays, linked lists, and partitions by moving two indices monotonically.',
    commonMistakes: [
      'Skipping duplicate-skipping checks in 3Sum/4Sum problems.',
      'Advancing both pointers instead of only the limiting pointer.',
      'Running opposite pointers on unsorted input.',
    ],
    faq: [
      {
        q: 'Why do Two Pointers solutions often fail on duplicates?',
        a: 'Forgetting to advance past equal adjacent values after finding a valid pair produces duplicate answers.',
      },
    ],
  },
  {
    slug: 'arrays',
    name: 'Arrays',
    matchTags: ['Array', 'Arrays', 'Arrays & Hashing'],
    title: 'Array & Hashing DSA Practice Problems',
    description: 'Practice foundational Array, Prefix Sum, and Hash Map interview problems with live execution in 5 languages.',
    intro: 'Arrays and hashing form the foundation of technical interviews, turning brute-force lookups into O(N) single-pass solutions.',
    commonMistakes: [
      'Mutating an array in-place while iterating over original indices.',
      'Using an element with itself when checking complements in a hash map.',
      'Ignoring negative numbers or zero-sum edge cases.',
    ],
    faq: [
      {
        q: 'How can I avoid reusing the same index in Two Sum?',
        a: 'Check if target - num is already in the hash map before inserting the current index.',
      },
    ],
  },
];

export function getTopicBySlug(slug: string): TopicGuide | undefined {
  return DSA_TOPICS.find((t) => t.slug === slug);
}
