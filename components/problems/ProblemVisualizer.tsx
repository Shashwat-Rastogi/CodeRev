'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronLeft, ChevronRight, Copy, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import visualizerData from '@/public/data/visualizers.json';
import { getLesson } from '@/lib/visualizers/lessons';
import { nextStepQuestion } from '@/lib/visualizers/practice';
import type { Lesson } from '@/lib/visualizers/types';
import { VisualizerScene } from './VisualizerScene';
import { VisualizerTutor } from './VisualizerTutor';

interface ProblemVisualizerProps {
  problemTitle: string;
  /** Problem slug or catalog lesson path. Defaults to one made from the title. */
  lessonPath?: string;
  /** Single column, for the narrow panel on the problem page. */
  embedded?: boolean;
}

export const patternNames: Record<string, string> = {
  'two-pointers': 'Two Pointers',
  'arrays-hashing': 'Arrays & Hashing',
  'sliding-window': 'Sliding Window',
  stack: 'Stack',
  'linked-list': 'Linked List',
  heap: 'Heap',
  'binary-search': 'Binary Search',
  dfs: 'Depth-First Search',
  bfs: 'Breadth-First Search',
  graphs: 'Graphs',
  dp: 'Dynamic Programming',
  backtracking: 'Backtracking',
  greedy: 'Greedy',
  intervals: 'Intervals',
  'prefix-sum': 'Prefix Sum',
  matrices: 'Matrix Traversal',
  'bit-manipulation': 'Bit Manipulation',
};

const patternBySlug = new Map(Object.values(visualizerData).map((entry) => [entry.lessonPath.split('/').pop(), entry.pattern]));

const slugify = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** True when a key press belongs to something else on the page. */
function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || Boolean(target.closest('input, textarea, select, .monaco-editor, [role="dialog"]')));
}

export function ProblemVisualizer({ problemTitle, lessonPath, embedded = false }: ProblemVisualizerProps) {
  const lesson = getLesson(lessonPath || slugify(problemTitle));
  if (!lesson) {
    return (
      <div className="theme-card rounded-xl border theme-border p-8 text-center">
        <p className="text-sm font-semibold theme-text">There is no walkthrough for this problem yet.</p>
        <Link href="/visualizer" className="mt-2 inline-block text-sm font-semibold theme-accent-text hover:underline">Browse the {patternBySlug.size} that exist</Link>
      </div>
    );
  }
  return <LessonPlayer key={lesson.slug} lesson={lesson} title={problemTitle} embedded={embedded} />;
}

function LessonPlayer({ lesson, title, embedded }: { lesson: Lesson; title: string; embedded: boolean }) {
  const { frames, output } = useMemo(() => {
    const run = lesson.run(lesson.sample);
    return { frames: run.frames, output: lesson.outputText(run.result) };
  }, [lesson]);
  const last = frames.length - 1;

  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState<'concept' | 'practice'>('concept');
  const [speed, setSpeed] = useState(1600);
  const [copied, setCopied] = useState(false);
  /** Practice choices by step, in the order they were tried. */
  const [answers, setAnswers] = useState<Record<number, number[]>>({});
  const [furthest, setFurthest] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  const current = frames[step];
  const phaseOf = (index: number) => frames[index].state.find((item) => item.label === 'phase')?.value || `step ${index + 1}`;
  const frameKey = `${lesson.slug}:${step}:${phaseOf(step)}:${current.codeLine}`;
  const practising = mode === 'practice';
  const question = practising ? nextStepQuestion(frames, lesson.code, step) : undefined;
  const tried = answers[step] || [];
  const solved = question !== undefined && tried.includes(question.correctIndex);
  const answered = Object.entries(answers);
  const firstTry = answered.filter(([at, choices]) => nextStepQuestion(frames, lesson.code, Number(at))?.correctIndex === choices[0]).length;

  const goTo = (index: number) => {
    const target = Math.max(0, Math.min(last, index));
    setStep(target);
    setFurthest((value) => Math.max(value, target));
  };
  const jump = (index: number) => {
    setPlaying(false);
    goTo(index);
  };
  const togglePlay = () => {
    if (!playing && step === last) goTo(0);
    setPlaying(!playing);
  };
  const reset = () => {
    setPlaying(false);
    setStep(0);
    setFurthest(0);
    setAnswers({});
  };
  const chooseMode = (next: typeof mode) => {
    if (next === mode) return;
    setMode(next);
    reset();
  };

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (step >= last) {
        setPlaying(false);
        return;
      }
      setStep(step + 1);
      setFurthest((value) => Math.max(value, step + 1));
      if (step + 1 === last) setPlaying(false);
    }, speed);
    return () => window.clearTimeout(timer);
  }, [playing, speed, step, last]);

  // Keep the current step chip in view without moving the page itself.
  useEffect(() => {
    const strip = stripRef.current;
    const chip = strip?.children[step] as HTMLElement | undefined;
    if (strip && chip) strip.scrollTo({ left: chip.offsetLeft - strip.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' });
  }, [step]);

  // The answer appears under the options, which can be below the fold in a short window.
  const attempts = tried.length;
  useEffect(() => {
    if (attempts) feedbackRef.current?.scrollIntoView({ block: 'nearest' });
  }, [attempts, step]);

  const actions = useRef({ jump, togglePlay, reset, step });
  useEffect(() => { actions.current = { jump, togglePlay, reset, step }; });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || isTyping(event.target)) return;
      const act = actions.current;
      if (event.key === ' ') {
        // Space on a focused button or link must keep pressing that control.
        if (event.target instanceof HTMLElement && event.target.closest('button, a')) return;
        act.togglePlay();
      } else if (event.key === 'ArrowRight') act.jump(act.step + 1);
      else if (event.key === 'ArrowLeft') act.jump(act.step - 1);
      else if (event.key.toLowerCase() === 'r') act.reset();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(lesson.code.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const pattern = patternBySlug.get(lesson.slug);
  const iconButton = 'rounded-lg border border-white/10 bg-[#111115] p-2.5 text-slate-200 transition hover:enabled:border-amber-400/50 hover:enabled:text-amber-300 disabled:opacity-40';
  const modeButton = (active: boolean) => `rounded-lg px-3 py-1.5 text-xs font-bold transition ${active ? 'bg-amber-400 text-[#08080a]' : 'border border-white/10 bg-[#111115] text-slate-200 hover:bg-[#18181d]'}`;

  const codePanel = (
    <div className="shrink-0 overflow-hidden rounded-xl border border-slate-800/80 bg-[#08080a]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#111115] px-4 py-2 font-sans">
        <span className="text-xs font-bold text-slate-200">Pseudocode <span className="ml-2 font-normal text-slate-400">Time {lesson.time}, space {lesson.space}</span></span>
        <button type="button" onClick={copyCode} aria-label="Copy pseudocode" className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181d] px-2.5 py-1 text-xs text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300"><Copy className="h-3.5 w-3.5" /> {copied ? 'Copied' : 'Copy'}</button>
      </div>
      <ol className="space-y-0.5 p-2.5 text-xs leading-relaxed">
        {lesson.code.map((line, index) => {
          const active = current.codeLine === index + 1;
          return (
            <li key={index} aria-current={active ? 'true' : undefined} className={`flex gap-3 rounded-md border-l-2 px-2 py-0.5 ${active ? 'border-amber-400 bg-amber-400/10 font-medium text-amber-200' : 'border-transparent text-slate-400'}`}>
              <span className="w-4 shrink-0 select-none text-right text-slate-500">{index + 1}</span>
              <code className="min-w-0 whitespace-pre-wrap break-words font-mono">{line}</code>
            </li>
          );
        })}
      </ol>
    </div>
  );

  const tutor = <VisualizerTutor currentFrame={current} problemTitle={title} step={step} totalSteps={frames.length} frameKey={frameKey} />;

  return (
    <div className={`overflow-hidden rounded-xl border border-white/10 bg-[#0b0b0e] font-mono text-slate-200 ${embedded ? '' : 'lg:grid lg:h-full lg:min-h-[420px] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)]'}`}>
      <section aria-label={`${title} walkthrough`} className="flex min-h-0 min-w-0 flex-col">
        {/* Everything but the controls scrolls, so a short window never hides an answer or the buttons. */}
        <div tabIndex={embedded ? undefined : 0} role="group" aria-label="Current step" className={`flex min-w-0 flex-col gap-2.5 p-3 pb-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400/50 sm:p-4 sm:pb-0 ${embedded ? '' : 'lg:min-h-0 lg:flex-1 lg:overflow-y-auto'}`}>
        <header className="flex shrink-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-sans text-lg font-bold tracking-tight text-white sm:text-xl">{title}{pattern && <span className="ml-2 text-xs font-normal text-slate-400">{patternNames[pattern]}</span>}</h2>
            <p className="mt-0.5 font-sans text-xs text-slate-400">{lesson.focus}.</p>
            <p className="mt-1 break-words text-[11px] text-slate-300"><span className="text-slate-500">Input </span>{lesson.inputText}</p>
          </div>
          <div className="flex shrink-0 gap-2 font-sans">
            <button type="button" aria-pressed={!practising} onClick={() => chooseMode('concept')} className={modeButton(!practising)}>Watch</button>
            <button type="button" aria-pressed={practising} onClick={() => chooseMode('practice')} className={modeButton(practising)}>Practice</button>
          </div>
        </header>

        <div ref={stripRef} className="relative flex shrink-0 gap-1.5 overflow-x-auto pb-1.5">
          {frames.map((_, index) => {
            const selected = index === step;
            const hidden = practising && index > furthest;
            return (
              <button
                key={index}
                type="button"
                aria-current={selected ? 'step' : undefined}
                aria-label={`Step ${index + 1}${hidden ? '' : `: ${phaseOf(index)}`}`}
                disabled={hidden}
                onClick={() => jump(index)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-left font-sans text-xs transition ${selected ? 'border-amber-400/60 bg-amber-400/10 text-slate-100' : 'border-slate-800/80 bg-slate-900/50 text-slate-300 hover:enabled:border-slate-600 disabled:opacity-50'}`}
              >
                <span className={`mr-1.5 font-mono text-[10px] ${selected ? 'text-amber-300' : 'text-slate-500'}`}>{index + 1}</span>
                {hidden ? '?' : phaseOf(index)}
              </button>
            );
          })}
        </div>

        {/* While practising on a wide screen the question sits beside the drawing, so both stay visible. */}
        <div className={`flex min-w-0 flex-col gap-2.5 ${embedded ? '' : `lg:flex-1 lg:shrink-0 ${practising ? 'xl:flex-row' : ''}`}`}>
        <div className={`min-w-0 rounded-xl border border-white/10 bg-[#08080a] ${embedded ? 'h-[380px]' : `h-[360px] lg:h-[320px] lg:shrink-0 lg:grow ${practising ? 'xl:h-[clamp(320px,50vh,560px)] xl:shrink xl:basis-0' : ''}`}`}>
          <VisualizerScene frame={current} />
        </div>

        <div className={`flex min-w-0 shrink-0 flex-col gap-2.5 ${practising && !embedded ? 'xl:w-[420px]' : ''}`}>
        <div className="flex shrink-0 flex-wrap gap-1.5 text-[11px]">
          {current.state.filter((item) => item.label !== 'phase').map((item) => (
            <span key={item.label} className="max-w-full break-words rounded border border-slate-700/60 bg-slate-900 px-2 py-0.5"><span className="text-slate-400">{item.label} </span><span className="font-semibold text-amber-300">{item.value}</span></span>
          ))}
        </div>

        <div className="shrink-0 rounded-xl border border-slate-800/80 bg-slate-900/70 p-3 font-sans">
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-amber-400"><Sparkles className="h-3.5 w-3.5" /> {phaseOf(step)}</span>
            <span className="font-mono text-[11px] text-slate-400">Step {step + 1} of {frames.length}</span>
          </div>
          <p aria-live={playing ? 'off' : 'polite'} className="min-h-[2.6em] text-sm leading-snug text-slate-100">{current.commentary}</p>
          {step === last && <p className="mt-1.5 break-words text-sm font-semibold text-teal-300">Output: {output}</p>}
          {question && (
            <div className="mt-3 border-t border-white/10 pt-3">
              <p className="text-xs font-bold text-slate-200">{question.question}</p>
              <div className="mt-2 grid gap-1.5">
                {question.options.map((option, index) => {
                  const right = solved && index === question.correctIndex;
                  const wrong = tried.includes(index) && !right;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={solved || wrong}
                      onClick={() => setAnswers((value) => ({ ...value, [step]: [...(value[step] || []), index] }))}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left font-mono text-xs transition ${right ? 'border-teal-400 bg-teal-900/40 text-teal-100' : wrong ? 'border-rose-400/60 bg-rose-900/20 text-rose-100' : 'border-white/10 bg-[#111115] text-slate-200 hover:enabled:border-amber-400/50 disabled:opacity-50'}`}
                    >
                      <span className="min-w-0 break-words">{option}</span>
                      {right && <span className="flex shrink-0 items-center gap-1 font-sans font-semibold"><Check className="h-4 w-4" aria-hidden="true" /> Correct</span>}
                      {wrong && <span className="shrink-0 font-sans font-semibold">Not this one</span>}
                    </button>
                  );
                })}
              </div>
              <div ref={feedbackRef} role="status" className="text-xs">
                {solved ? (
                  <div className="mt-2 flex items-start justify-between gap-3">
                    <p className="text-slate-300"><strong className="text-teal-300">That&apos;s it.</strong> {question.explanation}</p>
                    <button type="button" onClick={() => jump(step + 1)} className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-[#08080a] hover:bg-amber-300">Continue</button>
                  </div>
                ) : tried.length > 0 && (
                  <p className="mt-2 text-amber-200">That line is not the next one. Try another.</p>
                )}
              </div>
            </div>
          )}
          {practising && answered.length > 0 && <p className="mt-2 text-xs text-slate-400">{firstTry} of {answered.length} right on the first try</p>}
        </div>

        </div>
        </div>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-2.5 p-3 font-sans sm:px-4">
          <button type="button" aria-label="Reset visualization" title="Reset (R)" onClick={reset} className={iconButton}><RotateCcw className="h-4 w-4" /></button>
          <button type="button" aria-label="Previous visualization step" title="Previous step (←)" disabled={step === 0} onClick={() => jump(step - 1)} className={iconButton}><ChevronLeft className="h-4 w-4" /></button>
          {!practising && (
            <button type="button" title="Play or pause (Space)" onClick={togglePlay} className="flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-xs font-bold text-[#08080a] transition hover:bg-amber-300">
              {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />} {playing ? 'Pause' : step === last ? 'Replay' : 'Play'}
            </button>
          )}
          <button type="button" aria-label="Next visualization step" title="Next step (→)" disabled={step === last} onClick={() => jump(step + 1)} className={iconButton}><ChevronRight className="h-4 w-4" /></button>
          <input aria-label="Lesson progress" aria-valuetext={`Step ${step + 1} of ${frames.length}`} type="range" min={0} max={practising ? Math.max(furthest, 1) : last} value={step} onChange={(event) => jump(Math.min(Number(event.target.value), practising ? furthest : last))} className="h-1.5 min-w-[100px] flex-1 cursor-pointer rounded-lg bg-slate-800 accent-amber-400" />
          {!practising && (
            <select aria-label="Playback speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="rounded-lg border border-white/10 bg-[#111115] px-3 py-2 text-xs text-slate-200">
              <option value={3200}>0.5x</option>
              <option value={1600}>1x</option>
              <option value={800}>2x</option>
            </select>
          )}
        </footer>
      </section>

      <aside className={`flex min-h-0 flex-col gap-3 p-3 pt-0 sm:p-4 sm:pt-0 ${embedded ? '' : 'lg:overflow-y-auto lg:border-l lg:border-slate-800/80 lg:p-3'}`}>
        {codePanel}
        <div className={`min-h-[320px] overflow-hidden rounded-xl border border-slate-800/80 ${embedded ? 'h-[420px]' : 'h-[420px] lg:h-auto lg:flex-1'}`}>{tutor}</div>
      </aside>
    </div>
  );
}
