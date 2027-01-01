'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, ShieldCheck } from 'lucide-react';
import { DifficultyBadge } from '@/components/ui/DifficultyBadge';
import { ApiError, requestJson } from '@/lib/api';

interface Overview {
  defended: number;
  problems: Array<{ slug: string; title: string; difficulty: string; state: 'defended' | 'failed' | 'new' }>;
}

const STATE_LABELS = { defended: 'Defended', failed: 'Try again', new: 'Defend' };

export default function DefendPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    requestJson<Overview>('/api/defense', undefined, controller.signal)
      .then(setOverview)
      .catch((caught: ApiError) => { if (!controller.signal.aborted) setError(caught); });
    return () => controller.abort();
  }, []);

  return (
    <div className="min-h-screen theme-page-bg font-sans">
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="space-y-2">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight theme-text sm:text-3xl">
            <ShieldCheck className="h-6 w-6 theme-accent-text" aria-hidden="true" />
            Defend Your Code
          </h1>
          <p className="text-sm theme-muted">Accepted means it works. Defended means you understand it.</p>
        </header>

        <ol className="grid gap-3 text-sm sm:grid-cols-3">
          {[
            ['Spot it', 'AlgoLamp changes one small thing in your accepted code.'],
            ['Break it', 'You find an input where the changed code goes wrong.'],
            ['Predict it', 'You say what the code gives for one more input.'],
          ].map(([title, text], index) => (
            <li key={title} className="space-y-1 rounded-xl border theme-border theme-card p-4">
              <p className="font-bold theme-text">{index + 1}. {title}</p>
              <p className="text-xs theme-muted">{text}</p>
            </li>
          ))}
        </ol>

        {error ? (
          <div role="alert" className="space-y-4 rounded-xl border theme-border theme-card p-8 text-center">
            <p className="text-sm theme-text">{error.message}</p>
            {error.status === 401 && <Link href="/login?next=/defend" className="inline-block rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold">Sign in</Link>}
          </div>
        ) : !overview ? (
          <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm theme-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading your solved problems...
          </div>
        ) : overview.problems.length === 0 ? (
          <div className="space-y-4 rounded-xl border theme-border theme-card p-8 text-center">
            <p className="text-sm theme-text">Solve a problem first, then come back to defend it.</p>
            <Link href="/problems" className="inline-block rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold">Choose a problem</Link>
          </div>
        ) : (
          <section className="space-y-3">
            <h2 className="text-base font-bold theme-text">{overview.problems.length} solved, {overview.defended} defended</h2>
            <ul className="divide-y rounded-xl border theme-border theme-card">
              {overview.problems.map((problem) => (
                <li key={problem.slug} className="border-inherit">
                  <Link href={`/defend/${problem.slug}`} className="flex items-center justify-between gap-3 p-4 hover:bg-amber-400/5">
                    <span className="min-w-0 space-y-1">
                      <span className="block truncate text-sm font-semibold theme-text">{problem.title}</span>
                      <DifficultyBadge difficulty={problem.difficulty} />
                    </span>
                    <span className={`shrink-0 text-xs font-bold ${problem.state === 'defended' ? 'theme-success-text' : 'theme-accent-text'}`}>
                      {STATE_LABELS[problem.state]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
