'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Loader2, RefreshCw, Target, X } from 'lucide-react';
import { DifficultyBadge } from '@/components/ui/DifficultyBadge';
import { ProblemMarkdown } from '@/components/ui/ProblemMarkdown';
import { EditorialCredit } from '@/components/ui/EditorialCredit';
import { DrillQuestion, DrillStats, getPattern, recordAnswer, weakPatterns } from '@/lib/patternDrill';

const STATS_KEY = 'coderev_pattern_drill_stats';
const SEEN_KEY = 'coderev_pattern_drill_seen';
const ROUND_LENGTH = 10;
const REMEMBERED = 60;

function readJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage the drill still works; it just forgets the score.
  }
}

export default function PatternDrillPage() {
  const [questions, setQuestions] = useState<DrillQuestion[]>([]);
  const [index, setIndex] = useState<number>(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [stats, setStats] = useState<DrillStats>({});
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadRound = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    const savedStats = readJson<DrillStats>(STATS_KEY, {});
    setStats(savedStats);
    try {
      const params = new URLSearchParams({ count: String(ROUND_LENGTH) });
      const weak = weakPatterns(savedStats);
      const seen = readJson<string[]>(SEEN_KEY, []);
      if (weak.length > 0) params.set('weak', weak.join(','));
      if (seen.length > 0) params.set('exclude', seen.join(','));
      const response = await fetch(`/api/pattern-drill?${params}`, { signal });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.questions) throw new Error(data?.error || 'Could not load the drill.');
      setQuestions(data.questions);
      setIndex(0);
      setChoice(null);
      setResults([]);
    } catch (caught: unknown) {
      if (!signal?.aborted) setError(caught instanceof Error ? caught.message : 'Could not load the drill.');
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadRound(controller.signal);
    return () => controller.abort();
  }, [loadRound]);

  const question = questions[index];
  const isFinished = questions.length > 0 && index >= questions.length;

  const answer = (optionId: string) => {
    if (!question || choice) return;
    const correct = question.answers.includes(optionId);
    const nextStats = recordAnswer(stats, question.answers[0], correct);
    setChoice(optionId);
    setResults((current) => [...current, correct]);
    setStats(nextStats);
    writeJson(STATS_KEY, nextStats);
    writeJson(SEEN_KEY, [question.slug, ...readJson<string[]>(SEEN_KEY, []).filter((slug) => slug !== question.slug)].slice(0, REMEMBERED));
  };

  const next = () => {
    setChoice(null);
    setIndex((current) => current + 1);
    window.scrollTo({ top: 0 });
  };

  const practised = Object.entries(stats)
    .map(([id, score]) => ({ pattern: getPattern(id), ...score, total: score.right + score.wrong }))
    .filter((row) => row.pattern && row.total > 0)
    .sort((a, b) => a.right / a.total - b.right / b.total);

  return (
    <div className="min-h-screen theme-page-bg font-sans">
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="space-y-1">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight theme-text sm:text-3xl">
            <Target className="h-6 w-6 theme-accent-text" aria-hidden="true" />
            Pattern Drill
          </h1>
          <p className="text-sm theme-muted">
            Which technique would you reach for? No title, no tags, no difficulty, just like an interview.
          </p>
        </header>

        {isLoading ? (
          <div role="status" className="flex items-center justify-center gap-2 py-20 text-sm theme-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Loading questions...
          </div>
        ) : error ? (
          <div role="alert" className="space-y-4 rounded-xl border theme-border theme-card p-8 text-center">
            <p className="text-sm theme-text">{error}</p>
            <button type="button" onClick={() => void loadRound()} className="inline-flex items-center gap-2 rounded-lg theme-btn-primary px-4 py-2 text-xs font-bold">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : isFinished ? (
          <section className="space-y-6">
            <div className="space-y-4 rounded-xl border theme-border theme-card p-6 text-center">
              <h2 className="text-xl font-bold theme-text">
                You named {results.filter(Boolean).length} of {questions.length}
              </h2>
              <p className="text-sm theme-muted">Patterns you miss often come up more in the next round.</p>
              <button type="button" onClick={() => void loadRound()} className="rounded-lg theme-btn-primary px-5 py-2.5 text-sm font-bold">
                Start another round
              </button>
            </div>
            <div className="space-y-3">
              <h2 className="text-sm font-bold theme-text">All your answers so far, weakest first</h2>
              <p className="text-xs theme-muted">Scores are kept in this browser only.</p>
              <ul className="divide-y rounded-xl border theme-border theme-card">
                {practised.map((row) => (
                  <li key={row.pattern!.id} className="space-y-1 border-inherit p-4">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold theme-text">{row.pattern!.name}</span>
                      <span className="shrink-0 tabular-nums theme-muted">{row.right} of {row.total}</span>
                    </div>
                    <p className="text-xs theme-muted">{row.pattern!.cue}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : question ? (
          <section className="space-y-5">
            <p className="text-xs font-semibold theme-muted">Question {index + 1} of {questions.length}</p>
            <div className="space-y-4 rounded-xl border theme-border theme-card p-5 text-sm">
              <ProblemMarkdown content={question.statement} />
              <div className="border-t theme-border pt-4">
                <h2 className="mb-2 text-xs font-bold theme-text">Constraints</h2>
                <ProblemMarkdown content={question.constraints} size="compact" className="text-xs" />
              </div>
            </div>

            <div role="group" aria-label="Choose a pattern" className="grid gap-3 sm:grid-cols-2">
              {question.options.map((option) => {
                const isRight = question.answers.includes(option.id);
                const isChosen = choice === option.id;
                const tone = !choice
                  ? 'theme-border theme-card hover:border-amber-400'
                  : isRight
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : isChosen
                      ? 'border-rose-500 bg-rose-500/10'
                      : 'theme-border theme-card opacity-60';
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={choice !== null}
                    onClick={() => answer(option.id)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left text-sm font-semibold theme-text transition ${tone}`}
                  >
                    {option.name}
                    {choice && isRight && <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Right answer" />}
                    {isChosen && !isRight && <X className="h-4 w-4 shrink-0 text-rose-400" aria-label="Your answer" />}
                  </button>
                );
              })}
            </div>

            {choice && (
              <div role="status" className="space-y-4 rounded-xl border theme-border theme-card p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold theme-text">{question.title}</h2>
                  <DifficultyBadge difficulty={question.difficulty} />
                </div>
                {question.answers.map((id) => (
                  <p key={id} className="text-sm theme-text">
                    <strong>{getPattern(id)?.name}:</strong> {getPattern(id)?.cue}
                  </p>
                ))}
                {question.reasoning && (
                  <details className="text-sm">
                    <summary className="cursor-pointer font-semibold theme-accent-text">Show how the solution works</summary>
                    <ProblemMarkdown content={question.reasoning} className="pt-3" />
                    <EditorialCredit />
                  </details>
                )}
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={next} className="inline-flex items-center gap-2 rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold">
                    {index + 1 < questions.length ? 'Next question' : 'See results'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <Link href={`/problems/${question.slug}`} target="_blank" className="rounded-lg theme-btn-secondary px-4 py-2 text-sm font-semibold">
                    Solve it in a new tab
                  </Link>
                </div>
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
