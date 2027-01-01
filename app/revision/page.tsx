'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  RotateCw,
  Sparkles,
  CheckCircle2,
  Clock,
  Zap,
  Flame,
  BookOpen,
  ArrowRight,
  Loader2,
  ChevronRight,
  Layers,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { DifficultyBadge } from '@/components/ui/DifficultyBadge';
import { ProblemMarkdown } from '@/components/ui/ProblemMarkdown';
import type { RevisionCardDTO, RevisionDeckResponse, RevisionDeckStats } from '@/lib/types';
import { computeSm2Update } from '@/lib/revisionSchedule';
import { editorialComplexity } from '@/lib/editorialComplexity';

const EMPTY_STATS: RevisionDeckStats = {
  totalCards: 0,
  dueTodayCount: 0,
  masteredCount: 0,
  learnedMistakeCount: 0,
  nextDueDate: null,
};

export default function RevisionPage() {
  const [cards, setCards] = useState<RevisionCardDTO[]>([]);
  const [dueCards, setDueCards] = useState<RevisionCardDTO[]>([]);
  const [stats, setStats] = useState<RevisionDeckStats>(EMPTY_STATS);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedQuality, setSelectedQuality] = useState<'AGAIN' | 'HARD' | 'GOOD' | 'EASY' | null>(null);
  const [statusTab, setStatusTab] = useState<'REVIEW' | 'DUE_TODAY' | 'OVERDUE' | 'UPCOMING' | 'MASTERED' | 'ALL'>('REVIEW');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [mistakeFilter, setMistakeFilter] = useState<string>('ALL');
  const [notesDraft, setNotesDraft] = useState<string>('');
  const [savingNotes, setSavingNotes] = useState<boolean>(false);
  const { showToast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const isGuest = !authLoading && !user;
  const activeDueCardId = dueCards[currentIdx]?.id;

  const fetchRevisionData = async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/revision', { signal });
      if (!res.ok) throw new Error('Failed to fetch revision deck');
      const data = (await res.json()) as RevisionDeckResponse;
      setCards(data.cards || []);
      setDueCards(data.dueCards || []);
      setStats(data.stats || EMPTY_STATS);
      setLoadError(null);
    } catch (err: unknown) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        console.error('Error fetching revision data:', err);
        setLoadError('Could not load your revision deck. Please try again.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchRevisionData(controller.signal);

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (currentIdx >= dueCards.length) setCurrentIdx(0);
  }, [currentIdx, dueCards.length]);

  // Only a different card resets the view. Refreshing the deck or saving a note must not.
  const [shownCardId, setShownCardId] = useState<string | undefined>(undefined);
  if (activeDueCardId !== shownCardId) {
    setShownCardId(activeDueCardId);
    setIsFlipped(false);
    setNotesDraft(dueCards[currentIdx]?.notes || '');
  }

  const handleSaveNotes = async (cardId: string, notesValue: string) => {
    if (savingNotes) return;
    setSavingNotes(true);
    try {
      const res = await fetch('/api/revision', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId, notes: notesValue }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        showToast(data?.error || 'Failed to save notes', 'error');
        return;
      }
      setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, notes: notesValue } : c)));
      setDueCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, notes: notesValue } : c)));
      showToast('Revision notes saved.', 'success');
    } catch {
      showToast('Failed to save notes', 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleRateCard = async (quality: 'AGAIN' | 'HARD' | 'GOOD' | 'EASY') => {
    const card = dueCards[currentIdx];
    if (!card || submitting) return;

    setSubmitting(true);
    setSelectedQuality(quality);
    try {
      const res = await fetch('/api/revision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardId: card.id,
          quality,
        }),
      });

      if (res.ok) {
        showToast('Next review scheduled.', 'success');
        setIsFlipped(false);
        const remainingDueCards = dueCards.filter((dueCard) => dueCard.id !== card.id);
        setDueCards(remainingDueCards);
        setStats((previous) => ({
          ...previous,
          dueTodayCount: Math.max(0, previous.dueTodayCount - 1),
        }));
        setCurrentIdx((previous) => Math.min(previous, Math.max(remainingDueCards.length - 1, 0)));
        fetchRevisionData();
      } else {
        const data = await res.json().catch(() => null);
        showToast(data?.error || 'Failed to record rating', 'error');
      }
    } catch (err) {
      showToast('Failed to record rating', 'error');
    } finally {
      setSubmitting(false);
      setSelectedQuality(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen theme-page-bg flex flex-col items-center justify-center theme-muted gap-3">
        <Loader2 className="w-8 h-8 animate-spin theme-accent-text" />
        <span className="text-xs font-semibold">Loading Spaced Repetition Deck...</span>
      </div>
    );
  }

  const currentCard = dueCards[currentIdx];
  const complexity = editorialComplexity(currentCard?.problem?.editorial);
  const reviewLabel = (quality: 'HARD' | 'GOOD' | 'EASY') => {
    if (!currentCard) return '';
    const { interval, easeFactor, repetitions } = currentCard;
    const days = computeSm2Update({ interval, easeFactor: easeFactor ?? 2.5, repetitions, quality }).nextInterval;
    return `Review in ${days} ${days === 1 ? 'day' : 'days'}`;
  };
  const hasAnyCards = cards.length > 0;
  const nextDueLabel = stats.nextDueDate
    ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(stats.nextDueDate))
    : null;

  const nowTs = Date.now();
  const startOfTodayTs = new Date().setHours(0, 0, 0, 0);
  const topicOptions = Array.from(new Set(cards.map((c) => c.pattern).filter(Boolean)));
  const mistakeOptions = Array.from(
    new Set(cards.map((c) => c.lastFailureType?.split(':')[0]?.trim()).filter((v): v is string => Boolean(v))),
  );

  const filteredDeckCards = cards.filter((card) => {
    const dueTs = new Date(card.dueDate).getTime();
    if (statusTab === 'OVERDUE' && !(dueTs < startOfTodayTs)) return false;
    if (statusTab === 'DUE_TODAY' && !(dueTs >= startOfTodayTs && dueTs <= nowTs)) return false;
    if (statusTab === 'UPCOMING' && !(dueTs > nowTs)) return false;
    if (statusTab === 'MASTERED' && !(card.repetitions >= 3 && card.interval >= 7)) return false;
    if (topicFilter !== 'ALL' && card.pattern !== topicFilter) return false;
    if (mistakeFilter !== 'ALL' && !card.lastFailureType?.startsWith(mistakeFilter)) return false;
    return true;
  });

  return (
    <div className="min-h-screen theme-page-bg theme-text p-4 sm:p-6 lg:p-8 font-sans max-w-6xl mx-auto space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b theme-border pb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2.5 rounded-lg theme-accent-badge">
              <Brain className="w-6 h-6 theme-accent-text" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold theme-text tracking-tight">
              Spaced Repetition & DSA Revision Deck
            </h1>
          </div>
          <p className="text-xs sm:text-sm theme-muted mt-1">
            Never forget solved problem patterns! Re-visit solved problems at optimal memory retention intervals.
          </p>
        </div>

        {/* Stats Pill Strip */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2 theme-card border theme-border rounded-lg flex items-center gap-2">
            <Clock className="w-4 h-4 theme-accent-text" />
            <div>
              <div className="text-[10px] uppercase font-bold theme-muted">Due Today</div>
              <div className="text-sm font-black theme-accent-text font-mono">{stats.dueTodayCount}</div>
            </div>
          </div>
          <div className="px-4 py-2 theme-card border theme-border rounded-lg flex items-center gap-2">
            <Zap className="w-4 h-4 theme-accent-text" />
            <div>
              <div className="text-[10px] uppercase font-bold theme-muted">Learned Mistakes</div>
              <div className="text-sm font-black theme-accent-text font-mono">{stats.learnedMistakeCount}</div>
            </div>
          </div>
          <div className="px-4 py-2 theme-card border theme-border rounded-lg flex items-center gap-2">
            <Sparkles className="w-4 h-4 theme-accent-text" />
            <div>
              <div className="text-[10px] uppercase font-bold theme-muted">Mastered</div>
              <div className="text-sm font-black theme-accent-text font-mono">{stats.masteredCount}</div>
            </div>
          </div>
          <div className="px-4 py-2 theme-card border theme-border rounded-lg flex items-center gap-2">
            <Layers className="w-4 h-4 theme-muted" />
            <div>
              <div className="text-[10px] uppercase font-bold theme-muted">Total Deck</div>
              <div className="text-sm font-black theme-text font-mono">{stats.totalCards}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Status Tabs & Topic / Mistake Filters */}
      {hasAnyCards && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Revision deck views">
            {[
              { id: 'REVIEW' as const, label: `Due Session (${dueCards.length})` },
              { id: 'OVERDUE' as const, label: 'Overdue' },
              { id: 'DUE_TODAY' as const, label: 'Due Today' },
              { id: 'UPCOMING' as const, label: 'Upcoming' },
              { id: 'MASTERED' as const, label: 'Mastered' },
              { id: 'ALL' as const, label: `All (${cards.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusTab === tab.id}
                onClick={() => setStatusTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  statusTab === tab.id
                    ? 'theme-btn-primary'
                    : 'theme-card border theme-border theme-muted hover:theme-text'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {statusTab !== 'REVIEW' && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by topic"
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="theme-card border theme-border rounded-lg px-2.5 py-1.5 text-xs theme-text"
              >
                <option value="ALL">All Topics</option>
                {topicOptions.map((topic) => (
                  <option key={topic} value={topic}>{topic}</option>
                ))}
              </select>
              <select
                aria-label="Filter by mistake category"
                value={mistakeFilter}
                onChange={(e) => setMistakeFilter(e.target.value)}
                className="theme-card border theme-border rounded-lg px-2.5 py-1.5 text-xs theme-text"
              >
                <option value="ALL">All Mistake Types</option>
                {mistakeOptions.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Main Flashcard Interactive Arena */}
      {loadError ? (
        <div className="bg-[#0f0f12] border border-rose-500/30 rounded-xl p-8 text-center max-w-xl mx-auto space-y-4 shadow-2xl">
          <div className="inline-flex items-center justify-center p-4 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/30 shadow-lg">
            <Zap className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-black text-white">Revision Deck Could Not Load</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Your learned mistakes are still saved, but this view could not fetch them right now.
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchRevisionData();
            }}
            className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-xs rounded-lg shadow-lg transition"
          >
            Retry
          </button>
        </div>
      ) : statusTab !== 'REVIEW' ? (
        <div className="space-y-3">
          {filteredDeckCards.length === 0 ? (
            <div className="theme-card border theme-border rounded-xl p-8 text-center space-y-2">
              <p className="text-sm font-semibold theme-text">No cards match this filter.</p>
              <p className="text-xs theme-muted">Try switching tabs or clearing your topic/mistake filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDeckCards.map((card) => (
                <div key={card.id} className="theme-card border theme-border rounded-xl p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold theme-accent-badge uppercase">
                        {card.pattern}
                      </span>
                      <DifficultyBadge difficulty={card.problem?.difficulty || 'EASY'} />
                    </div>
                    <Link href={`/problems/${card.problem?.slug || card.problemId}`} className="block text-sm font-bold theme-text hover:theme-accent-text transition">
                      {card.problem?.title}
                    </Link>
                    <p className="text-xs theme-muted line-clamp-2">{card.keyTakeaway}</p>
                    {card.notes && (
                      <p className="text-[11px] theme-text border-l-2 border-amber-400/50 pl-2">
                        Note: {card.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t theme-border text-[11px] theme-muted font-mono">
                    <span>Interval: {card.interval}d · Reps: {card.repetitions}</span>
                    <span>Due: {new Date(card.dueDate).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : dueCards.length > 0 && currentCard ? (
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Progress Bar */}
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>Card {currentIdx + 1} of {dueCards.length}</span>
            <span className="font-mono text-amber-400 font-bold">{Math.round(((currentIdx + 1) / dueCards.length) * 100)}% of due cards</span>
          </div>
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${((currentIdx + 1) / dueCards.length) * 100}%` }}
            />
          </div>

          {/* 3D Flip Flashcard */}
          <motion.div
            onClick={() => setIsFlipped(!isFlipped)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setIsFlipped((previous) => !previous);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={isFlipped ? 'Show revision question' : 'Reveal revision answer'}
            className="cursor-pointer min-h-[380px] bg-[#0f0f12] border border-white/10 hover:border-amber-400/50 rounded-xl p-5 sm:p-8 shadow-2xl relative flex flex-col justify-between transition-all group overflow-hidden"
          >
            <div className="absolute top-0 left-0 right-0 h-px bg-amber-400/70" />

            {/* Front of Card */}
            {!isFlipped ? (
              <div className="space-y-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="px-3 py-1 rounded-md text-xs font-bold bg-amber-400/10 text-amber-300 border border-amber-400/30 uppercase tracking-wider whitespace-normal break-words max-w-full">
                      Pattern: {currentCard.pattern}
                    </span>
                    <DifficultyBadge difficulty={currentCard.problem?.difficulty || 'EASY'} />
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black text-white group-hover:text-amber-300 transition">
                    {currentCard.problem?.title}
                  </h2>
                  {currentCard.failureCount > 0 && (
                    <div className="mt-4 p-3 rounded-lg bg-amber-400/10 border border-amber-400/25">
                      <div className="text-[10px] uppercase tracking-wider font-bold text-amber-300">
                        Learned from {currentCard.failureCount} failed {currentCard.failureCount === 1 ? 'attempt' : 'attempts'}
                        {currentCard.lastFailureType ? ` · ${currentCard.lastFailureType}` : ''}
                      </div>
                      <p className="text-xs text-amber-100/80 mt-1">This card was brought forward because the platform found a weak spot in your latest submission.</p>
                    </div>
                  )}
                  <ProblemMarkdown
                    content={currentCard.problem?.statement || ''}
                    size="compact"
                    className="mt-2 line-clamp-4 text-xs"
                  />
                </div>

                <div className="p-4 rounded-lg bg-[#08080a] border border-white/10 text-center space-y-1">
                  <span className="text-xs font-bold text-amber-400 flex items-center justify-center gap-1.5">
                    <RotateCw className="w-4 h-4 animate-spin-slow" /> Click or Tap to Flip & Reveal Answer Logic
                  </span>
                </div>
              </div>
            ) : (
              /* Back of Card */
              <div className="space-y-6 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                      Solution Key & Takeaway
                    </span>
                    <span className="text-xs theme-muted font-mono">
                      Interval: {currentCard.interval}d · Ease: {(currentCard.easeFactor ?? 2.5).toFixed(2)}
                    </span>
                  </div>

                  <div className="p-4 rounded-lg bg-amber-400/5 border border-amber-400/20 space-y-2">
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-400" /> Socratic Key Logic
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {currentCard.keyTakeaway}
                    </p>
                  </div>

                  {currentCard.failureCount > 0 && (
                    <div className="p-4 rounded-lg bg-amber-400/5 border border-amber-400/20 space-y-3">
                      <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                        <Zap className="w-4 h-4 text-amber-400" /> What tripped you up
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                        Latest {currentCard.lastFailureType || 'failed'} submission
                      </div>
                      {currentCard.lastError && (
                        <pre className="text-[11px] text-amber-100/90 bg-[#08080a] border border-amber-400/20 rounded-lg p-2 whitespace-pre-wrap break-words max-h-24 overflow-auto">{currentCard.lastError}</pre>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                        <div className="bg-[#08080a] rounded-lg p-2 border border-white/5"><span className="block text-slate-400 uppercase text-[9px]">Input</span><span className="text-slate-200 break-words">{currentCard.lastFailedInput || 'Unavailable'}</span></div>
                        <div className="bg-[#08080a] rounded-lg p-2 border border-white/5"><span className="block text-slate-400 uppercase text-[9px]">Expected</span><span className="text-amber-300 break-words">{currentCard.lastExpectedOutput || 'Unavailable'}</span></div>
                        <div className="bg-[#08080a] rounded-lg p-2 border border-white/5"><span className="block text-slate-400 uppercase text-[9px]">Your output</span><span className="text-rose-300 break-words">{currentCard.lastActualOutput || 'No output'}</span></div>
                      </div>
                    </div>
                  )}

                  {complexity && (
                    <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase block">Time Complexity</span>
                        <span className="text-amber-300 font-bold">{complexity.time}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase block">Space Complexity</span>
                        <span className="text-slate-200 font-bold">{complexity.space}</span>
                      </div>
                    </div>
                  )}

                  {currentCard.reviewHistory && currentCard.reviewHistory.length > 0 && (
                    <div className="p-3 rounded-xl theme-page-bg border theme-border space-y-2">
                      <div className="text-[10px] uppercase tracking-wider font-bold theme-muted">
                        Recent Review History ({currentCard.reviewHistory.length})
                      </div>
                      <div className="space-y-1 max-h-24 overflow-y-auto text-[11px] font-mono">
                        {currentCard.reviewHistory.slice(0, 5).map((entry) => (
                          <div key={entry.id} className="flex items-center justify-between gap-2 theme-muted">
                            <span>
                              <strong className="theme-text">{entry.quality}</strong> · {entry.previousInterval}d &rarr; {entry.nextInterval}d (EF {entry.nextEaseFactor.toFixed(2)})
                            </span>
                            <span>
                              {new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(entry.reviewedAt))}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>

          {isFlipped && (
            <div className="space-y-3">
              <div className="theme-card border theme-border rounded-xl p-4 space-y-2">
                <label htmlFor="revision-notes-input" className="block text-[11px] font-bold uppercase tracking-wider theme-muted">
                  Personal Notes
                </label>
                <textarea
                  id="revision-notes-input"
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Write what to watch out for next time (e.g. handle empty input, check invariant)..."
                  className="w-full theme-page-bg border theme-border rounded-lg px-3 py-2 text-xs theme-text focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={() => handleSaveNotes(currentCard.id, notesDraft)}
                    className="px-3 py-1.5 rounded-lg theme-btn-secondary text-xs font-semibold transition"
                  >
                    {savingNotes ? 'Saving...' : 'Save Note'}
                  </button>
                </div>
              </div>
              <Link
                href={`/problems/${currentCard.problem?.slug || currentCard.problemId}`}
                className="w-full py-2.5 theme-card hover:opacity-90 border theme-border theme-accent-text text-xs font-bold rounded-lg text-center flex items-center justify-center gap-1.5 transition"
              >
                <span>Re-Solve Problem Code Workspace</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {/* Self Rating Buttons (SM-2 Spaced Repetition) */}
          <div className="space-y-2">
            <div className="text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Rate Your Recall Performance
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
              <button
                onClick={() => handleRateCard('AGAIN')}
                disabled={submitting}
                className="py-3 px-2 sm:px-4 rounded-lg bg-rose-600/15 border border-rose-500/40 hover:bg-rose-600/25 text-rose-300 font-bold text-xs transition flex flex-col items-center gap-0.5"
              >
                <span className="flex items-center gap-1">
                  {selectedQuality === 'AGAIN' ? <Loader2 className="w-3 h-3 animate-spin" /> : <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />}
                  Again
                </span>
                <span className="text-[10px] text-rose-400 font-normal">Reset &amp; Retry</span>
              </button>
              <button
                onClick={() => handleRateCard('HARD')}
                disabled={submitting}
                className="py-3 px-2 sm:px-4 rounded-lg bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 text-rose-400 font-bold text-xs transition flex flex-col items-center gap-0.5"
              >
                <span className="flex items-center gap-1">
                  {selectedQuality === 'HARD' ? <Loader2 className="w-3 h-3 animate-spin" /> : <span className="w-2 h-2 rounded-full bg-rose-400" aria-hidden="true" />}
                  Hard
                </span>
                <span className="text-[10px] text-rose-500 font-normal">{reviewLabel('HARD')}</span>
              </button>
              <button
                onClick={() => handleRateCard('GOOD')}
                disabled={submitting}
                className="py-3 px-2 sm:px-4 rounded-lg bg-amber-400/10 border border-amber-400/30 hover:bg-amber-400/20 text-amber-300 font-bold text-xs transition flex flex-col items-center gap-0.5"
              >
                <span className="flex items-center gap-1">
                  {selectedQuality === 'GOOD' ? <Loader2 className="w-3 h-3 animate-spin" /> : <span className="w-2 h-2 rounded-full bg-amber-400" aria-hidden="true" />}
                  Good
                </span>
                <span className="text-[10px] text-amber-500 font-normal">
                  {reviewLabel('GOOD')}
                </span>
              </button>
              <button
                onClick={() => handleRateCard('EASY')}
                disabled={submitting}
                className="py-3 px-2 sm:px-4 rounded-lg bg-[#111115] border border-white/10 hover:border-amber-400/40 text-slate-200 font-bold text-xs transition flex flex-col items-center gap-0.5"
              >
                <span className="flex items-center gap-1">
                  {selectedQuality === 'EASY' ? <Loader2 className="w-3 h-3 animate-spin" /> : <span className="w-2 h-2 rounded-full bg-slate-300" aria-hidden="true" />}
                  Easy
                </span>
                <span className="text-[10px] text-slate-400 font-normal">
                  {reviewLabel('EASY')}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Deck Empty or Completed View */
        <div className="bg-[#0f0f12] border border-white/10 rounded-xl p-8 text-center max-w-xl mx-auto space-y-4 shadow-2xl">
          <div className="inline-flex items-center justify-center p-4 rounded-lg bg-amber-400/10 text-amber-400 border border-amber-400/30 shadow-lg">
            {hasAnyCards ? <CheckCircle2 className="w-10 h-10" /> : <Brain className="w-10 h-10" />}
          </div>
          <h2 className="text-2xl font-black text-white">
            {isGuest ? 'Sign In to Build Your Deck' : hasAnyCards ? 'All Revisions Completed Today' : 'No Learned Mistakes Yet'}
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {hasAnyCards
              ? `Great job! You have revised all due DSA flashcards for today.${nextDueLabel ? ` Next review: ${nextDueLabel}.` : ' The next cards will return when their memory interval is due.'}`
              : 'Submit code or run sample cases. When the platform catches a wrong answer, runtime error, timeout, or compile error, it will turn that stuck point into a due revision card.'}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            {isGuest && (
              <Link href="/login?next=/revision" className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-xs rounded-lg shadow-lg transition">
                Sign In
              </Link>
            )}
            <Link
              href="/problems"
              className={`px-5 py-2.5 font-bold text-xs rounded-lg shadow-lg transition ${isGuest ? 'theme-btn-secondary' : 'bg-amber-400 hover:bg-amber-300 text-[#08080a]'}`}
            >
              {isGuest ? 'Browse Problems' : 'Solve More Problems'}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
