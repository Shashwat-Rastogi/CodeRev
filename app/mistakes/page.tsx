'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Repeat2 } from 'lucide-react';
import { ApiError, requestJson } from '@/lib/api';
import type { MistakeSummary } from '@/lib/mistakes';

interface Report { failures: number; mistakes: MistakeSummary[] }

/** Kinds that Catch the Bug has rounds for. */
const DRILLS = new Set(['boundary', 'edge', 'start', 'logic']);
const problemCount = (count: number) => `${count} ${count === 1 ? 'problem' : 'problems'}`;

export default function MistakesPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    requestJson<Report>('/api/mistakes', undefined, controller.signal)
      .then(setReport)
      .catch((caught: ApiError) => { if (!controller.signal.aborted) setError(caught); });
    return () => controller.abort();
  }, []);

  const worst = report?.mistakes.find((mistake) => mistake.kind !== 'other' && mistake.problems > 1);

  return (
    <div className="min-h-screen theme-page-bg font-sans">
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="space-y-2">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight theme-text sm:text-3xl">
            <Repeat2 className="h-6 w-6 theme-accent-text" aria-hidden="true" />
            My Mistakes
          </h1>
          <p className="text-sm theme-muted">AlgoLamp compares your failed code with the code that passed, to show what you keep getting wrong.</p>
        </header>

        {error ? (
          <div role="alert" className="space-y-4 rounded-xl border theme-border theme-card p-8 text-center">
            <p className="text-sm theme-text">{error.message}</p>
            {error.status === 401 && <Link href="/login?next=/mistakes" className="inline-block rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold">Sign in</Link>}
          </div>
        ) : !report ? (
          <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm theme-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Looking through your submissions...
          </div>
        ) : report.mistakes.length === 0 ? (
          <div className="space-y-4 rounded-xl border theme-border theme-card p-8 text-center">
            <p className="text-sm theme-text">No failed submissions yet. When one fails, its cause shows up here.</p>
            <Link href="/problems" className="inline-block rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold">Choose a problem</Link>
          </div>
        ) : (
          <>
            {worst && (
              <p className="text-base theme-text">
                The one you repeat most is <strong>{worst.title.toLowerCase()}</strong>, on {problemCount(worst.problems)}.
              </p>
            )}
            <ul className="space-y-4">
              {report.mistakes.map((mistake) => (
                <li key={mistake.kind} className="space-y-3 rounded-xl border theme-border theme-card p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-base font-bold theme-text">{mistake.title}</h2>
                    <span className="text-xs theme-muted">{problemCount(mistake.problems)}, {mistake.recent} in the last 2 weeks</span>
                  </div>
                  <p className="text-sm theme-text">{mistake.habit}</p>
                  <ul className="space-y-3">
                    {mistake.examples.map((example) => (
                      <li key={example.slug} className="space-y-1 border-l-2 theme-border pl-3 text-xs">
                        <Link href={`/problems/${example.slug}`} className="text-sm font-semibold theme-accent-text hover:underline">{example.title}</Link>
                        <span className="theme-muted"> {example.solved ? 'solved later' : 'not solved yet'}</span>
                        {example.before && <p className="break-words font-mono [font-variant-ligatures:none] theme-error-text">Failed: {example.before}</p>}
                        {example.after && <p className="break-words font-mono [font-variant-ligatures:none] theme-success-text">{example.before ? 'Passed' : 'Added'}: {example.after}</p>}
                      </li>
                    ))}
                  </ul>
                  {DRILLS.has(mistake.kind) && (
                    <Link href={`/catch-the-bug?kind=${mistake.kind}`} className="inline-block rounded-lg theme-btn-secondary px-4 py-2 text-xs font-semibold">
                      Practise spotting this
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
