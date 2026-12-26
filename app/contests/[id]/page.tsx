'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { ProblemMarkdown } from '@/components/ui/ProblemMarkdown';
import { ScoreboardParticipant } from '@/app/api/contests/[id]/leaderboard/route';
import {
  Trophy,
  Clock,
  Code2,
  ListOrdered,
  FileText,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  RefreshCw,
  UserPlus,
} from 'lucide-react';

const CodeEditor = dynamic(() => import('@/components/editor/CodeEditor'), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-xs text-slate-500">Loading editor...</div>,
});

const LANGUAGES = [
  { id: 'python', label: 'Python 3' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'go', label: 'Go' },
];

interface ContestProblem {
  id: string;
  slug: string;
  title: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  points: number;
  order: number;
  statement?: string;
  inputFormat?: string;
  outputFormat?: string;
  constraints?: string;
  codeTemplates: Array<{ language: string; code: string }>;
  sampleTests: Array<{ input: string; expectedOutput: string }>;
}

interface ContestDetail {
  id: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  isRated: boolean;
  status: string;
  durationSeconds: number;
  remainingSeconds: number;
  startsInSeconds: number;
  participantCount: number;
  isRegistered: boolean;
  problems: ContestProblem[];
}

export default function ContestArenaPage({ params }: { params: Promise<{ id: string }> }) {
  const [routeId, setRouteId] = useState<string | null>(null);
  const [contest, setContest] = useState<ContestDetail | null>(null);
  const [scoreboard, setScoreboard] = useState<ScoreboardParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'problems' | 'scoreboard' | 'submissions'>('problems');
  const [selectedProblem, setSelectedProblem] = useState<ContestProblem | null>(null);

  const [timeLeft, setTimeLeft] = useState<number>(0);

  const [language, setLanguage] = useState('python');
  /** Code by problem and language, so switching between them loses nothing. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draftKey = `${selectedProblem?.id}:${language}`;
  const code = drafts[draftKey]
    ?? selectedProblem?.codeTemplates.find((template) => template.language === language)?.code
    ?? '';
  const [submitting, setSubmitting] = useState(false);
  const [submissionVerdict, setSubmissionVerdict] = useState<string | null>(null);
  const [scoreAwarded, setScoreAwarded] = useState(0);

  useEffect(() => {
    let cancelled = false;
    params.then(({ id }) => {
      if (!cancelled) setRouteId(id);
    });
    return () => {
      cancelled = true;
    };
  }, [params]);

  const loadContestData = useCallback(async (signal?: AbortSignal) => {
    if (!routeId) return;
    setLoading(true);
    setError(null);
    setIsNotFound(false);
    try {
      const [cRes, sRes] = await Promise.all([
        fetch(`/api/contests/${routeId}`, { credentials: 'include', signal }),
        fetch(`/api/contests/${routeId}/leaderboard`, { credentials: 'include', signal }),
      ]);

      if (!cRes.ok) {
        const errData = await cRes.json().catch(() => null);
        if (cRes.status === 404) {
          setIsNotFound(true);
        }
        throw new Error(errData?.error || 'Failed to load contest');
      }

      const cData = await cRes.json();
      setContest(cData.contest);
      setTimeLeft(cData.contest.status === 'UPCOMING' ? cData.contest.startsInSeconds : cData.contest.remainingSeconds);
      if (cData.contest.problems?.length > 0) {
        setSelectedProblem((prev) => prev || cData.contest.problems[0]);
      } else {
        setSelectedProblem(null);
      }

      if (sRes.ok) {
        const sData = await sRes.json();
        setScoreboard(sData.leaderboard || []);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        console.error(err);
        setError(err instanceof Error ? err.message : 'Unable to load contest arena.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [routeId]);

  useEffect(() => {
    if (!routeId) return;
    const controller = new AbortController();
    void loadContestData(controller.signal);
    return () => controller.abort();
  }, [routeId, loadContestData]);

  const handleRegister = async () => {
    if (!routeId || registering) return;
    setRegistering(true);
    setRegisterError(null);
    try {
      const res = await fetch(`/api/contests/${routeId}/register`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setRegisterError(data?.error || 'Unable to register for this contest.');
        return;
      }
      setContest((prev) =>
        prev
          ? {
              ...prev,
              isRegistered: true,
              participantCount: prev.isRegistered ? prev.participantCount : prev.participantCount + 1,
            }
          : prev
      );
      const sRes = await fetch(`/api/contests/${routeId}/leaderboard`, { credentials: 'include' });
      if (sRes.ok) {
        const sData = await sRes.json();
        setScoreboard(sData.leaderboard || []);
      }
    } catch (err) {
      setRegisterError(err instanceof Error ? err.message : 'Unable to register right now.');
    } finally {
      setRegistering(false);
    }
  };

  // Live timer interval
  useEffect(() => {
    if (timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft]);

  // Load the problems when the contest opens, and the final results when it closes.
  const contestStatus = contest?.status;
  useEffect(() => {
    if (timeLeft > 0 || !contestStatus || contestStatus === 'ENDED') return;
    const refresh = setTimeout(() => void loadContestData(), 1000);
    return () => clearTimeout(refresh);
  }, [timeLeft, contestStatus, loadContestData]);

  const formatTimer = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSubmit = async () => {
    if (!selectedProblem) return;
    setSubmitting(true);
    setSubmissionVerdict(null);
    setScoreAwarded(0);
    try {
      const response = await fetch(`/api/contests/${routeId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          problemId: selectedProblem.id,
          language,
          code,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setSubmissionVerdict(data.error || 'Submission failed');
        return;
      }

      setSubmissionVerdict(data.verdict);
      setScoreAwarded(data.scoreAwarded || 0);
      const scoreboardResponse = await fetch(`/api/contests/${routeId}/leaderboard`, { credentials: 'include' });
      if (scoreboardResponse.ok) {
        const scoreboardData = await scoreboardResponse.json();
        setScoreboard(scoreboardData.leaderboard || []);
      }
    } catch (error) {
      console.error('Contest submission failed:', error);
      setSubmissionVerdict('Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
          <p className="text-sm">Connecting to Contest Arena...</p>
        </div>
      </div>
    );
  }

  if (error || !contest) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="text-center bg-slate-900 border border-slate-800 rounded-xl p-6 sm:p-8 max-w-md w-full space-y-4">
          <h2 className="text-lg font-bold text-rose-400">
            {isNotFound ? 'Contest Not Found' : 'Unable to Load Contest'}
          </h2>
          <p className="text-xs text-slate-400">{error || 'The requested contest could not be loaded.'}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!isNotFound && (
              <button
                type="button"
                onClick={() => void loadContestData()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] text-xs font-bold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
            <Link
              href="/contests"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold transition"
            >
              Back to Contests
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-sm">
        <div className="min-w-0">
          <Link href="/contests" className="text-xs text-amber-400 flex items-center gap-1 mb-2 hover:underline">
            <ChevronLeft className="w-4 h-4" />
            Back to Contests List
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-white break-words">{contest.title}</h1>
            <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
              {contest.status}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{contest.description}</p>
          {registerError && (
            <p role="alert" className="mt-2 text-xs text-rose-400 font-medium">
              {registerError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {contest.status !== 'ENDED' && (
            contest.isRegistered ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Registered</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleRegister}
                disabled={registering}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-xs transition disabled:opacity-50"
              >
                {registering ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                <span>{registering ? 'Registering...' : 'Register'}</span>
              </button>
            )
          )}

          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-center shrink-0 min-w-[140px] sm:min-w-[160px]">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center justify-center gap-1">
              <Clock className="w-3 h-3 text-emerald-400" />
              {contest.status === 'UPCOMING' ? 'Starts In' : contest.status === 'ENDED' ? 'Contest Over' : 'Remaining Time'}
            </span>
            <div className="text-xl font-mono font-extrabold text-emerald-400 mt-1">
              {formatTimer(timeLeft)}
            </div>
          </div>
        </div>
      </div>

      <div className="flex border-b border-slate-800 gap-4 overflow-x-auto">
        <button
          onClick={() => setActiveTab('problems')}
          className={`shrink-0 pb-3 text-xs font-bold transition-colors flex items-center gap-2 border-b-2 ${
            activeTab === 'problems'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Problem Set</span>
        </button>

        <button
          onClick={() => setActiveTab('scoreboard')}
          className={`shrink-0 pb-3 text-xs font-bold transition-colors flex items-center gap-2 border-b-2 ${
            activeTab === 'scoreboard'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <ListOrdered className="w-4 h-4" />
          <span>Real-time Scoreboard</span>
        </button>

        <button
          onClick={() => setActiveTab('submissions')}
          className={`shrink-0 pb-3 text-xs font-bold transition-colors flex items-center gap-2 border-b-2 ${
            activeTab === 'submissions'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>Live Arena Code Editor</span>
        </button>
      </div>

      {activeTab === 'problems' && (
        contest.problems.length === 0 ? (
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-8 text-center space-y-2">
            <h3 className="text-sm font-bold text-white">
              {contest.status === 'UPCOMING' ? 'Problems Open When the Contest Starts' : 'No Problems Assigned Yet'}
            </h3>
            <p className="text-xs text-slate-400">
              {contest.status === 'UPCOMING'
                ? `Starts ${new Date(contest.startTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}. Register now and this page will open the problems by itself.`
                : 'Problems for this contest have not been published yet. Check back shortly.'}
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Contest Problem Set ({contest.problems.length})
            </h3>
            {contest.problems.map((p, idx) => {
              const pointValues = [100, 250, 500, 1000];
              const pts = p.points || pointValues[idx % 4];
              const isSelected = selectedProblem?.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedProblem(p)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-amber-950/40 border-amber-500/80 shadow-md'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400">
                      Problem {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {pts} pts
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white mt-1">{p.title}</h4>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 mt-2">
                    <span className="capitalize">{p.difficulty.toLowerCase()}</span>
                    <Link
                      href={`/problems/${p.slug}`}
                      className="text-amber-400 font-semibold hover:underline"
                    >
                      Solve in Workspace →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-4 backdrop-blur-sm">
            {selectedProblem ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-white">{selectedProblem.title}</h2>
                    <span className="text-xs text-amber-400 font-semibold">
                      Points: {selectedProblem.points || 250} pts
                    </span>
                  </div>
                  <Link
                    href={`/problems/${selectedProblem.slug}`}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-xs transition-colors"
                  >
                    Open Problem Workspace
                  </Link>
                </div>

                <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                  <div>
                    <h4 className="font-bold text-slate-200 mb-1">Problem Statement</h4>
                    <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80">
                      <ProblemMarkdown content={selectedProblem.statement || ''} size="compact" className="text-slate-300" />
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-200 mb-1">Input Format</h4>
                    <p className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 text-[11px]">
                      {selectedProblem.inputFormat}
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-200 mb-1">Constraints</h4>
                    <p className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 text-[11px]">
                      {selectedProblem.constraints}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-400">Select a problem from the left list to view statement.</p>
            )}
          </div>
        </div>
        )
      )}

      {activeTab === 'scoreboard' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-xl backdrop-blur-sm">
          <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Live Contest Scoreboard
            </h3>
            <span className="text-xs text-slate-400">Updates live on submission</span>
          </div>

          {scoreboard.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-200">No participants on the scoreboard yet</p>
              <p className="text-xs text-slate-400">
                Register and submit an accepted solution to claim the top rank.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center">#</th>
                    <th className="py-3 px-4">Participant</th>
                    <th className="py-3 px-4">Rating</th>
                    <th className="py-3 px-4 text-center">Total Score</th>
                    <th className="py-3 px-4 text-center">Penalty Time</th>
                    {contest.problems.map((p, idx) => (
                      <th key={p.id} className="py-3 px-4 text-center">
                        Problem {String.fromCharCode(65 + idx)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {scoreboard.map((user) => (
                    <tr key={user.userId} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 text-center font-bold text-slate-400">
                        {user.rank}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Image
                            src={user.avatar}
                            alt={user.name}
                            width={28}
                            height={28}
                            unoptimized
                            className="w-7 h-7 rounded-full border border-slate-700 bg-slate-800 shrink-0"
                          />
                          <span className="font-bold text-white">{user.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`font-bold ${user.ratingTier.colorClass}`}>
                          {user.rating} ({user.ratingTier.badge})
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-extrabold text-amber-400 text-sm">
                        {user.totalScore}
                      </td>
                      <td className="py-3 px-4 text-center text-slate-400">
                        {user.penaltyTime}m
                      </td>
                      {contest.problems.map((p) => {
                        const ps = user.problemScores?.[p.id];
                        return (
                          <td key={p.id} className="py-3 px-4 text-center">
                            {ps && ps.points > 0 ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">
                                +{ps.points} ({ps.timeMinutes}m)
                              </span>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'submissions' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Code2 className="w-4 h-4 text-amber-400" />
              Submit Solution to Contest
            </h3>
            <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Contest problem"
              value={selectedProblem?.id ?? ''}
              onChange={(e) => setSelectedProblem(contest.problems.find((problem) => problem.id === e.target.value) ?? null)}
              className="max-w-[220px] bg-slate-950 border border-slate-800 text-xs font-bold text-slate-200 rounded-lg px-2.5 py-2"
            >
              {contest.problems.map((problem, index) => (
                <option key={problem.id} value={problem.id}>{String.fromCharCode(65 + index)}. {problem.title}</option>
              ))}
            </select>
            <select
              aria-label="Contest language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-xs font-bold text-slate-200 rounded-lg px-2.5 py-2"
            >
              {LANGUAGES.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
            <button
              onClick={handleSubmit}
              disabled={submitting || !selectedProblem || contest.status !== 'ACTIVE'}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Submit Code</span>
            </button>
            </div>
          </div>

          {selectedProblem ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="lg:h-[520px] lg:overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs">
                <h4 className="text-sm font-bold text-white mb-2">{selectedProblem.title}</h4>
                <ProblemMarkdown content={selectedProblem.statement || ''} size="compact" className="text-slate-300" />
              </div>
              <div className="h-[420px] lg:h-[520px]">
                <CodeEditor
                  language={language}
                  value={code}
                  onChange={(value) => setDrafts((previous) => ({ ...previous, [draftKey]: value }))}
                  onSubmit={contest.status === 'ACTIVE' ? handleSubmit : undefined}
                />
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-slate-400">Problems open when the contest starts.</p>
          )}

          {submissionVerdict && (
            <div role={submissionVerdict === 'Accepted' ? 'status' : 'alert'} aria-live={submissionVerdict === 'Accepted' ? 'polite' : 'assertive'} aria-atomic="true" className={`p-3 rounded-lg flex items-center gap-2 text-xs font-bold ${
              submissionVerdict === 'Accepted'
                ? 'bg-emerald-950/50 border border-emerald-700/60 text-emerald-300'
                : 'bg-rose-950/40 border border-rose-700/60 text-rose-300'
            }`}>
              {submissionVerdict === 'Accepted' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
              <span>Verdict: {submissionVerdict}{scoreAwarded > 0 ? `! +${scoreAwarded} points added to your scoreboard.` : ''}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
