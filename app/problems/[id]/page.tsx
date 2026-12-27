import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProblemDetail } from '@/lib/problemDetail';
import type { Problem } from '@/lib/types';
import ProblemWorkspace from './ProblemWorkspace';

export const dynamic = 'force-dynamic';

type LoadResult = { status: 'ok'; problem: Problem } | { status: 'missing' } | { status: 'unavailable' };

/** Shared by the metadata and the page, so each request reads the problem once. */
const loadProblem = cache(async (id: string): Promise<LoadResult> => {
  try {
    const problem = await getProblemDetail(id, true);
    return problem ? { status: 'ok', problem: problem as Problem } : { status: 'missing' };
  } catch (error) {
    console.error(`Problem ${id} could not be loaded on the server:`, error);
    return { status: 'unavailable' };
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const result = await loadProblem(id);

  if (result.status === 'missing') {
    return { title: 'Problem Not Found', alternates: { canonical: null }, robots: { index: false } };
  }
  if (result.status === 'unavailable') {
    return { title: 'Problem Workspace', alternates: { canonical: `/problems/${id}` } };
  }

  const { title, slug, difficulty, topicTags } = result.problem;
  const level = difficulty.charAt(0) + difficulty.slice(1).toLowerCase();
  const topics = topicTags.length > 0 ? ` Topics: ${topicTags.slice(0, 3).join(', ')}.` : '';
  return {
    title: `${title} (${level})`,
    description: `Solve ${title} in Python, C++, JavaScript, Java or Go, with hints, an editorial and feedback on failed runs.${topics}`,
    alternates: { canonical: `/problems/${slug}` },
  };
}

export default async function ProblemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await loadProblem(id);
  if (result.status === 'missing') notFound();

  return (
    <ProblemWorkspace
      key={id}
      problemId={id}
      initialProblem={result.status === 'ok' ? result.problem : null}
    />
  );
}
