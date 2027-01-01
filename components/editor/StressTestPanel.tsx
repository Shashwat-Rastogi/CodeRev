'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bug, CheckCircle2, Loader2, Square } from 'lucide-react';
import CodeEditor from './CodeEditor';
import FirstWrongStep from './FirstWrongStep';
import { readBruteForce, saveBruteForce } from '@/lib/drafts';
import { outputsEquivalent } from '@/lib/output';
import { ArrayOrder, COUPLED_INPUTS, FieldKind, FieldSpec, generateInput, inferFields, validateFields } from '@/lib/stressTest';

/** Two runs per test, plus one to check the brute force, stays inside the 30 runs a minute limit. */
const TEST_COUNT = 12;

interface StressTestPanelProps {
  problemId: string;
  problemSlug: string;
  problemStatement: string;
  problemConstraints: string;
  samples: Array<{ input: string; expectedOutput: string }>;
  language: string;
  /** The problem's starter, so the brute force begins with the right function signature. */
  starterCode: string;
  code: string;
  isVisible: boolean;
  onUseInput: (input: string) => void;
}

interface RunOutput {
  verdict: string;
  stdout: string;
  stderr: string;
}

type Outcome =
  | { type: 'counterexample'; input: string; expected: string; actual: string; crashed: boolean; tested: number; code: string }
  | { type: 'survived'; tested: number }
  | { type: 'stopped'; tested: number }
  | { type: 'problem'; message: string; detail?: string; tested: number };

const KIND_LABELS: Record<FieldKind, string> = {
  int: 'whole number',
  string: 'text',
  bool: 'true or false',
  'int-array': 'list of numbers',
  'string-array': 'list of words',
  'int-matrix': 'grid of numbers',
  'string-matrix': 'grid of characters',
  tree: 'binary tree',
};

const inputClass = 'rounded border theme-border theme-page-bg theme-text px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-amber-400';

function RangeInputs({ label, field, low, high, onChange }: {
  label: string;
  field: FieldSpec;
  low: 'min' | 'minLength' | 'minInner';
  high: 'max' | 'maxLength' | 'maxInner';
  onChange: (change: Partial<FieldSpec>) => void;
}) {
  const bound = (key: typeof low | typeof high, name: string) => (
    <input
      type="number"
      aria-label={`${field.name} ${name} ${label}`}
      value={Number.isNaN(field[key]) ? '' : field[key]}
      onChange={(event) => onChange({ [key]: event.target.valueAsNumber })}
      className={`${inputClass} w-20`}
    />
  );
  return (
    <span className="flex items-center gap-1.5">
      <span className="theme-muted">{label}</span>
      {bound(low, 'smallest')}
      <span className="theme-muted">to</span>
      {bound(high, 'largest')}
    </span>
  );
}

function FieldEditor({ field, sizedBefore, onChange }: {
  field: FieldSpec;
  sizedBefore: string[];
  onChange: (change: Partial<FieldSpec>) => void;
}) {
  const { kind } = field;
  const isNumeric = kind === 'int' || kind === 'int-array' || kind === 'int-matrix' || kind === 'tree';
  const isMatrix = kind === 'int-matrix' || kind === 'string-matrix';
  const isList = kind === 'int-array' || kind === 'string-array';
  const lengthLabel = isMatrix ? 'rows' : kind === 'tree' ? 'nodes' : 'length';
  const canLink = sizedBefore.length > 0 && kind !== 'bool' && kind !== 'tree';

  return (
    <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border theme-border p-2.5">
      <legend className="px-1 text-xs">
        <span className="font-mono font-bold theme-text">{field.name}</span>{' '}
        <span className="theme-muted">{KIND_LABELS[kind]}</span>
      </legend>
      {isNumeric && <RangeInputs label="value" field={field} low="min" high="max" onChange={onChange} />}
      {kind !== 'int' && kind !== 'bool' && !field.linkedTo && (
        <RangeInputs label={lengthLabel} field={field} low="minLength" high="maxLength" onChange={onChange} />
      )}
      {(isMatrix || kind === 'string-array') && (
        <RangeInputs label={isMatrix ? 'columns' : 'word length'} field={field} low="minInner" high="maxInner" onChange={onChange} />
      )}
      {(kind === 'string' || kind === 'string-array' || kind === 'string-matrix') && (
        <label className="flex items-center gap-1.5">
          <span className="theme-muted">characters</span>
          <input
            value={field.alphabet}
            maxLength={64}
            onChange={(event) => onChange({ alphabet: event.target.value })}
            className={`${inputClass} w-28 font-mono`}
          />
        </label>
      )}
      {(isList || kind === 'int-matrix') && (
        <label className="flex items-center gap-1.5">
          <span className="theme-muted">{isList ? 'order' : 'order in each row'}</span>
          <select value={field.order} onChange={(event) => onChange({ order: event.target.value as ArrayOrder })} className={inputClass}>
            <option value="any">any</option>
            <option value="ascending">ascending</option>
            <option value="descending">descending</option>
          </select>
        </label>
      )}
      {(isList || kind === 'tree') && (
        <label className="flex items-center gap-1.5 theme-muted">
          <input type="checkbox" checked={field.distinct} onChange={(event) => onChange({ distinct: event.target.checked })} />
          no repeats
        </label>
      )}
      {kind === 'tree' && (
        <label className="flex items-center gap-1.5 theme-muted">
          <input type="checkbox" checked={field.searchTree} onChange={(event) => onChange({ searchTree: event.target.checked })} />
          search tree
        </label>
      )}
      {canLink && (
        <label className="flex items-center gap-1.5">
          <span className="theme-muted">{kind === 'int' ? 'at most the length of' : isMatrix ? 'as many rows as' : 'same length as'}</span>
          <select value={field.linkedTo} onChange={(event) => onChange({ linkedTo: event.target.value })} className={inputClass}>
            <option value="">(not linked)</option>
            {sizedBefore.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
      )}
    </fieldset>
  );
}

export default function StressTestPanel({
  problemId, problemSlug, problemStatement, problemConstraints, samples, language, starterCode, code, isVisible, onUseInput,
}: StressTestPanelProps) {
  const inferred = useMemo(
    () => (COUPLED_INPUTS.has(problemSlug) ? null : inferFields(samples.map((sample) => sample.input), problemConstraints, problemStatement)),
    [problemSlug, samples, problemConstraints, problemStatement],
  );
  const [editedFields, setEditedFields] = useState<FieldSpec[] | null>(null);
  const [bruteForce, setBruteForce] = useState<string>(() => readBruteForce(problemId, language) ?? starterCode);
  const [progress, setProgress] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [wasOpened, setWasOpened] = useState<boolean>(false);
  const controllerRef = useRef<AbortController | null>(null);
  const fields = editedFields ?? inferred;

  useEffect(() => () => controllerRef.current?.abort(), []);
  useEffect(() => {
    if (isVisible) setWasOpened(true);
  }, [isVisible]);

  if (!wasOpened) return null;
  if (!fields) {
    return (
      <p className="py-6 text-center font-sans text-xs theme-muted">
        Random tests are not available for this problem, because its input is not a simple list of values.
        You can still try your own cases under Custom Input.
      </p>
    );
  }

  const run = async (source: string, input: string, signal: AbortSignal): Promise<RunOutput> => {
    const response = await fetch('/api/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({ problemId, language, code: source, customInput: input, recordLearning: false }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || 'The judge did not answer. Please try again.');
    return { verdict: data.verdict, stdout: data.stdout ?? '', stderr: data.stderr ?? '' };
  };

  const search = async (): Promise<Outcome> => {
    const { signal } = controllerRef.current!;
    const comparison = { slug: problemSlug, statement: problemStatement };
    const failure = ({ verdict, stderr }: RunOutput) => stderr.trim() || verdict;
    let tested = 0;
    try {
      const sample = samples[0];
      const check = await run(bruteForce, sample.input, signal);
      if (check.verdict !== 'Accepted') {
        return { type: 'problem', message: 'Your brute force does not run on Example 1 yet.', detail: failure(check), tested };
      }
      if (!outputsEquivalent(check.stdout, sample.expectedOutput, comparison, sample.input)) {
        return {
          type: 'problem', message: 'Your brute force gets Example 1 wrong, so it cannot be used to check your solution.',
          detail: `Expected ${sample.expectedOutput}\nGot ${check.stdout.trim() || '(nothing printed)'}`, tested,
        };
      }
      const tried = new Set<string>();
      for (let index = 0; index < TEST_COUNT; index += 1) {
        let input = '';
        for (let attempt = 0; attempt < 20 && (!input || tried.has(input)); attempt += 1) {
          input = generateInput(fields, (index + 1) / TEST_COUNT);
        }
        if (tried.has(input)) break;
        tried.add(input);
        const [expected, actual] = await Promise.all([run(bruteForce, input, signal), run(code, input, signal)]);
        if (expected.verdict !== 'Accepted') {
          return { type: 'problem', message: 'Your brute force failed on a generated input.', detail: `${input}\n\n${failure(expected)}`, tested };
        }
        if (actual.verdict !== 'Accepted') {
          return { type: 'counterexample', input, expected: expected.stdout, actual: failure(actual), crashed: true, tested: tested + 1, code };
        }
        if (!expected.stdout.trim() && !actual.stdout.trim()) {
          return { type: 'problem', message: 'Neither program printed anything, so there is nothing to compare.', detail: input, tested };
        }
        if (!outputsEquivalent(actual.stdout, expected.stdout, comparison, input)) {
          return { type: 'counterexample', input, expected: expected.stdout, actual: actual.stdout, crashed: false, tested: tested + 1, code };
        }
        tested += 1;
        setProgress(tested);
      }
      return { type: 'survived', tested };
    } catch (error: unknown) {
      if (signal.aborted) return { type: 'stopped', tested };
      return { type: 'problem', message: error instanceof Error ? error.message : 'The search failed.', tested };
    }
  };

  const start = async () => {
    const invalid = validateFields(fields);
    if (invalid || !bruteForce.trim() || bruteForce === starterCode) {
      setOutcome({ type: 'problem', message: invalid ?? 'Write a brute force first.', tested: 0 });
      return;
    }
    controllerRef.current = new AbortController();
    setOutcome(null);
    setProgress(0);
    setOutcome(await search());
    setProgress(null);
  };

  const updateField = (index: number, change: Partial<FieldSpec>) => {
    setEditedFields(fields.map((field, position) => (position === index ? { ...field, ...change } : field)));
  };

  const isRunning = progress !== null;

  return (
    <div className="space-y-4 pb-16 font-sans text-xs theme-text">
      <p className="theme-muted leading-relaxed">
        Failing a hidden test? Write the slowest, simplest solution you trust. AlgoLamp runs it against your code on
        up to {TEST_COUNT} random small inputs and shows the first one where they disagree.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        {isRunning ? (
          <button type="button" onClick={() => controllerRef.current?.abort()} className="flex items-center gap-1.5 rounded-lg theme-btn-secondary px-4 py-2 font-bold">
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stop</span>
          </button>
        ) : (
          <button type="button" onClick={() => void start()} className="flex items-center gap-1.5 rounded-lg theme-btn-primary px-4 py-2 font-bold">
            <Bug className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Find a failing input</span>
          </button>
        )}
        {isRunning && (
          <span role="status" className="flex items-center gap-1.5 theme-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            {progress} of {TEST_COUNT} inputs agree so far
          </span>
        )}
      </div>

      {outcome && (
        <div role="status" className="space-y-2 rounded-lg border theme-border theme-card p-3">
          {outcome.type === 'counterexample' && (
            <>
              <p className="font-bold text-rose-400">
                {outcome.crashed ? 'Your code fails on this input' : 'Your code and the brute force disagree on this input'}
              </p>
              <pre className="overflow-x-auto rounded border theme-border theme-page-bg p-2 font-mono">{outcome.input}</pre>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <p className="mb-1 theme-muted">Brute force</p>
                  <pre className="overflow-x-auto rounded border theme-border theme-page-bg p-2 font-mono text-emerald-400">{outcome.expected}</pre>
                </div>
                <div>
                  <p className="mb-1 theme-muted">Your code</p>
                  <pre className="overflow-x-auto rounded border theme-border theme-page-bg p-2 font-mono text-rose-400">{outcome.actual.trim() || '(nothing printed)'}</pre>
                </div>
              </div>
              <p className="theme-muted">Check that the input is allowed by the constraints. If it is not, tighten the settings below and search again.</p>
              <button type="button" onClick={() => onUseInput(outcome.input)} className="rounded-lg theme-btn-secondary px-3 py-1.5 font-semibold">
                Use as custom input
              </button>
              <FirstWrongStep key={outcome.input} problemId={problemId} language={language} code={outcome.code} input={outcome.input} expectedOutput={outcome.expected} />
            </>
          )}
          {outcome.type === 'survived' && (
            <p className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                Both programs agreed on all {outcome.tested} inputs. That is not proof: try again, or widen the settings
                to reach other cases. Small inputs also cannot show a time limit problem.
              </span>
            </p>
          )}
          {outcome.type === 'stopped' && <p>Stopped after {outcome.tested} matching inputs.</p>}
          {outcome.type === 'problem' && (
            <>
              <p className="font-bold text-amber-400">{outcome.message}</p>
              {outcome.detail && <pre className="max-h-40 overflow-auto rounded border theme-border theme-page-bg p-2 font-mono">{outcome.detail}</pre>}
              {outcome.tested > 0 && <p className="theme-muted">{outcome.tested} inputs matched before this.</p>}
            </>
          )}
        </div>
      )}

      <section className="space-y-2">
        <h3 className="font-bold">Your brute force</h3>
        <div className="h-[350px]">
          <CodeEditor
            language={language}
            value={bruteForce}
            onChange={(value) => {
              setBruteForce(value);
              saveBruteForce(problemId, language, value);
            }}
          />
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold">Random inputs</h3>
        <p className="theme-muted">Guessed from the examples and constraints. Correct anything that does not match the problem.</p>
        {fields.map((field, index) => (
          <FieldEditor
            key={field.name}
            field={field}
            sizedBefore={fields.slice(0, index).filter((other) => !['int', 'bool', 'tree'].includes(other.kind)).map((other) => other.name)}
            onChange={(change) => updateField(index, change)}
          />
        ))}
      </section>
    </div>
  );
}
