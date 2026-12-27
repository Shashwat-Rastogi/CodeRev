'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, Clock, Copy, Cpu, Download, FileInput } from 'lucide-react';
import { Submission } from '@/lib/types';

interface SubmissionHistoryProps {
  submissions: Submission[];
  isLoading: boolean;
  onRefresh: () => void;
  onRestore: (submission: Submission) => void;
}

export function SubmissionHistory({ submissions, isLoading, onRefresh, onRestore }: SubmissionHistoryProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyCode = async (submission: Submission) => {
    try {
      await navigator.clipboard.writeText(submission.code);
    } catch {
      return;
    }
    setCopiedId(submission.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs uppercase tracking-wider text-slate-400 font-bold font-sans">Submission History</h3>
        <div className="flex items-center gap-4">
          {submissions.length > 0 && (
            <a href="/api/submissions/export" download className="flex items-center gap-1 text-xs text-amber-300 hover:underline font-semibold">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export all my code</span>
            </a>
          )}
          <button type="button" onClick={onRefresh} className="text-xs text-amber-300 hover:underline font-semibold">
            Refresh
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-slate-500 text-xs">Loading submissions...</div>
      ) : submissions.length === 0 ? (
        <div className="py-8 text-center text-slate-500 text-xs">No submissions recorded yet for this problem.</div>
      ) : (
        <div className="space-y-2.5">
          {submissions.map((submission) => {
            const isOpen = openId === submission.id;
            return (
              <div key={submission.id} className="bg-slate-900 border border-slate-800 rounded-xl text-xs overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : submission.id)}
                  className="w-full p-3 flex items-center justify-between gap-3 text-left"
                >
                  <span className="space-y-1">
                    <span className={`block font-bold ${submission.status === 'Accepted' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {submission.status}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Language: {submission.language} | {new Date(submission.createdAt).toLocaleString()}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 text-slate-400">
                    {submission.executionTime !== null && submission.executionTime !== undefined && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                        <span>{submission.executionTime}s</span>
                      </span>
                    )}
                    {submission.memory !== null && submission.memory !== undefined && (
                      <span className="flex items-center gap-1">
                        <Cpu className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                        <span>{submission.memory} MB</span>
                      </span>
                    )}
                    <ChevronDown className={`w-4 h-4 transition ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </span>
                </button>
                {isOpen && (
                  <div className="border-t border-slate-800 p-3 space-y-3">
                    <pre aria-label="Submitted code" className="max-h-80 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-slate-200">
                      {submission.code}
                    </pre>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onRestore(submission)}
                        className="flex items-center gap-1.5 rounded-lg theme-btn-primary px-3 py-1.5 font-bold"
                      >
                        <FileInput className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Load into editor</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyCode(submission)}
                        className="flex items-center gap-1.5 rounded-lg theme-btn-secondary px-3 py-1.5 font-semibold"
                      >
                        {copiedId === submission.id ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>{copiedId === submission.id ? 'Copied' : 'Copy code'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
