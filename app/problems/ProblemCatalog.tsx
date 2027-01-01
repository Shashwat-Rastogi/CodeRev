'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Search,
  CheckCircle,
  Circle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Sparkles,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Problem } from '@/lib/types';
import { ProblemListSkeleton } from '@/components/ui/Skeletons';
import { DifficultyBadge } from '@/components/ui/DifficultyBadge';
import { FocusModeToggle } from '@/components/ui/FocusModeToggle';
import { useAuth } from '@/context/AuthContext';
import { useFocusMode } from '@/hooks/useFocusMode';
import {
  ALL_TOPICS, CatalogQuery, catalogQueryString, DIFFICULTY_OPTIONS, parseCatalogQuery, TOPIC_OPTIONS,
} from '@/lib/problemQuery';
import { VISUALIZED_SLUGS } from '@/lib/visualizerCatalog';

export type ProblemListItem = Pick<Problem, 'id' | 'slug' | 'title' | 'difficulty' | 'topicTags'>;

interface ProblemCatalogProps {
  initialProblems: ProblemListItem[];
  initialTotalPages: number;
  /** The query the server already answered, as `catalogQueryString` writes it. */
  initialQueryKey: string;
}

const visualizedSlugs = new Set(VISUALIZED_SLUGS);

export default function ProblemCatalog({ initialProblems, initialTotalPages, initialQueryKey }: ProblemCatalogProps) {
  const { user, loading: authLoading } = useAuth();
  const [focusMode, toggleFocusMode] = useFocusMode();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState<CatalogQuery>(() => parseCatalogQuery(searchParams));
  const [searchTerm, setSearchTerm] = useState<string>(query.search);
  const queryKey = catalogQueryString(query);
  const serverAnswered = initialQueryKey === queryKey && initialProblems.length > 0;
  const [problems, setProblems] = useState<ProblemListItem[]>(serverAnswered ? initialProblems : []);
  const [solvedIds, setSolvedIds] = useState<Set<string>>(new Set());
  const [totalPages, setTotalPages] = useState<number>(serverAnswered ? initialTotalPages : 1);
  const [isLoading, setIsLoading] = useState<boolean>(!serverAnswered);
  const [error, setError] = useState<string | null>(null);

  const selectedDifficulty = query.difficulty;
  const page = query.page;
  /** Addresses we wrote and have not seen come back yet. */
  const ownAddresses = useRef<string[]>([]);
  const listRef = useRef<HTMLDivElement | null>(null);
  const skipNextFetch = useRef(serverAnswered);
  const [recommendedNext, setRecommendedNext] = useState<{
    slug: string;
    title: string;
    difficulty: string;
    reason: string;
    dueCount: number;
  } | null>(null);
  const [dismissedRecSlug, setDismissedRecSlug] = useState<string | null>(() =>
    typeof window !== 'undefined' ? window.localStorage.getItem('coderev_dismissed_rec_slug') : null,
  );

  useEffect(() => {
    if (!user) {
      setSolvedIds(new Set());
      return;
    }
    fetch('/api/submissions?view=solved')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.solvedProblemIds) setSolvedIds(new Set<string>(data.solvedProblemIds));
      })
      .catch(() => undefined);

    fetch('/api/dashboard/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((stats) => {
        if (stats?.recommendedNext) {
          setRecommendedNext({
            slug: stats.recommendedNext.slug,
            title: stats.recommendedNext.title,
            difficulty: stats.recommendedNext.difficulty,
            reason: stats.recommendedNext.reason,
            dueCount: stats.dueRevisionCount || 0,
          });
        }
      })
      .catch(() => undefined);
  }, [user]);

  const changeQuery = useCallback((change: Partial<CatalogQuery>) => {
    setQuery((current) => ({ ...current, page: 1, ...change }));
  }, []);

  // Wait for a pause in typing, so each word is one request and not one per letter.
  useEffect(() => {
    if (searchTerm === query.search) return;
    const timer = setTimeout(() => changeQuery({ search: searchTerm.slice(0, 160) }), 250);
    return () => clearTimeout(timer);
  }, [changeQuery, query.search, searchTerm]);

  const writeAddress = useCallback((key: string) => {
    // Once another page has opened, its address is not ours to change.
    if (window.location.pathname !== '/problems') return;
    const address = key ? `/problems?${key}` : '/problems';
    if (address === `${window.location.pathname}${window.location.search}`) return;
    ownAddresses.current.push(key);
    window.history.replaceState(null, '', address);
  }, []);

  useEffect(() => writeAddress(queryKey), [queryKey, writeAddress]);

  // Changing the address cancels a page change that is under way, so a link clicked before the
  // pause in typing ends would do nothing. The search is put in the address first instead.
  useEffect(() => {
    if (searchTerm === query.search) return;
    const settleSearch = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!link || link.pathname === '/problems') return;
      const next = { ...query, page: 1, search: searchTerm.slice(0, 160) };
      writeAddress(catalogQueryString(next));
      setQuery(next);
    };
    document.addEventListener('click', settleSearch, true);
    return () => document.removeEventListener('click', settleSearch, true);
  }, [query, searchTerm, writeAddress]);

  const fetchProblems = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(query.page), limit: '20', visualizedFirst: 'true' });
      if (query.search.trim()) params.set('search', query.search.trim());
      if (query.difficulty === 'VISUALIZED') params.set('visualized', 'true');
      else if (query.difficulty !== 'ALL') params.set('difficulty', query.difficulty);
      if (query.topic !== ALL_TOPICS) params.set('topic', query.topic);
      if (query.status) params.set('solved', query.status === 'solved' ? 'true' : 'false');

      const res = await fetch(`/api/problems?${params.toString()}`, { signal });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || 'Failed to load problems');
      }
      const data = await res.json();
      setProblems(data.problems || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        console.error('Error loading problems:', err);
        setError(err instanceof Error ? err.message : 'Unable to load problems right now.');
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, [query]);

  useEffect(() => {
    if (skipNextFetch.current) {
      skipNextFetch.current = false;
      return;
    }
    const controller = new AbortController();
    void fetchProblems(controller.signal);
    return () => controller.abort();
  }, [fetchProblems]);

  // A shared "solved" link means nothing to a guest, who has no way to switch it off either.
  useEffect(() => {
    if (!authLoading && !user && query.status) changeQuery({ status: '' });
  }, [authLoading, changeQuery, query.status, user]);

  // Follow an address change we did not make, such as clicking Problems in the menu while filtered.
  const addressKey = catalogQueryString(parseCatalogQuery(searchParams));
  useEffect(() => {
    const written = ownAddresses.current.lastIndexOf(addressKey);
    if (written >= 0) {
      ownAddresses.current.splice(0, written + 1);
      return;
    }
    const next = parseCatalogQuery(new URLSearchParams(addressKey));
    setQuery((current) => (catalogQueryString(current) === addressKey ? current : next));
    setSearchTerm(next.search);
  }, [addressKey]);

  // An old link can point past the last page.
  useEffect(() => {
    if (!isLoading && !error && page > totalPages) changeQuery({ page: totalPages });
  }, [changeQuery, error, isLoading, page, totalPages]);

  const goToPage = (next: number) => {
    changeQuery({ page: Math.min(totalPages, Math.max(1, next)) });
    listRef.current?.scrollIntoView({ block: 'start' });
  };

  const getDifficultyBadge = (difficulty: string) => {
    return <DifficultyBadge difficulty={difficulty} />;
  };

  return (
    <div className="min-h-screen theme-page-bg flex flex-col font-sans">
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold theme-text tracking-tight">
              DSA Problem Catalog
            </h1>
            <p className="text-xs sm:text-sm theme-muted mt-1">
              Practice curated interview problems, diagnose failed runs, and build your spaced-repetition deck.
            </p>
          </div>
          <FocusModeToggle enabled={focusMode} onToggle={toggleFocusMode} />
        </div>
        {user && recommendedNext && dismissedRecSlug !== recommendedNext.slug && (
          <div className="rounded-xl border theme-border theme-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider theme-accent-text">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{recommendedNext.dueCount > 0 ? `Due for Retry (${recommendedNext.dueCount} in deck)` : 'Recommended For You'}</span>
              </div>
              <div className="text-sm font-bold theme-text truncate">{recommendedNext.title}</div>
              <div className="text-xs theme-muted">{recommendedNext.reason}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {recommendedNext.dueCount > 0 && (
                <Link href="/revision" className="px-3 py-1.5 rounded-lg theme-btn-secondary text-xs font-semibold transition">
                  Review Deck
                </Link>
              )}
              <Link href={`/problems/${recommendedNext.slug}`} className="px-3.5 py-1.5 rounded-lg theme-btn-primary text-xs font-bold transition">
                Solve Next
              </Link>
              <button
                type="button"
                aria-label="Dismiss recommendation"
                onClick={() => {
                  setDismissedRecSlug(recommendedNext.slug);
                  if (typeof window !== 'undefined') {
                    window.localStorage.setItem('coderev_dismissed_rec_slug', recommendedNext.slug);
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg theme-muted hover:theme-text text-xs font-medium transition"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl theme-card border theme-border shadow-lg"
        >
          <div className="relative flex-1 min-w-0 lg:min-w-[320px] w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 theme-muted" />
            <input
              type="text"
              aria-label="Search problems"
              placeholder="Search problem title or keywords..."
              value={searchTerm}
              maxLength={160}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 theme-page-bg border theme-border rounded-lg text-sm theme-text placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 theme-page-bg p-1 rounded-lg border theme-border flex-wrap">
            {DIFFICULTY_OPTIONS.map((diff) => (
              <button
                key={diff}
                aria-pressed={selectedDifficulty === diff}
                onClick={() => changeQuery({ difficulty: diff })}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition flex items-center gap-1 ${
                  selectedDifficulty === diff
                    ? 'theme-accent-badge'
                    : 'theme-muted hover:theme-text'
                }`}
              >
                {diff === 'VISUALIZED' ? (
                  <>
                    <Sparkles className="w-3 h-3 theme-accent-text" />
                    <span>Visualized ({VISUALIZED_SLUGS.length})</span>
                  </>
                ) : diff === 'ALL' ? (
                  'All'
                ) : (
                  diff.charAt(0) + diff.slice(1).toLowerCase()
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-4 h-4 theme-muted shrink-0" />
            <select
              aria-label="Filter problems by topic"
              value={query.topic}
              onChange={(e) => changeQuery({ topic: e.target.value })}
              className="w-full sm:w-auto theme-page-bg theme-text border theme-border text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium"
            >
              {TOPIC_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {user && (
              <select
                aria-label="Filter problems by status"
                value={query.status}
                onChange={(e) => changeQuery({ status: e.target.value })}
                className="w-full sm:w-auto theme-page-bg theme-text border theme-border text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium"
              >
                <option value="">Any status</option>
                <option value="unsolved">Not solved</option>
                <option value="solved">Solved</option>
              </select>
            )}
          </div>
          </div>
        </motion.div>

        <div ref={listRef} className="scroll-mt-20" />
        {isLoading ? (
          <ProblemListSkeleton />
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-slate-900/70 p-8 text-center space-y-4 shadow-xl"
          >
            <div className="inline-flex items-center justify-center p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400">
              <AlertCircle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">Failed to load problems</h2>
              <p className="text-xs text-slate-400">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void fetchProblems()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-xs transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="rounded-xl border theme-border theme-card overflow-hidden shadow-xl"
          >
            <div className="sm:hidden divide-y divide-slate-800/60">
              {problems.length > 0 ? (
                problems.map((prob) => {
                  const hasVis = visualizedSlugs.has(prob.slug);
                  const showVisBadge = hasVis && selectedDifficulty !== 'VISUALIZED';
                  return (
                    <div key={prob.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex flex-col items-start gap-1.5">
                          <Link
                            href={`/problems/${prob.slug}`}
                            className="block font-semibold text-sm theme-text hover:underline transition break-words"
                          >
                            {prob.title}
                          </Link>
                          <div className="flex flex-wrap items-center gap-2">
                            {solvedIds.has(prob.id) && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                                <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" /> Solved
                              </span>
                            )}
                            {!focusMode && getDifficultyBadge(prob.difficulty)}
                            {showVisBadge && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase theme-accent-badge inline-flex items-center gap-1">
                                <Sparkles className="w-3 h-3 theme-accent-text" />
                                <span>Visualized</span>
                              </span>
                            )}
                          </div>
                        </div>
                        <Link
                          href={`/problems/${prob.slug}`}
                          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg theme-accent-badge transition"
                        >
                          <span>Solve</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                      {!focusMode && prob.topicTags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {prob.topicTags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 text-[11px] font-medium rounded-md theme-page-bg theme-muted border theme-border whitespace-nowrap"
                            >
                              {tag}
                            </span>
                          ))}
                          {prob.topicTags.length > 2 && (
                            <span className="px-1.5 py-0.5 text-[10px] theme-muted font-medium whitespace-nowrap">
                              +{prob.topicTags.length - 2}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="py-12 px-4 text-center text-slate-500 text-sm">
                  No problems found matching your criteria.
                </div>
              )}
            </div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950/80 text-slate-400 text-xs uppercase font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-3.5 px-4 w-12 text-center">Status</th>
                    <th className="py-3.5 px-6">Problem Title</th>
                    {!focusMode && <th className="py-3.5 px-4 text-center">Difficulty</th>}
                    {!focusMode && <th className="py-3.5 px-6">Topics</th>}
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {problems.length > 0 ? (
                    problems.map((prob) => {
                      const isSolved = solvedIds.has(prob.id);
                      const hasVis = visualizedSlugs.has(prob.slug);
                      const showVisBadge = hasVis && selectedDifficulty !== 'VISUALIZED';

                      return (
                        <tr
                          key={prob.id}
                          className="hover:bg-white/[0.03] transition duration-150 group"
                        >
                          {/* Status Icon */}
                          <td className="py-4 px-4 text-center">
                            {isSolved ? (
                              <CheckCircle className="w-5 h-5 text-emerald-400 mx-auto" aria-label="Solved" />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-700 mx-auto group-hover:text-slate-500 transition" />
                            )}
                          </td>

                          {/* Title & Slug Link */}
                          <td className="py-4 px-6 font-medium theme-text">
                            <div className="flex flex-col items-start gap-1.5">
                              <Link
                                href={`/problems/${prob.slug}`}
                                className="hover:underline transition font-semibold"
                              >
                                {prob.title}
                              </Link>
                              {showVisBadge && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase theme-accent-badge inline-flex items-center gap-1">
                                  <Sparkles className="w-3 h-3 theme-accent-text" />
                                  <span>Animated Visualizer</span>
                                </span>
                              )}
                            </div>
                          </td>

                          {!focusMode && (
                            <>
                              {/* Difficulty Badge */}
                              <td className="py-4 px-4 text-center">
                                {getDifficultyBadge(prob.difficulty)}
                              </td>

                              {/* Topic Tags */}
                              <td className="py-4 px-6">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {prob.topicTags.slice(0, 2).map((tag) => (
                                    <span
                                      key={tag}
                                      className="px-2 py-0.5 text-[11px] font-medium rounded-md theme-page-bg theme-muted border theme-border whitespace-nowrap"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                  {prob.topicTags.length > 2 && (
                                    <span className="px-1.5 py-0.5 text-[10px] theme-muted font-medium whitespace-nowrap">
                                      +{prob.topicTags.length - 2}
                                    </span>
                                  )}
                                </div>
                              </td>
                            </>
                          )}

                          {/* Action CTA */}
                          <td className="py-4 px-4 text-right">
                            <Link
                              href={`/problems/${prob.slug}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg theme-accent-badge transition"
                            >
                              <span>Solve</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={focusMode ? 3 : 5} className="py-12 text-center text-slate-500 text-sm">
                        No problems found matching your criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 text-sm text-slate-400 border-t border-slate-800">
            <div>
              Page{' '}
              <select
                aria-label="Go to page"
                value={page}
                onChange={(e) => goToPage(Number(e.target.value))}
                className="theme-page-bg theme-text border theme-border rounded-lg px-2 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                {Array.from({ length: totalPages }, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
              </select>{' '}
              of{' '}
              <span className="font-semibold text-white">{totalPages}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous page"
                onClick={() => goToPage(page - 1)}
                disabled={page === 1}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next page"
                onClick={() => goToPage(page + 1)}
                disabled={page === totalPages}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 disabled:opacity-40 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
