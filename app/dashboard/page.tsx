'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { SolvedSummaryCards } from '@/components/dashboard/SolvedSummaryCards';
import { TopicRadarChart } from '@/components/dashboard/TopicRadarChart';
import { RatingHistoryChart } from '@/components/dashboard/RatingHistoryChart';
import { ActivityCalendar } from '@/components/dashboard/ActivityCalendar';
import { BadgesGrid } from '@/components/dashboard/BadgesGrid';
import { WeeklyInsights } from '@/components/dashboard/WeeklyInsights';
import { TeachingStyleSelector } from '@/components/dashboard/TeachingStyleSelector';
import { DashboardStatsResponse } from '@/app/api/dashboard/stats/route';
import { DashboardSkeleton } from '@/components/ui/Skeletons';
import { AlertTriangle, ArrowRight, Brain, CheckCircle2, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export default function DashboardPage() {
  const [data, setData] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const { user, loading: authLoading } = useAuth();
  const isGuest = !authLoading && !user;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchStats() {
      try {
        const res = await fetch('/api/dashboard/stats', { credentials: 'include', signal: controller.signal });
        if (!res.ok) throw new Error('Failed to fetch dashboard data');
        const stats = await res.json();
        setData(stats);
      } catch (err: unknown) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setError(err instanceof Error ? err.message : 'Error loading dashboard');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    fetchStats();

    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08080a] text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <DashboardSkeleton />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#08080a] text-slate-100 flex items-center justify-center p-6">
        <div className="text-center bg-[#0f0f12] border border-white/10 rounded-lg p-8 max-w-md">
          <h2 className="text-lg font-bold text-rose-400 mb-2">Error Loading Dashboard</h2>
          <p className="text-xs text-slate-400 mb-4">{error || 'Something went wrong.'}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-amber-200 hover:bg-amber-100 rounded-lg text-xs font-bold text-[#08080a] transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen theme-page-bg p-4 sm:p-6 lg:p-8 space-y-7 max-w-7xl mx-auto font-sans"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b theme-border pb-5">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <Image
            src={data.user.avatar}
            alt={data.user.name}
            width={48}
            height={48}
            unoptimized
            className="w-12 h-12 rounded-full border-2 border-amber-300/35 bg-[#0f0f12] shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight break-words">
                {isGuest ? 'Your dashboard' : `Welcome back, ${data.user.name}!`}
              </h1>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${data.user.ratingTier.badgeBg} ${data.user.ratingTier.badgeText}`}>
                {data.user.ratingTier.badge} ({data.user.rating})
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Track your algorithmic mastery, rating progression, and contest performance.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/revision"
            className="px-5 py-2.5 rounded-lg theme-btn-primary font-bold text-xs sm:text-sm transition-all flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Revision Deck ({data.dueRevisionCount} due)</span>
          </Link>
          <Link
            href="/problems"
            className="px-4 py-2 rounded-lg theme-btn-secondary font-semibold text-xs transition-all flex items-center gap-1.5"
          >
            <Brain className="w-4 h-4" />
            <span>Browse Problems</span>
          </Link>
        </div>
      </div>

      {isGuest && (
        <div className="rounded-xl border theme-border theme-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm theme-text">You are not signed in, so everything below is empty. Sign in and your solved questions, mistakes and streak are kept here.</p>
          <Link href="/login" className="shrink-0 px-4 py-2 rounded-lg theme-btn-primary text-xs font-bold text-center">Sign In</Link>
        </div>
      )}

      <section aria-label="Weak spots and next recommendation" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border theme-border theme-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold theme-text flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 theme-accent-text" />
                <span>Your Weak Spots</span>
              </h2>
              <p className="text-xs theme-muted">Patterns and mistake types surfaced from your failed submissions</p>
            </div>
            <Link href="/revision" className="text-xs font-semibold theme-accent-text hover:underline flex items-center gap-1">
              <span>Open Revision Deck</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {data.weakSpots.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.weakSpots.map((spot) => (
                <div key={spot.pattern} className="rounded-lg border theme-border theme-page-bg p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">{spot.pattern}</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/20">
                      {spot.failureCount} {spot.failureCount === 1 ? 'miss' : 'misses'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {spot.dueCount > 0 ? `${spot.dueCount} due for retry` : 'Scheduled for review'}
                    {spot.lastFailureType ? ` • ${spot.lastFailureType}` : ''}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-white/10 bg-[#08080a] p-4 flex items-center gap-3 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>No recurring weak spots yet. Submit solutions on any problem to start tracking mistake patterns automatically.</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {data.mistakeBreakdown.map((item) => (
              <span
                key={item.category}
                className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/10 text-slate-300"
              >
                {item.category}: <strong className="text-white">{item.count}</strong>
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border theme-border theme-card p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider theme-accent-text">
              What to Solve Next
            </div>
            {data.recommendedNext ? (
              <>
                <h2 className="text-lg font-bold theme-text leading-snug">{data.recommendedNext.title}</h2>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded theme-card-elevated theme-text font-medium">
                    {data.recommendedNext.difficulty}
                  </span>
                  <span className="theme-muted">{data.recommendedNext.pattern}</span>
                </div>
                <p className="text-xs theme-muted pt-1">{data.recommendedNext.reason}</p>
              </>
            ) : (
              <p className="text-xs theme-muted">Explore the problem catalog to pick your next challenge.</p>
            )}
          </div>

          <Link
            href={data.recommendedNext ? `/problems/${data.recommendedNext.slug}` : '/problems'}
            className="w-full py-2.5 px-4 rounded-lg theme-btn-primary font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
          >
            <span>{data.recommendedNext ? 'Solve Recommended Problem' : 'Explore Problems'}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <section aria-label="Today's plan and revision status" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border theme-border theme-card p-5 space-y-3">
          <h2 className="text-sm font-bold theme-text">Today&apos;s Learning Plan</h2>
          {data.dailyPlan.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {data.dailyPlan.map((step, index) => (
                <Link
                  key={step.id}
                  href={step.href}
                  className="rounded-lg border theme-border theme-page-bg p-3.5 hover:border-amber-400/50 transition space-y-1"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider theme-accent-text">Step {index + 1}</div>
                  <div className="text-xs font-semibold theme-text">{step.title}</div>
                  <div className="text-[11px] theme-muted">{step.reason}</div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs theme-muted">Solve any problem to generate your personalized daily plan.</p>
          )}
        </div>

        <div className="rounded-xl border theme-border theme-card p-5 space-y-3">
          <h2 className="text-sm font-bold theme-text">Revision Status</h2>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border theme-border theme-page-bg p-2.5">
              <div className="theme-muted text-[10px] uppercase">Due Today</div>
              <div className="text-base font-bold theme-text">{data.revisionSummary.dueToday}</div>
            </div>
            <div className="rounded-lg border theme-border theme-page-bg p-2.5">
              <div className="theme-muted text-[10px] uppercase">Overdue</div>
              <div className="text-base font-bold theme-error-text">{data.revisionSummary.overdue}</div>
            </div>
            <div className="rounded-lg border theme-border theme-page-bg p-2.5">
              <div className="theme-muted text-[10px] uppercase">Upcoming</div>
              <div className="text-base font-bold theme-text">{data.revisionSummary.upcoming}</div>
            </div>
            <div className="rounded-lg border theme-border theme-page-bg p-2.5">
              <div className="theme-muted text-[10px] uppercase">Mastered</div>
              <div className="text-base font-bold theme-success-text">{data.revisionSummary.mastered}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Topic Proficiency & Repeated Mistake Patterns */}
      {(data.topicProficiency?.length > 0 || data.repeatedMistakes?.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border theme-border theme-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold theme-text">Topic Proficiency</h2>
              <span className="text-[11px] theme-muted">Weighted by accuracy, retries &amp; revision</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(data.topicProficiency || []).map((tp) => (
                <div key={tp.topic} className="rounded-lg border theme-border theme-page-bg p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold theme-text truncate">{tp.topic}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded theme-accent-badge shrink-0">
                      {tp.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] theme-muted">
                    <span>Score: {tp.score}/100</span>
                    <span>{tp.confidence} ({tp.evidenceCount})</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border theme-border theme-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold theme-text">Repeated Mistake Patterns</h2>
              <Link href="/mistakes" className="text-xs font-semibold theme-accent-text hover:underline">
                See each mistake
              </Link>
            </div>
            {(data.repeatedMistakes || []).length === 0 ? (
              <p className="text-xs theme-muted">
                No recurring mistake patterns detected yet. Submit solutions to track pattern-level blind spots.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.repeatedMistakes.map((item) => (
                  <div key={item.pattern} className="rounded-lg border theme-border theme-page-bg p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold theme-text">{item.pattern}</span>
                      <span className="text-[10px] font-bold theme-error-text">
                        {item.occurrences} misses · {item.affectedProblems} {item.affectedProblems === 1 ? 'problem' : 'problems'} · {item.category}
                      </span>
                    </div>
                    <p className="text-[11px] theme-muted leading-relaxed">{item.suggestion}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {data.learningOutcomes && (
        <section className="rounded-xl border theme-border theme-card p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="text-sm font-bold theme-text">Learning Outcomes &amp; Effectiveness</h2>
            <span className="text-[11px] theme-muted">Computed from persisted submissions and revision reviews</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border theme-border theme-page-bg p-3">
              <div className="text-[10px] uppercase theme-muted">First-Attempt Solve</div>
              <div className="text-base font-bold theme-text mt-0.5">
                {data.learningOutcomes.firstAttemptSuccessRate !== null
                  ? `${data.learningOutcomes.firstAttemptSuccessRate}%`
                  : 'No attempts'}
              </div>
              <div className="text-[10px] theme-muted">{data.learningOutcomes.attemptedProblems} problems</div>
            </div>
            <div className="rounded-lg border theme-border theme-page-bg p-3">
              <div className="text-[10px] uppercase theme-muted">Retry Recovery</div>
              <div className="text-base font-bold theme-success-text mt-0.5">
                {data.learningOutcomes.independentRetrySuccessRate !== null
                  ? `${data.learningOutcomes.independentRetrySuccessRate}%`
                  : 'No retries'}
              </div>
              <div className="text-[10px] theme-muted">{data.learningOutcomes.retriedProblems} retried</div>
            </div>
            <div className="rounded-lg border theme-border theme-page-bg p-3">
              <div className="text-[10px] uppercase theme-muted">Repeat Mistake Rate</div>
              <div className="text-base font-bold theme-accent-text mt-0.5">
                {data.learningOutcomes.repeatMistakeRate !== null
                  ? `${data.learningOutcomes.repeatMistakeRate}%`
                  : 'No cards'}
              </div>
              <div className="text-[10px] theme-muted">Cards with 2+ misses</div>
            </div>
            <div className="rounded-lg border theme-border theme-page-bg p-3">
              <div className="text-[10px] uppercase theme-muted">Post-Revision Trend</div>
              {data.learningOutcomes.postRevisionImprovement.sufficientData ? (
                <>
                  <div className="text-base font-bold theme-text mt-0.5">
                    {data.learningOutcomes.postRevisionImprovement.beforeRate}% &rarr;{' '}
                    {data.learningOutcomes.postRevisionImprovement.afterRate}%
                  </div>
                  <div className="text-[10px] theme-muted">
                    {data.learningOutcomes.postRevisionImprovement.sampleSize} reviewed cards
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-semibold theme-muted mt-1">Insufficient data</div>
                  <div className="text-[10px] theme-muted">Needs 3+ reviewed cards with retries</div>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 1. Solved Count Summary Cards */}
      <motion.div initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
        <SolvedSummaryCards
          user={data.user}
          solved={data.solved}
          accuracy={data.accuracy}
        />
      </motion.div>

      {/* 2. Teaching style selector */}
      <motion.div initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.15 }}
        className="rounded-lg p-1"
      >
        <TeachingStyleSelector />
      </motion.div>

      {/* 3. Weekly insights */}
      <motion.div initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}>
        <WeeklyInsights />
      </motion.div>

      {/* 4. Recharts Section: Topic Radar + Rating Line Chart */}
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.3 }}
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        <TopicRadarChart topics={data.topicMastery} />
        <RatingHistoryChart history={data.ratingHistory} currentRating={data.user.rating} />
      </motion.div>

      {/* 5. GitHub-style Activity Streak Calendar */}
      <motion.div initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.4 }}>
        <ActivityCalendar matrix={data.activityMatrix} streak={data.user.streak} />
      </motion.div>

      {/* 6. Achievement Badges Grid */}
      <motion.div initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.5 }}>
        <BadgesGrid badges={data.badges} />
      </motion.div>
    </motion.div>
  );
}
