'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Lightbulb, Loader2, ShieldCheck, Timer } from 'lucide-react';
import CodeLines from '@/components/practice/CodeLines';
import { ProblemMarkdown } from '@/components/ui/ProblemMarkdown';
import { ApiError, requestJson } from '@/lib/api';
import type { DefenseView } from '@/lib/defense';

interface ProblemInfo {
  slug: string;
  title: string;
  statement: string;
  constraints: string;
  examples: Array<{ input: string; output: string }>;
}
interface Loaded { problem: ProblemInfo; solved: boolean; defended: boolean; round: DefenseView | null }
interface Outputs { ownOutput: string; changedOutput: string }
interface MoveReply { round: DefenseView; message?: string; outputs?: Outputs }

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const tries = (count: number) => `${count} ${count === 1 ? 'try' : 'tries'} left`;
const crashText = (output: string) => (output === 'error' ? 'crashes or runs too long' : output || '(nothing)');
const boxClass = 'w-full rounded-lg border theme-border theme-page-bg p-3 font-mono text-sm theme-text focus:outline-none focus:ring-2 focus:ring-amber-400';

export default function DefendProblemPage() {
  const { slug } = useParams<{ slug: string }>();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [round, setRound] = useState<DefenseView | null>(null);
  const [deadline, setDeadline] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [text, setText] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [outputs, setOutputs] = useState<Outputs | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const showRound = useCallback((next: DefenseView | null) => {
    setRound(next);
    setSecondsLeft(next?.secondsLeft ?? 0);
    setDeadline(Date.now() + (next?.secondsLeft ?? 0) * 1000);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    requestJson<Loaded>(`/api/defense?slug=${encodeURIComponent(slug)}`, undefined, controller.signal)
      .then((data) => { setLoaded(data); showRound(data.round); })
      .catch((caught: ApiError) => { if (!controller.signal.aborted) setLoadError(caught); });
    return () => controller.abort();
  }, [slug, showRound]);

  const isPlaying = round?.status === 'ATTACK' || round?.status === 'PREDICT';
  const roundId = round?.id;

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => setSecondsLeft(Math.max(0, Math.round((deadline - Date.now()) / 1000))), 500);
    return () => clearInterval(timer);
  }, [isPlaying, deadline]);

  const start = async () => {
    setIsBusy(true);
    setNote('');
    setOutputs(null);
    setText('');
    try {
      showRound((await requestJson<MoveReply>('/api/defense', { slug })).round);
    } catch (caught: unknown) {
      setNote((caught as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const move = useCallback(async (body: Record<string, string>) => {
    if (!roundId) return;
    setIsBusy(true);
    setNote('');
    try {
      const reply = await requestJson<MoveReply>(`/api/defense/${roundId}`, body);
      if (reply.round.status !== 'ATTACK' && body.action !== 'hint') setText('');
      setNote(reply.message ?? '');
      if (body.action !== 'hint') setOutputs(reply.outputs ?? null);
      showRound(reply.round);
      if (reply.round.status === 'PASSED') setLoaded((current) => current && { ...current, defended: true });
    } catch (caught: unknown) {
      setNote((caught as Error).message);
    } finally {
      setIsBusy(false);
    }
  }, [roundId, showRound]);

  // The server decides when time is up; this only asks it once the clock reaches zero.
  const isTimeUp = isPlaying && secondsLeft === 0 && deadline > 0;
  useEffect(() => {
    if (!isTimeUp) return undefined;
    const timer = setTimeout(() => void move({ action: 'time' }), 1200);
    return () => clearTimeout(timer);
  }, [isTimeUp, move]);

  if (loadError || !loaded) {
    return (
      <div className="min-h-screen theme-page-bg px-4 py-20 text-center font-sans text-sm theme-text">
        {loadError ? (
          <div role="alert" className="space-y-4">
            <p>{loadError.message}</p>
            {loadError.status === 401 && <Link href={`/login?next=/defend/${slug}`} className="inline-block rounded-lg theme-btn-primary px-4 py-2 font-bold">Sign in</Link>}
          </div>
        ) : (
          <p role="status" className="flex items-center justify-center gap-2 theme-muted"><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading...</p>
        )}
      </div>
    );
  }

  const { problem } = loaded;
  const ended = round?.status === 'PASSED' || round?.status === 'FAILED';
  const change = round?.change;

  return (
    <div className="min-h-screen theme-page-bg font-sans">
      <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link href="/defend" className="inline-flex items-center gap-1 text-xs font-semibold theme-accent-text hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Defend Your Code
            </Link>
            <h1 className="flex flex-wrap items-center gap-2 text-xl font-extrabold theme-text sm:text-2xl">
              {problem.title}
              {loaded.defended && <span className="inline-flex items-center gap-1 text-xs font-bold theme-success-text"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Defended</span>}
            </h1>
          </div>
          {isPlaying && (
            <p className="flex items-center gap-1.5 text-sm font-bold tabular-nums theme-text"><Timer className="h-4 w-4 theme-accent-text" aria-hidden="true" /> <span className="sr-only">Time left</span>{clock(secondsLeft)}</p>
          )}
        </header>

        {!round ? (
          <section className="max-w-2xl space-y-4 rounded-xl border theme-border theme-card p-6">
            {loaded.solved ? (
              <>
                <p className="text-sm theme-text">
                  AlgoLamp will change one small thing in your accepted code, such as <code className="font-mono">{'<'}</code> to <code className="font-mono">{'<='}</code>.
                  Spot it, find an input that breaks it, then predict one answer. You have 15 minutes and 5 tries.
                </p>
                <button type="button" onClick={() => void start()} disabled={isBusy} className="inline-flex items-center gap-2 rounded-lg theme-btn-primary px-5 py-2.5 text-sm font-bold disabled:opacity-60">
                  {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {isBusy ? 'Changing your code...' : 'Start'}
                </button>
              </>
            ) : (
              <>
                <p className="text-sm theme-text">Solve this problem first, then come back to defend it.</p>
                <Link href={`/problems/${problem.slug}`} className="inline-block rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold">Open the problem</Link>
              </>
            )}
            {note && <p role="alert" className="text-sm theme-error-text">{note}</p>}
          </section>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <section className="min-w-0 space-y-3">
              <h2 className="text-sm font-bold theme-text">Your code, with one thing changed</h2>
              <CodeLines code={round.changedCode} label="Changed code" highlight={change?.line} />
              {change && (
                <div className="space-y-1 rounded-xl border theme-border theme-card p-4 text-xs theme-text">
                  <p className="font-bold">Line {change.line}: the change is about {change.about}</p>
                  <p className="break-words font-mono [font-variant-ligatures:none] theme-success-text">Yours: {change.before}</p>
                  <p className="break-words font-mono [font-variant-ligatures:none] theme-error-text">Changed: {change.after}</p>
                </div>
              )}
              <details className="rounded-xl border theme-border theme-card p-4 text-sm">
                <summary className="cursor-pointer font-semibold theme-text">Show the problem</summary>
                <div className="space-y-3 pt-3">
                  <ProblemMarkdown content={problem.statement} size="compact" />
                  <ProblemMarkdown content={problem.constraints} size="compact" className="text-xs" />
                </div>
              </details>
            </section>

            <section className="min-w-0 space-y-4 rounded-xl border theme-border theme-card p-5">
              {round.status === 'ATTACK' && (
                <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void move({ action: 'attack', input: text }); }}>
                  <h2 className="text-base font-bold theme-text">Step 1 of 2: break it</h2>
                  <p className="text-sm theme-muted">Give an input where your code and the changed code disagree. The examples do not count.</p>
                  <p className="overflow-x-auto whitespace-pre font-mono text-xs theme-muted">Example: {problem.examples[0]?.input}</p>
                  <textarea aria-label="Breaking input" rows={3} spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} className={boxClass} />
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="submit" disabled={isBusy || !text.trim()} className="inline-flex items-center gap-2 rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold disabled:opacity-60">
                      {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Run both
                    </button>
                    {!change && (
                      <button type="button" disabled={isBusy} onClick={() => void move({ action: 'hint' })} className="inline-flex items-center gap-1.5 rounded-lg theme-btn-secondary px-4 py-2 text-sm font-semibold">
                        <Lightbulb className="h-4 w-4" aria-hidden="true" /> Show the change
                      </button>
                    )}
                    <span className="text-xs theme-muted">{tries(round.attemptsLeft)}</span>
                  </div>
                </form>
              )}

              {round.status === 'PREDICT' && round.prediction && (
                <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void move({ action: 'predict', answer: text }); }}>
                  <h2 className="text-base font-bold theme-text">Step 2 of 2: predict it</h2>
                  <p className="text-sm theme-text">
                    What does {round.prediction.target === 'own' ? <strong>your original code</strong> : <strong>the changed code</strong>} give for this input?
                  </p>
                  <pre className="overflow-x-auto rounded-lg border theme-border theme-page-bg p-3 font-mono text-sm theme-text">{round.prediction.input}</pre>
                  <input aria-label="Your prediction" autoComplete="off" spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} className={boxClass} />
                  <p className="text-xs theme-muted">If you think it crashes or never ends, type error.</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="submit" disabled={isBusy || !text.trim()} className="rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold disabled:opacity-60">Check</button>
                    <span className="text-xs theme-muted">{tries(round.attemptsLeft)}</span>
                  </div>
                </form>
              )}

              {ended && (
                <div role="status" className="space-y-3">
                  <h2 className={`flex items-center gap-2 text-lg font-bold ${round.status === 'PASSED' ? 'theme-success-text' : 'theme-text'}`}>
                    {round.status === 'PASSED' ? <><ShieldCheck className="h-5 w-5" aria-hidden="true" /> Defended</> : 'Not defended this time'}
                  </h2>
                  <p className="text-sm theme-muted">
                    {round.status === 'PASSED'
                      ? 'You know this code, not just that it passes.'
                      : 'It is in your Revision Deck, so it will come back. The change is marked in the code.'}
                  </p>
                  {round.breakingInput && <p className="break-words font-mono text-xs theme-text">Your breaking input: {round.breakingInput}</p>}
                  {round.status === 'FAILED' && round.answer !== null && round.prediction && (
                    <p className="break-words font-mono text-xs theme-text">For {round.prediction.input} the answer was {crashText(round.answer)}</p>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => void start()} disabled={isBusy} className="inline-flex items-center gap-2 rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold disabled:opacity-60">
                      {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} {round.status === 'PASSED' ? 'Play again' : 'Try again'}
                    </button>
                    <Link href="/defend" className="rounded-lg theme-btn-secondary px-4 py-2 text-sm font-semibold">Defend another</Link>
                  </div>
                </div>
              )}

              {note && !ended && <p role="status" className="text-sm font-semibold theme-text">{note}</p>}
              {note && ended && note !== 'Defended.' && <p className="text-xs theme-muted">{note}</p>}
              {outputs && (
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs theme-text">
                  <dt className="theme-muted">Your code</dt><dd className="break-words font-mono">{crashText(outputs.ownOutput)}</dd>
                  <dt className="theme-muted">Changed code</dt><dd className="break-words font-mono">{crashText(outputs.changedOutput)}</dd>
                </dl>
              )}
              {isPlaying && (
                <button type="button" disabled={isBusy} onClick={() => void move({ action: 'give-up' })} className="text-xs font-semibold theme-muted hover:underline">
                  Give up and show the answer
                </button>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
