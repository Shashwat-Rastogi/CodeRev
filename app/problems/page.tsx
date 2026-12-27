import visualizerData from '@/public/data/visualizers.json';
import { listProblems } from '@/lib/problemList';
import { getTtlCached } from '@/lib/ttlCache';
import type { Difficulty } from '@/lib/types';
import ProblemCatalog from './ProblemCatalog';

export const dynamic = 'force-dynamic';

export default async function ProblemsPage() {
  // The same query the catalog sends for its own first page, so paging on from here is seamless.
  const firstPage = await getTtlCached('public:problems:first-page:v1', 30_000, () =>
    listProblems({ page: 1, limit: 20, prioritizeVisualizers: true }));

  return (
    <ProblemCatalog
      initialProblems={firstPage.problems.map(({ id, slug, title, difficulty, topicTags }) => ({
        id, slug, title, difficulty: difficulty as Difficulty, topicTags,
      }))}
      initialTotalPages={firstPage.totalPages}
      visualizerIds={Object.keys(visualizerData)}
    />
  );
}
