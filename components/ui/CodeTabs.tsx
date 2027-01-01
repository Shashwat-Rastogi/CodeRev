'use client';

import React, { useId, useState } from 'react';

export interface CodeSample {
  label: string;
  code: string;
}

/** One solution in several languages. Code scrolls sideways inside its box, so the page stays still on phones. */
export function CodeTabs({ samples }: { samples: CodeSample[] }) {
  const id = useId();
  const [selected, setSelected] = useState(0);
  const [copied, setCopied] = useState(false);
  const active = Math.min(selected, samples.length - 1);
  const { label, code } = samples[active];

  const select = (index: number) => {
    setSelected(index);
    setCopied(false);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (active + step + samples.length) % samples.length;
    select(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
      <div className="flex items-center gap-2 border-b border-slate-800 px-2 py-1.5">
        <div role="tablist" aria-label="Solution language" className="flex min-w-0 flex-1 gap-1 overflow-x-auto" onKeyDown={onKeyDown}>
          {samples.map((sample, index) => (
            <button
              key={`${sample.label}-${index}`}
              id={`${id}-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-controls={`${id}-panel`}
              tabIndex={index === active ? 0 : -1}
              onClick={() => select(index)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${index === active ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-slate-200'}`}
            >
              {sample.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={copy} className="shrink-0 rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200">
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre
        id={`${id}-panel`}
        role="tabpanel"
        aria-label={`${label} code`}
        tabIndex={0}
        className="overflow-x-auto p-3 font-mono text-xs leading-6 text-slate-200 [font-variant-ligatures:none] [tab-size:4]"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
