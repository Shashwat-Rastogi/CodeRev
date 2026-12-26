'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { VisualizerScene } from './VisualizerScene';
import { nextStepQuestion } from '@/lib/visualizers/practice';
import {
  AlgorithmRunResult,
  PriorityAlgorithmId,
  runBfs,
  runBinarySearch,
  runDfs,
  runFibonacciMemo,
  runLinkedListReversal,
  runMaximalSquare,
  runMergeSort,
  runQuickSort,
  runSlidingWindow,
  runTwoPointers,
} from '@/lib/visualizers/engine';

const ALGORITHM_PRESETS: Record<
  PriorityAlgorithmId,
  { label: string; defaultInput: string; defaultParam: string; paramLabel?: string }
> = {
  'binary-search': { label: '1. Binary Search', defaultInput: '-5, 0, 3, 5, 9, 12', defaultParam: '9', paramLabel: 'Target' },
  'two-pointers': { label: '2. Two Pointers', defaultInput: '1, 2, 4, 6, 10, 15', defaultParam: '10', paramLabel: 'Target Sum' },
  'sliding-window': { label: '3. Sliding Window', defaultInput: '2, 1, 5, 1, 3, 2', defaultParam: '3', paramLabel: 'Window k' },
  'merge-sort': { label: '4. Merge Sort', defaultInput: '8, 3, 5, 1, 9, 2', defaultParam: '' },
  'quick-sort': { label: '5. Quick Sort', defaultInput: '10, 7, 8, 9, 1, 5', defaultParam: '' },
  bfs: { label: '6. Breadth-First Search', defaultInput: '0-1, 0-2, 1-3, 2-4, 3-4', defaultParam: '0', paramLabel: 'Start Node (0..4)' },
  dfs: { label: '7. Depth-First Search', defaultInput: '0-1, 0-2, 1-3, 2-4, 3-4', defaultParam: '0', paramLabel: 'Start Node (0..4)' },
  'linked-list-reversal': { label: '8. Linked List Reversal', defaultInput: '1, 2, 3, 4, 5', defaultParam: '' },
  'fibonacci-memo': { label: '9. Fibonacci (Memoization)', defaultInput: '6', defaultParam: '' },
  'maximal-square': { label: '10. Maximal Square (DP)', defaultInput: '1,0,1,0,0; 1,0,1,1,1; 1,1,1,1,1; 1,0,0,1,0', defaultParam: '' },
};

/** Blank and malformed text become NaN, which the engines report as an error. */
function parseNumber(raw: string): number {
  return /^\s*-?\d+\s*$/.test(raw) ? Number(raw) : NaN;
}

function parseNumArray(raw: string): number[] {
  return raw.trim() ? raw.split(',').map(parseNumber) : [];
}

function parseGraphEdges(raw: string): { nodes: string[]; edges: [number, number][]; bad?: string } {
  const nodes = ['0', '1', '2', '3', '4'];
  const edges: [number, number][] = [];
  for (const part of raw.split(',').map((item) => item.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!m) return { nodes, edges, bad: part };
    edges.push([Number(m[1]), Number(m[2])]);
  }
  return { nodes, edges };
}

function parseMatrix(raw: string): number[][] {
  return raw.split(';').filter((row) => row.trim()).map((row) => row.split(',').map(parseNumber));
}

export function InteractiveLabVisualizer() {
  const [algoId, setAlgoId] = useState<PriorityAlgorithmId>('binary-search');
  const [rawInput, setRawInput] = useState(ALGORITHM_PRESETS['binary-search'].defaultInput);
  const [rawParam, setRawParam] = useState(ALGORITHM_PRESETS['binary-search'].defaultParam);
  const [mode, setMode] = useState<'learn' | 'practice'>('learn');
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(900);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  const selectAlgorithm = (nextId: PriorityAlgorithmId) => {
    setAlgoId(nextId);
    setRawInput(ALGORITHM_PRESETS[nextId].defaultInput);
    setRawParam(ALGORITHM_PRESETS[nextId].defaultParam);
    setStep(0);
    setPlaying(false);
    setSelectedChoice(null);
  };

  const runResult: AlgorithmRunResult = useMemo(() => {
    if (algoId === 'binary-search') return runBinarySearch(parseNumArray(rawInput), parseNumber(rawParam));
    if (algoId === 'two-pointers') return runTwoPointers(parseNumArray(rawInput), parseNumber(rawParam));
    if (algoId === 'sliding-window') return runSlidingWindow(parseNumArray(rawInput), parseNumber(rawParam));
    if (algoId === 'merge-sort') return runMergeSort(parseNumArray(rawInput));
    if (algoId === 'quick-sort') return runQuickSort(parseNumArray(rawInput));
    if (algoId === 'bfs') {
      const g = parseGraphEdges(rawInput);
      const run = runBfs(g.nodes, g.edges, parseNumber(rawParam));
      return g.bad ? { ...run, error: `"${g.bad}" is not an edge. Write edges as 0-1, 0-2.` } : run;
    }
    if (algoId === 'dfs') {
      const g = parseGraphEdges(rawInput);
      const run = runDfs(g.nodes, g.edges, parseNumber(rawParam));
      return g.bad ? { ...run, error: `"${g.bad}" is not an edge. Write edges as 0-1, 0-2.` } : run;
    }
    if (algoId === 'linked-list-reversal') return runLinkedListReversal(parseNumArray(rawInput));
    if (algoId === 'fibonacci-memo') return runFibonacciMemo(parseNumber(rawInput));
    return runMaximalSquare(parseMatrix(rawInput));
  }, [algoId, rawInput, rawParam]);

  const totalSteps = runResult.frames.length;
  const safeStep = totalSteps > 0 ? Math.min(step, totalSteps - 1) : 0;
  const currentFrame = runResult.frames[safeStep];
  const practice = mode === 'practice' && currentFrame ? currentFrame.practice || nextStepQuestion(runResult.frames, runResult.pseudocode, safeStep) : undefined;

  useEffect(() => {
    if (!playing || totalSteps === 0) return;
    const timer = window.setInterval(() => {
      setStep((prev) => {
        if (prev >= totalSteps - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [playing, speedMs, totalSteps]);

  useEffect(() => {
    setSelectedChoice(null);
  }, [safeStep, algoId, rawInput, rawParam, mode]);

  const preset = ALGORITHM_PRESETS[algoId];

  return (
    <div className="space-y-4">
      <div className="theme-card rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ALGORITHM_PRESETS) as PriorityAlgorithmId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => selectAlgorithm(id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  algoId === id ? 'theme-btn-primary' : 'theme-btn-secondary'
                }`}
              >
                {ALGORITHM_PRESETS[id].label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border theme-border p-0.5 theme-page-bg">
            <button
              type="button"
              onClick={() => setMode('learn')}
              className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
                mode === 'learn' ? 'theme-btn-primary' : 'theme-muted'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Learn Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('practice')}
              className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
                mode === 'practice' ? 'theme-btn-primary' : 'theme-muted'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Practice Mode</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className={preset.paramLabel ? 'md:col-span-2' : 'md:col-span-3'}>
            <label className="block text-[11px] font-semibold theme-muted mb-1">Custom Input</label>
            <input
              type="text"
              aria-label="Algorithm custom input"
              value={rawInput}
              onChange={(e) => {
                setRawInput(e.target.value);
                setStep(0);
                setPlaying(false);
              }}
              className="w-full px-3 py-2 rounded-lg theme-page-bg border theme-border text-xs font-mono theme-text"
            />
          </div>
          {preset.paramLabel && (
            <div>
              <label className="block text-[11px] font-semibold theme-muted mb-1">{preset.paramLabel}</label>
              <input
                type="text"
                aria-label={preset.paramLabel}
                value={rawParam}
                onChange={(e) => {
                  setRawParam(e.target.value);
                  setStep(0);
                  setPlaying(false);
                }}
                className="w-full px-3 py-2 rounded-lg theme-page-bg border theme-border text-xs font-mono theme-text"
              />
            </div>
          )}
        </div>

        {runResult.error && (
          <div role="alert" className="p-3 rounded-lg theme-error-badge text-xs font-medium">
            {runResult.error}
          </div>
        )}
      </div>

      {!runResult.error && currentFrame && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 theme-card rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold theme-text">{runResult.title}</h2>
                <p className="text-xs theme-muted">
                  Time: <span className="font-mono theme-text">{runResult.timeComplexity}</span> • Space:{' '}
                  <span className="font-mono theme-text">{runResult.spaceComplexity}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous step"
                  onClick={() => {
                    setPlaying(false);
                    setStep((s) => Math.max(0, s - 1));
                  }}
                  disabled={safeStep === 0}
                  className="p-2 rounded-lg theme-btn-secondary disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label={playing ? 'Pause playback' : 'Start playback'}
                  onClick={() => {
                    if (!playing && safeStep === totalSteps - 1) setStep(0);
                    setPlaying((p) => !p);
                  }}
                  className="px-3 py-2 rounded-lg theme-btn-primary text-xs font-bold flex items-center gap-1"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{playing ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  aria-label="Next step"
                  onClick={() => {
                    setPlaying(false);
                    setStep((s) => Math.min(totalSteps - 1, s + 1));
                  }}
                  disabled={safeStep >= totalSteps - 1}
                  className="p-2 rounded-lg theme-btn-secondary disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Reset visualizer"
                  onClick={() => {
                    setPlaying(false);
                    setStep(0);
                  }}
                  className="p-2 rounded-lg theme-btn-secondary"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <select
                  aria-label="Playback speed"
                  value={speedMs}
                  onChange={(e) => setSpeedMs(Number(e.target.value))}
                  className="px-2 py-1.5 rounded-lg theme-page-bg border theme-border text-xs theme-text"
                >
                  <option value={1800}>0.5x</option>
                  <option value={900}>1x</option>
                  <option value={600}>1.5x</option>
                  <option value={450}>2x</option>
                </select>
              </div>
            </div>

            <div className="min-h-[220px] rounded-xl theme-page-bg border theme-border p-4 flex flex-col items-center justify-center gap-4">
              {currentFrame.sourceMatrix && currentFrame.sourceMatrix.length > 0 && currentFrame.sourceMatrix[0]?.length > 0 && (
                <div className="w-full space-y-2">
                  <div className="text-[11px] font-mono text-center theme-accent-text font-semibold">
                    Recurrence: dp[i][j] = matrix[i][j] == 0 ? 0 : 1 + min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider font-bold theme-muted text-center">Original Matrix</div>
                      <div className="flex flex-col items-center gap-1">
                        {currentFrame.sourceMatrix.map((row, rIdx) => (
                          <div key={rIdx} className="flex gap-1">
                            {row.map((val, cIdx) => {
                              const flat = rIdx * row.length + cIdx;
                              const isActive = currentFrame.active?.includes(flat);
                              return (
                                <div
                                  key={cIdx}
                                  className={`w-7 h-7 rounded flex items-center justify-center font-mono text-xs font-bold border ${
                                    isActive ? 'theme-btn-primary border-transparent' : 'theme-card theme-border theme-text'
                                  }`}
                                >
                                  {val}
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider font-bold theme-muted text-center">DP Table (Side Length)</div>
                      <div className="h-[320px] w-full"><VisualizerScene frame={currentFrame} /></div>
                    </div>
                  </div>
                </div>
              )}
              {(!currentFrame.sourceMatrix || currentFrame.sourceMatrix.length === 0 || currentFrame.sourceMatrix[0]?.length === 0) && (
                <div className="h-[320px] w-full"><VisualizerScene frame={currentFrame} /></div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {currentFrame.state.map((item) => (
                <div key={item.label} className="px-3 py-1.5 rounded-lg theme-page-bg border theme-border text-xs">
                  <span className="theme-muted">{item.label}: </span>
                  <span className="font-mono font-bold theme-text">{item.value}</span>
                </div>
              ))}
              <div className="px-3 py-1.5 rounded-lg theme-page-bg border theme-border text-xs theme-muted ml-auto">
                Step {safeStep + 1} / {totalSteps}
              </div>
            </div>

            {practice && selectedChoice === null ? (
              <div className="p-4 rounded-xl theme-accent-badge space-y-3">
                <div className="text-xs font-bold">{practice.question}</div>
                <div className="flex flex-wrap gap-2">
                  {practice.options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedChoice(idx)}
                      className="px-3 py-1.5 rounded-lg theme-btn-secondary text-xs font-medium"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl theme-page-bg border theme-border space-y-1.5">
                {selectedChoice !== null && practice && (
                  <div role="status" className={`flex items-center gap-1.5 text-xs font-bold ${selectedChoice === practice.correctIndex ? 'theme-success-text' : 'theme-error-text'}`}>
                    {selectedChoice === practice.correctIndex ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
                    <span>
                      {selectedChoice === practice.correctIndex ? 'Correct! ' : `Not this time. The answer is ${practice.options[practice.correctIndex]}. `}
                      {practice.explanation}
                    </span>
                  </div>
                )}
                <p className="text-xs sm:text-sm theme-text">{currentFrame.commentary}</p>
              </div>
            )}
          </div>

          <div className="theme-card rounded-xl p-4 space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider theme-muted mb-2">Pseudocode</h3>
              <div className="rounded-lg theme-page-bg border theme-border p-3 font-mono text-xs space-y-1">
                {runResult.pseudocode.map((line, i) => (
                  <div
                    key={i}
                    className={`px-2 py-0.5 rounded whitespace-pre-wrap break-words ${
                      currentFrame.codeLine === i + 1 ? 'theme-accent-badge font-bold' : 'theme-muted'
                    }`}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider theme-muted mb-2">Key Invariants</h3>
              <ul className="space-y-1.5 text-xs theme-muted list-disc pl-4">
                {runResult.conceptNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>

            {runResult.commonMistakes && runResult.commonMistakes.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider theme-error-text mb-2">Common Mistakes</h3>
                <ul className="space-y-1.5 text-xs theme-muted list-disc pl-4">
                  {runResult.commonMistakes.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            {runResult.boundaryCases && runResult.boundaryCases.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider theme-muted mb-2">Boundary Cases</h3>
                <ul className="space-y-1.5 text-xs theme-muted list-disc pl-4">
                  {runResult.boundaryCases.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
