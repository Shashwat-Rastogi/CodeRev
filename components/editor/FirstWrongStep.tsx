'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Footprints, Loader2 } from 'lucide-react';
import { requestJson } from '@/lib/api';
import type { WrongStepResult } from '@/lib/firstWrongStep';

interface FirstWrongStepProps {
  problemId: string;
  language: string;
  /** The code that failed, which may no longer be what the editor holds. */
  code: string;
  input: string;
  expectedOutput: string;
}

const MESSAGES = {
  'already-right': 'Your code gives the right answer here now. Run it again.',
  'no-small-fix': 'No small change makes this pass, so there is no single wrong step. Look at the idea again, not at one line.',
  unsupported: 'AlgoLamp could not follow this code. It needs to run, and to use the function the problem starts you with. Random answers and special inputs such as graphs are not covered yet.',
  'judge-unavailable': 'The code judge is busy. Please try again in a minute.',
};

/** Shows where a failing run first goes wrong. The fix itself stays hidden until asked for. */
export default function FirstWrongStep({ problemId, language, code, input, expectedOutput }: FirstWrongStepProps) {
  const [result, setResult] = useState<WrongStepResult | null>(null);
  const [error, setError] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const controllerRef = useRef<AbortController | null>(null);
  useEffect(() => () => controllerRef.current?.abort(), []);

  if (language !== 'python') {
    return <p className="font-sans text-[11px] theme-muted">First Wrong Step works with Python code for now.</p>;
  }

  const find = async () => {
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsBusy(true);
    setError('');
    try {
      setResult(await requestJson<WrongStepResult>('/api/first-wrong-step', { problemId, code, input, expectedOutput }, controller.signal));
    } catch (caught: unknown) {
      if (!controller.signal.aborted) setError((caught as Error).message);
    } finally {
      if (!controller.signal.aborted) setIsBusy(false);
    }
  };

  if (!result) {
    return (
      <div className="space-y-2 font-sans">
        <button type="button" onClick={() => void find()} disabled={isBusy} className="inline-flex items-center gap-1.5 rounded-lg theme-btn-secondary px-3 py-1.5 text-xs font-semibold disabled:opacity-60">
          {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Footprints className="h-3.5 w-3.5" aria-hidden="true" />}
          {isBusy ? 'Following your code...' : 'Show the first wrong step'}
        </button>
        {error && <p role="alert" className="text-xs theme-error-text">{error}</p>}
      </div>
    );
  }
  if (result.type !== 'found') return <p role="status" className="font-sans text-xs theme-text">{MESSAGES[result.type]}</p>;

  const { step } = result;
  return (
    <div role="status" className="space-y-3 rounded-lg border theme-border theme-card p-3 font-sans text-xs theme-text">
      <p className="text-sm font-bold">It first goes wrong at line {step.line}</p>
      <pre className="overflow-x-auto rounded border theme-border theme-page-bg p-2 font-mono">{step.source}</pre>
      {step.variables.length > 0 ? (
        <ul className="space-y-1">
          {step.variables.map((variable) => (
            <li key={variable.name}>
              After this line <code className="font-mono font-bold">{variable.name}</code> is <code className="font-mono theme-error-text">{variable.yours}</code>, but it should be <code className="font-mono theme-success-text">{variable.right}</code>
            </li>
          ))}
        </ul>
      ) : (
        <p>After this line your code <span className="theme-error-text">{step.yourNext}</span>, but it should have <span className="theme-success-text">{step.rightNext.replace(/^went/, 'gone')}</span></p>
      )}
      <details>
        <summary className="cursor-pointer font-semibold">Show the steps before it</summary>
        <ol className="space-y-2 pt-2">
          {step.recent.map((event, index) => (
            <li key={index} className="border-l-2 theme-border pl-2">
              <p className="break-words font-mono">Line {event.line}: {event.source}</p>
              <p className="break-words font-mono [font-variant-ligatures:none] theme-muted">{Object.entries(event.vars).map(([name, value]) => `${name} = ${value}`).join(', ')}</p>
            </li>
          ))}
        </ol>
      </details>
      <details>
        <summary className="cursor-pointer font-semibold">Show the small fix</summary>
        <div className="space-y-2 pt-2">
          {step.fix.map((edit) => (
            <div key={edit.line} className="break-words font-mono">
              <p className="theme-error-text">Line {edit.line}: {edit.before}</p>
              <p className="theme-success-text">Line {edit.line}: {edit.after}</p>
            </div>
          ))}
          <p className="theme-muted">This change passes this input and the examples. Submit to check the rest.</p>
        </div>
      </details>
    </div>
  );
}
