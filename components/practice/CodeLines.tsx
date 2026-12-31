'use client';

import React from 'react';

interface CodeLinesProps {
  code: string;
  label: string;
  highlight?: number | null;
  /** Makes each line with code in it a button. */
  onPick?: (line: number) => void;
}

/** Read-only code with line numbers. Scrolls sideways inside itself, so pages stay still on phones. */
export default function CodeLines({ code, label, highlight = null, onPick }: CodeLinesProps) {
  return (
    <div role="group" aria-label={label} className="overflow-x-auto rounded-xl border theme-border theme-card py-3 font-mono text-xs leading-6 theme-text [font-variant-ligatures:none]">
      <div className="w-max min-w-full">
        {code.split('\n').map((text, index) => {
          const line = index + 1;
          const tone = highlight === line ? 'bg-amber-400/20' : '';
          const content = (
            <>
              <span aria-hidden="true" className="inline-block w-10 select-none pr-3 text-right theme-muted">{line}</span>
              <span className="whitespace-pre">{text || ' '}</span>
            </>
          );
          return onPick && text.trim() ? (
            <button
              key={line}
              type="button"
              aria-label={`Line ${line}: ${text.trim()}`}
              aria-pressed={highlight === line}
              onClick={() => onPick(line)}
              className={`block w-full pr-4 text-left hover:bg-amber-400/10 ${tone}`}
            >
              {content}
            </button>
          ) : (
            <div key={line} className={`pr-4 ${tone}`}>{content}</div>
          );
        })}
      </div>
    </div>
  );
}
