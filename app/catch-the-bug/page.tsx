'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, RefreshCw, SearchCode } from 'lucide-react';
import CodeLines from '@/components/practice/CodeLines';
import { requestJson } from '@/lib/api';
import type { BugLanguage, PublicBug } from '@/lib/bugHunt';
import { readEditorLanguage } from '@/lib/drafts';

interface Answer { line: number; right: string; why: string }
interface Failure { input: string; expected: string; got: string }
interface Reply { correct?: boolean; fixed?: boolean; failure?: Failure; answer?: Answer }

const fieldClass = 'w-full rounded-lg border theme-border theme-page-bg p-3 font-mono text-sm theme-text focus:outline-none focus:ring-2 focus:ring-amber-400';

export default function CatchTheBugPage() {
  const [bugs, setBugs] = useState<PublicBug[] | null>(null);
  const [index, setIndex] = useState<number>(0);
  const [language, setLanguage] = useState<BugLanguage>('cpp');
  const [found, setFound] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [misses, setMisses] = useState<number>(0);
  const [fix, setFix] = useState<string>('');
  const [failure, setFailure] = useState<Failure | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [wasRevealed, setWasRevealed] = useState<boolean>(false);
  const [caught, setCaught] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const clearAnswer = useCallback(() => {
    setFound(null);
    setPicked(null);
    setMisses(0);
    setFix('');
    setFailure(null);
    setAnswer(null);
    setWasRevealed(false);
    setNote('');
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    setBugs(null);
    try {
      const kind = new URLSearchParams(window.location.search).get('kind');
      const data = await requestJson<{ bugs: PublicBug[] }>(`/api/catch-the-bug${kind ? `?kind=${encodeURIComponent(kind)}` : ''}`, undefined, signal);
      setBugs(data.bugs);
      setIndex(0);
      setCaught(0);
      clearAnswer();
    } catch (failed: unknown) {
      if (!signal?.aborted) setError((failed as Error).message);
    }
  }, [clearAnswer]);

  useEffect(() => {
    const controller = new AbortController();
    if (readEditorLanguage() === 'python') setLanguage('python');
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const bug = bugs?.[index];
  const lines = bug?.code[language].split('\n') ?? [];

  const ask = async (body: object, onReply: (reply: Reply) => void) => {
    if (!bug) return;
    setIsBusy(true);
    setNote('');
    try {
      onReply(await requestJson<Reply>('/api/catch-the-bug', { id: bug.id, language, ...body }));
    } catch (failed: unknown) {
      setNote((failed as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const pick = (line: number) => {
    setPicked(line);
    void ask({ line }, (reply) => {
      if (reply.correct) {
        setFound(line);
        setFix(lines[line - 1]);
        setNote('That is the line. Now fix it.');
      } else {
        setMisses((count) => count + 1);
        setNote(`Line ${line} is fine. Look again.`);
      }
    });
  };

  const checkFix = () => ask({ fix }, (reply) => {
    setFailure(reply.failure ?? null);
    if (!reply.fixed || !reply.answer) return;
    setAnswer(reply.answer);
    setCaught((count) => count + 1);
  });

  const reveal = () => ask({ reveal: true }, (reply) => {
    if (!reply.answer) return;
    setAnswer(reply.answer);
    setFound(reply.answer.line);
    setWasRevealed(true);
    setFailure(null);
  });

  return (
    <div className="min-h-screen theme-page-bg font-sans">
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="space-y-2">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight theme-text sm:text-3xl">
            <SearchCode className="h-6 w-6 theme-accent-text" aria-hidden="true" />
            Catch the Bug
          </h1>
          <p className="text-sm theme-muted">
            This is the kind of code an AI hands you: it looks right and passes the example, but one line is wrong.
          </p>
        </header>

        {error ? (
          <div role="alert" className="space-y-4 rounded-xl border theme-border theme-card p-8 text-center">
            <p className="text-sm theme-text">{error}</p>
            <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold">
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          </div>
        ) : !bugs ? (
          <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm theme-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading...
          </div>
        ) : !bug ? (
          <section className="space-y-4 rounded-xl border theme-border theme-card p-8 text-center">
            <h2 className="text-xl font-bold theme-text">You fixed {caught} of {bugs.length}</h2>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => void load()} className="rounded-lg theme-btn-primary px-5 py-2.5 text-sm font-bold">Start another round</button>
              <Link href="/defend" className="rounded-lg theme-btn-secondary px-5 py-2.5 text-sm font-semibold">Defend your own code</Link>
            </div>
          </section>
        ) : (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold theme-muted">Bug {index + 1} of {bugs.length}</p>
              <select
                aria-label="Programming language"
                value={language}
                disabled={isBusy}
                onChange={(event) => { setLanguage(event.target.value as BugLanguage); clearAnswer(); }}
                className="rounded-lg border theme-border theme-card theme-text px-3 py-1.5 text-xs font-semibold"
              >
                <option value="cpp">C++</option>
                <option value="python">Python 3</option>
              </select>
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-bold theme-text">{bug.title}</h2>
              <p className="text-sm theme-text">{bug.task}</p>
              <p className="break-words font-mono text-xs theme-muted">Passes: {bug.example.input} gives {bug.example.output}</p>
            </div>

            {!found && <p className="text-sm font-semibold theme-text">Tap the line that is wrong.</p>}
            <CodeLines key={`${bug.id}:${language}`} code={bug.code[language]} label="Code with a bug" highlight={found ?? picked} onPick={found || isBusy ? undefined : pick} />

            {note && <p role="status" className="text-sm font-semibold theme-text">{note}</p>}

            {found && !answer && (
              <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void checkFix(); }}>
                <textarea aria-label="Your fix" rows={2} spellCheck={false} value={fix} onChange={(event) => setFix(event.target.value)} className={fieldClass} />
                <button type="submit" disabled={isBusy || !fix.trim()} className="inline-flex items-center gap-2 rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold disabled:opacity-60">
                  {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Run the fix
                </button>
                {failure && (
                  <dl role="status" className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl border theme-border theme-card p-4 text-xs theme-text">
                    <dt className="theme-muted">Still fails on</dt><dd className="break-words font-mono">{failure.input}</dd>
                    <dt className="theme-muted">Should give</dt><dd className="break-words font-mono">{failure.expected}</dd>
                    <dt className="theme-muted">Gives</dt><dd className="whitespace-pre-wrap break-words font-mono">{failure.got || '(nothing)'}</dd>
                  </dl>
                )}
              </form>
            )}

            {!answer && (misses > 0 || found) && (
              <button type="button" disabled={isBusy} onClick={() => void reveal()} className="text-xs font-semibold theme-muted hover:underline">Show the answer</button>
            )}

            {answer && (
              <div role="status" className="space-y-3 rounded-xl border theme-border theme-card p-5">
                <h3 className={`text-base font-bold ${wasRevealed ? 'theme-text' : 'theme-success-text'}`}>{wasRevealed ? `It was line ${answer.line}` : 'Fixed'}</h3>
                <p className="text-sm theme-text">{answer.why}</p>
                <p className="break-words font-mono text-xs theme-success-text">One right fix: {answer.right}</p>
                <button type="button" onClick={() => { clearAnswer(); setIndex((current) => current + 1); window.scrollTo({ top: 0 }); }} className="inline-flex items-center gap-2 rounded-lg theme-btn-primary px-4 py-2 text-sm font-bold">
                  {index + 1 < bugs.length ? 'Next bug' : 'See results'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
