import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { VISIBLE_PROBLEMS } from '@/lib/hiddenProblems';
import { DSA_TOPICS, getTopicBySlug } from '@/lib/topics';
import { DifficultyBadge } from '@/components/ui/DifficultyBadge';
import { ArrowRight, BookOpen, ChevronRight } from 'lucide-react';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);
  if (!topic) {
    return { title: 'Topic Not Found' };
  }
  return {
    title: topic.title,
    description: topic.description,
    alternates: {
      canonical: `/topics/${topic.slug}`,
    },
  };
}

export default async function TopicGuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);
  if (!topic) {
    notFound();
  }

  const allProblems = await prisma.problem.findMany({
    where: VISIBLE_PROBLEMS,
    select: {
      id: true,
      slug: true,
      title: true,
      difficulty: true,
      topicTags: true,
    },
    orderBy: { title: 'asc' },
  });

  const matchingProblems = allProblems
    .filter((p) => {
      const lower = (p.topicTags || '').toLowerCase();
      return topic.matchTags.some((tag) => lower.includes(tag.toLowerCase()));
    })
    .slice(0, 30);

  return (
    <div className="min-h-screen theme-page-bg px-4 sm:px-6 py-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs theme-muted">
          <Link href="/" className="hover:underline">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <Link href="/problems" className="hover:underline">Problems</Link>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="theme-text font-medium">{topic.name}</span>
        </nav>

        <header className="theme-card rounded-xl p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full theme-accent-badge text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>DSA Topic Guide</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold theme-text tracking-tight">{topic.title}</h1>
          <p className="text-sm sm:text-base theme-muted leading-relaxed">{topic.intro}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/problems"
              className="px-4 py-2 rounded-lg theme-btn-primary text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>Browse All Problems</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/visualizer"
              className="px-4 py-2 rounded-lg theme-btn-secondary text-xs font-semibold"
            >
              Open Algorithm Visualizer
            </Link>
          </div>
        </header>

        <section className="theme-card rounded-xl p-6 space-y-3">
          <h2 className="text-lg font-bold theme-text">Common {topic.name} Mistakes</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm theme-muted">
            {topic.commonMistakes.map((mistake) => (
              <li key={mistake}>{mistake}</li>
            ))}
          </ul>
        </section>

        <section className="theme-card rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold theme-text">Curated {topic.name} Problems</h2>
            <span className="text-xs theme-muted">{matchingProblems.length} shown</span>
          </div>
          {matchingProblems.length === 0 ? (
            <p className="text-sm theme-muted">No problems found for this topic yet.</p>
          ) : (
            <div className="divide-y theme-border">
              {matchingProblems.map((problem) => (
                <div key={problem.id} className="py-3 flex items-center justify-between gap-3">
                  <Link
                    href={`/problems/${problem.slug}`}
                    className="text-sm font-medium theme-text hover:underline truncate"
                  >
                    {problem.title}
                  </Link>
                  <DifficultyBadge difficulty={problem.difficulty} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="theme-card rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold theme-text">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {topic.faq.map((item) => (
              <div key={item.q} className="space-y-1">
                <h3 className="text-sm font-semibold theme-text">{item.q}</h3>
                <p className="text-xs sm:text-sm theme-muted">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-wrap gap-2">
          {DSA_TOPICS.filter((t) => t.slug !== topic.slug).map((other) => (
            <Link
              key={other.slug}
              href={`/topics/${other.slug}`}
              className="px-3 py-1.5 rounded-lg theme-btn-secondary text-xs font-medium"
            >
              {other.name}
            </Link>
          ))}
        </section>
      </div>
    </div>
  );
}
