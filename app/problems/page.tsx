import { listProblems } from '@/lib/problemList';
import { ALL_TOPICS, catalogQueryString, parseCatalogQuery } from '@/lib/problemQuery';
import { getTtlCached } from '@/lib/ttlCache';
import type { Difficulty } from '@/lib/types';
import ProblemCatalog from './ProblemCatalog';

export const dynamic = 'force-dynamic';

export default async function ProblemsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  // Solved or unsolved depends on who is asking, so the browser loads that itself.
  const query = { ...parseCatalogQuery({ get: (name) => [params[name]].flat()[0] ?? null }), status: '' };
  const load = () => listProblems({
    page: query.page,
    limit: 20,
    search: query.search.trim() || undefined,
    difficulty: query.difficulty,
    topic: query.topic === ALL_TOPICS ? undefined : query.topic,
    visualizedOnly: query.difficulty === 'VISUALIZED',
    prioritizeVisualizers: true,
  });
  const queryKey = catalogQueryString(query);
  // The same query the catalog sends for its own pages, so paging on from here is seamless.
  const firstPage = await (queryKey ? load() : getTtlCached('public:problems:first-page:v2', 30_000, load));

  return (
    <ProblemCatalog
      initialProblems={firstPage.problems.map(({ id, slug, title, difficulty, topicTags }) => ({
        id, slug, title, difficulty: difficulty as Difficulty, topicTags,
      }))}
      initialTotalPages={firstPage.totalPages}
      initialQueryKey={queryKey}
    />
  );
}
