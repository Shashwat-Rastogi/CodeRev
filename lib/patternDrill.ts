/**
 * Pattern drill: read a statement with no title, tags or difficulty and pick the technique.
 *
 * The catalog's topic tags are too coarse to grade answers (most problems only carry
 * "Arrays & Hashing"), so the answer key comes from the technique named in each editorial's headings.
 */

export interface PatternInfo {
  id: string;
  name: string;
  /** What in a statement should make you think of this pattern. */
  cue: string;
  /** Matches editorial headings that name this pattern. */
  heading: RegExp;
  /** Statements matching this give the answer away. */
  giveaway?: RegExp;
}

export const PATTERNS: PatternInfo[] = [
  {
    id: 'two-pointers', name: 'Two Pointers',
    cue: 'Sorted input, pairs or partitions, or an in-place rewrite where two indices only ever move one way.',
    heading: /\b(?:two|double|three) pointers\b/i, giveaway: /\btwo pointers?\b/i,
  },
  {
    id: 'fast-slow-pointers', name: 'Fast & Slow Pointers',
    cue: 'A linked list or a repeated jump where you need the middle, a cycle, or the k-th node from the end.',
    heading: /\bfast and slow pointers\b/i,
  },
  {
    id: 'sliding-window', name: 'Sliding Window',
    cue: 'A contiguous subarray or substring, with a limit that breaks as it grows and recovers as it shrinks.',
    heading: /\bsliding window\b|滑动窗口/i, giveaway: /\bsliding window\b/i,
  },
  {
    id: 'prefix-sum', name: 'Prefix Sum',
    cue: 'Sums over many ranges, or counting subarrays with a given sum, especially with negative numbers.',
    heading: /\bprefix sum\b/i, giveaway: /\bprefix sums?\b/i,
  },
  {
    id: 'hashing', name: 'Hash Map / Set',
    cue: 'You keep asking "have I seen this before, and where or how often?"',
    heading: /\bhash (?:table|map|set)\b/i, giveaway: /\bhash ?(?:table|map|set)\b/i,
  },
  {
    id: 'binary-search', name: 'Binary Search',
    cue: 'Sorted data, an O(log n) requirement, or a yes/no condition that flips once as the answer grows.',
    heading: /\bbinary search\b(?! tree)|二分查找/i, giveaway: /\bbinary search\b(?! tree)/i,
  },
  {
    id: 'monotonic-stack', name: 'Monotonic Stack',
    cue: 'For each element, find the nearest larger or smaller one, or the span it dominates.',
    heading: /\bmonotonic stack\b/i,
  },
  {
    id: 'stack', name: 'Stack',
    cue: 'Nesting, matching pairs, or undoing the most recent thing first.',
    heading: /^(?!.*monotonic).*\bstack\b/i, giveaway: /\bstack\b/i,
  },
  {
    id: 'heap', name: 'Heap / Priority Queue',
    cue: 'You repeatedly need the smallest or largest item while the collection keeps changing.',
    heading: /\bpriority queue|\bheaps?\b/i, giveaway: /\bheap\b|\bpriority queue\b/i,
  },
  {
    id: 'bfs', name: 'Breadth-First Search',
    cue: 'Fewest steps when every move costs the same, or work done level by level.',
    heading: /\bBFS\b|\bbreadth-first\b|\blevel order traversal\b/i, giveaway: /\bbreadth[- ]first\b|\blevel order\b/i,
  },
  {
    id: 'dfs', name: 'Depth-First Search',
    cue: 'Explore a tree, grid or graph fully: connected regions, paths, or answers built from children.',
    heading: /\bDFS\b|\bdepth-first\b/i, giveaway: /\bdepth[- ]first\b/i,
  },
  {
    id: 'backtracking', name: 'Backtracking',
    cue: 'List every combination, permutation or arrangement, with small input limits.',
    heading: /\bbacktracking\b/i, giveaway: /\bbacktrack/i,
  },
  {
    id: 'dynamic-programming', name: 'Dynamic Programming',
    cue: 'Count the ways or optimise a value, where the same smaller question keeps coming back.',
    heading: /\bdynamic programming\b|\bmemoi[sz]ation\b|\bmemorized search\b|\bdigit DP\b/i, giveaway: /\bdynamic programming\b/i,
  },
  {
    id: 'greedy', name: 'Greedy',
    cue: 'Taking the best local choice never hurts later, often after sorting by the right key.',
    heading: /\bgreedy\b/i, giveaway: /\bgreedy\b/i,
  },
  {
    id: 'union-find', name: 'Union-Find',
    cue: 'Items get merged into groups and you keep asking whether two of them are connected.',
    heading: /\bunion[- ]find\b/i, giveaway: /\bunion[- ]find\b/i,
  },
  {
    id: 'topological-sort', name: 'Topological Sort',
    cue: 'Prerequisites or dependencies: order things, or detect that no valid order exists.',
    heading: /\btopological sort/i, giveaway: /\btopological\b/i,
  },
  {
    id: 'trie', name: 'Trie',
    cue: 'Many words that share prefixes, with lots of prefix lookups.',
    heading: /\btrie\b/i, giveaway: /\btrie\b/i,
  },
  {
    id: 'bit-manipulation', name: 'Bit Manipulation',
    cue: 'XOR, powers of two, or sets small enough to fit in an integer.',
    heading: /\bbit(?:wise)? (?:manipulation|operation)/i, giveaway: /\bbit manipulation\b/i,
  },
];

const PATTERN_BY_ID = new Map(PATTERNS.map((pattern) => [pattern.id, pattern]));

/** Close cousins: offering one as a wrong answer to the other would be unfair. */
const RELATED: string[][] = [
  ['dfs', 'backtracking'], ['bfs', 'dfs'], ['dfs', 'union-find'], ['bfs', 'union-find'], ['bfs', 'topological-sort'],
  ['dfs', 'topological-sort'], ['stack', 'monotonic-stack'], ['two-pointers', 'fast-slow-pointers'],
  ['two-pointers', 'sliding-window'], ['hashing', 'prefix-sum'], ['backtracking', 'dynamic-programming'],
];

export function getPattern(id: string): PatternInfo | undefined {
  return PATTERN_BY_ID.get(id);
}

function solutionHeadings(editorial: string): string[] {
  return [...editorial.matchAll(/^#{2,4}\s*(?:(?:Solution|Approach)[^:\n]*:|方法[^：\n]*：)\s*(.+)$/gim)].map((match) => match[1].trim());
}

/** Patterns named by an editorial: those in the main solution, and those in any solution. */
export function classifyEditorial(editorial: string): { primary: string[]; all: string[] } {
  const headings = solutionHeadings(editorial);
  const named = (heading: string) => PATTERNS.filter((pattern) => pattern.heading.test(heading)).map((pattern) => pattern.id);
  return {
    primary: headings.length > 0 ? named(headings[0]) : [],
    all: [...new Set(headings.flatMap(named))],
  };
}

/** The prose of the first solution, without its code. Empty when the editorial is not in English. */
export function editorialReasoning(editorial: string): string {
  const start = editorial.search(/^#{2,4}\s*(?:Solution|Approach)/im);
  if (start < 0) return '';
  const body = editorial.slice(start).replace(/^.*\n/, '');
  const end = body.search(/^#{2,4}\s|^```/m);
  const text = (end < 0 ? body : body.slice(0, end)).trim();
  return /[\u4e00-\u9fff]/.test(text) ? '' : text;
}

export interface DrillSource {
  slug: string;
  title: string;
  statement: string;
  constraints: string;
  difficulty: string;
  editorial: string;
}

export interface DrillQuestion {
  slug: string;
  title: string;
  difficulty: string;
  statement: string;
  constraints: string;
  options: Array<{ id: string; name: string }>;
  /** Every option that counts as right. */
  answers: string[];
  reasoning: string;
}

export interface DrillCandidate extends Omit<DrillSource, 'editorial'> {
  primary: string[];
  all: string[];
  reasoning: string;
}

/** Keeps problems with a clear answer that the statement does not already give away. */
export function toDrillCandidate(source: DrillSource): DrillCandidate | null {
  const { editorial, ...problem } = source;
  const { primary, all } = classifyEditorial(editorial);
  if (primary.length === 0 || source.statement.trim().length < 60) return null;
  const visible = `${source.statement}\n${source.constraints}`;
  if (all.some((id) => PATTERN_BY_ID.get(id)?.giveaway?.test(visible))) return null;
  return { ...problem, primary, all, reasoning: editorialReasoning(editorial) };
}

export type Random = () => number;

function shuffle<T>(items: T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export const OPTION_COUNT = 4;

export function buildQuestion(candidate: DrillCandidate, random: Random = Math.random): DrillQuestion {
  const answer = shuffle(candidate.primary, random)[0];
  const excluded = new Set(candidate.all);
  for (const id of candidate.all) {
    for (const pair of RELATED) if (pair.includes(id)) pair.forEach((other) => excluded.add(other));
  }
  const wrong = shuffle(PATTERNS.filter((pattern) => !excluded.has(pattern.id)), random).slice(0, OPTION_COUNT - 1);
  const options = shuffle([PATTERN_BY_ID.get(answer)!, ...wrong], random).map(({ id, name }) => ({ id, name }));
  return {
    slug: candidate.slug,
    title: candidate.title,
    difficulty: candidate.difficulty,
    statement: candidate.statement,
    constraints: candidate.constraints,
    options,
    answers: [answer],
    reasoning: candidate.reasoning,
  };
}

/**
 * Picks questions pattern by pattern, so common techniques do not crowd out rare ones.
 * Patterns in `weak` come round twice as often.
 */
export function pickQuestions(
  candidates: DrillCandidate[],
  { count, weak = [], exclude = [], random = Math.random }: { count: number; weak?: string[]; exclude?: string[]; random?: Random },
): DrillQuestion[] {
  const seen = new Set(exclude);
  const fresh = candidates.filter((candidate) => !seen.has(candidate.slug));
  const pool = fresh.length >= count ? fresh : candidates;
  const queues = new Map(PATTERNS.map((pattern) => [
    pattern.id,
    shuffle(pool.filter((candidate) => candidate.primary.includes(pattern.id)), random),
  ]));
  const picked = new Map<string, DrillQuestion>();
  const weakIds = weak.filter((id) => PATTERN_BY_ID.has(id));

  while (picked.size < count) {
    const before = picked.size;
    for (const id of shuffle([...PATTERNS.map((pattern) => pattern.id), ...weakIds], random)) {
      if (picked.size >= count) break;
      const queue = queues.get(id)!;
      let next = queue.pop();
      while (next && picked.has(next.slug)) next = queue.pop();
      // Ask about the pattern this turn was for, not another one the problem also uses.
      if (next) picked.set(next.slug, buildQuestion({ ...next, primary: [id] }, random));
    }
    if (picked.size === before) break;
  }
  return shuffle([...picked.values()], random);
}

export type DrillStats = Record<string, { right: number; wrong: number }>;

export function recordAnswer(stats: DrillStats, patternId: string, correct: boolean): DrillStats {
  const current = stats[patternId] ?? { right: 0, wrong: 0 };
  return {
    ...stats,
    [patternId]: { right: current.right + (correct ? 1 : 0), wrong: current.wrong + (correct ? 0 : 1) },
  };
}

/** Patterns answered wrong at least 40% of the time, worst first. */
export function weakPatterns(stats: DrillStats): string[] {
  return Object.entries(stats)
    .filter(([id]) => PATTERN_BY_ID.has(id))
    .map(([id, { right, wrong }]) => ({ id, missRate: wrong / Math.max(1, right + wrong) }))
    .filter(({ missRate }) => missRate >= 0.4)
    .sort((a, b) => b.missRate - a.missRate)
    .map(({ id }) => id);
}
