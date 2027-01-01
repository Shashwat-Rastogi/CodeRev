/** What the question list shows, kept in the address so Back, refresh and shared links keep it. */
export interface CatalogQuery {
  search: string;
  /** ALL, EASY, MEDIUM, HARD or VISUALIZED */
  difficulty: string;
  topic: string;
  /** Only signed-in users have a status: '', 'solved' or 'unsolved'. */
  status: string;
  page: number;
}

export const ALL_TOPICS = 'All Topics';
export const TOPIC_OPTIONS = [
  ALL_TOPICS, 'Arrays & Hashing', 'Two Pointers', 'Sliding Window', 'Binary Search', 'Prefix Sum', 'Stack',
  'Linked List', 'Trees', 'Tries', 'Heap', 'Graphs', 'BFS', 'DFS', 'Union Find', 'Dynamic Programming',
  'Backtracking', 'Greedy', 'Intervals', 'Bit Manipulation', 'Math',
];
export const DIFFICULTY_OPTIONS = ['ALL', 'EASY', 'MEDIUM', 'HARD', 'VISUALIZED'];

export function parseCatalogQuery(params: { get(name: string): string | null }): CatalogQuery {
  const difficulty = (params.get('difficulty') ?? '').toUpperCase();
  const topic = params.get('topic') ?? '';
  const status = params.get('status') ?? '';
  const page = Number.parseInt(params.get('page') ?? '', 10);
  return {
    search: (params.get('search') ?? '').slice(0, 160),
    difficulty: DIFFICULTY_OPTIONS.includes(difficulty) ? difficulty : 'ALL',
    topic: TOPIC_OPTIONS.includes(topic) ? topic : ALL_TOPICS,
    status: status === 'solved' || status === 'unsolved' ? status : '',
    page: Number.isFinite(page) ? Math.min(1000, Math.max(1, page)) : 1,
  };
}

/** The address for a query, without anything that is at its default. */
export function catalogQueryString(query: CatalogQuery): string {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.difficulty !== 'ALL') params.set('difficulty', query.difficulty.toLowerCase());
  if (query.topic !== ALL_TOPICS) params.set('topic', query.topic);
  if (query.status) params.set('status', query.status);
  if (query.page > 1) params.set('page', String(query.page));
  return params.toString();
}
