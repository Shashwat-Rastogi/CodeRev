'use client';

import React, { useCallback, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import CodeEditor from './CodeEditor';
import StressTestPanel from './StressTestPanel';
import FirstWrongStep from './FirstWrongStep';
import { RANDOM_PROBLEMS } from '@/lib/judge/checkers';
import {
  Play,
  Send,
  RotateCcw,
  Terminal,
  CheckCircle2,
  XCircle,
  Clock,
  Cpu,
  Loader2,
  Code2,
  Sparkles,
  Brain,
  Bug,
  Undo2,
  ShieldCheck,
} from 'lucide-react';
import { ExecuteApiResponse, SubmissionApiResponse, TestCaseResult } from '@/lib/types';
import CodeReviewModal from '@/components/guidance/CodeReviewModal';
import TutorDrawer from '@/components/guidance/TutorDrawer';
import { withReturn } from '@/lib/signInLink';
import { useAuth } from '@/context/AuthContext';
import { clearDraft, readDraft, readEditorLanguage, saveDraft, saveEditorLanguage } from '@/lib/drafts';
import { DEFAULT_CPP_FALLBACK, standardizeCppStarterCode } from '@/lib/cppTemplate';

interface CodeTemplateItem {
  id?: string;
  language: string;
  code: string;
}

interface SampleTestCaseItem {
  id: string;
  input: string;
  expectedOutput: string;
  explanation?: string | null;
}

/** Asks the editor to load code from a past submission. A new `id` triggers it. */
export interface RestoreRequest {
  id: number;
  code: string;
  language: string;
}

interface EditorWorkspaceProps {
  problemId?: string;
  problemSlug?: string;
  problemTitle?: string;
  problemStatement?: string;
  problemConstraints?: string;
  codeTemplates?: CodeTemplateItem[];
  sampleTestCases?: SampleTestCaseItem[];
  restoreRequest?: RestoreRequest | null;
  onSubmissionSuccess?: () => void;
  onCodeStateChange?: (code: string, language: string) => void;
  onMistakeDetected?: (mistake: { verdict: string; pattern: string; mistakeCategory?: string } | null) => void;
}

const LANGUAGES = [
  { id: 'python', label: 'Python 3', defaultCode: 'import sys\n\ndef main():\n    pass\n\nif __name__ == "__main__":\n    main()' },
  { id: 'cpp', label: 'C++', defaultCode: DEFAULT_CPP_FALLBACK },
  { id: 'javascript', label: 'JavaScript', defaultCode: 'const fs = require("fs");\n\nfunction main() {\n}\n\nmain();' },
  { id: 'java', label: 'Java', defaultCode: 'import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n    }\n}' },
  { id: 'go', label: 'Go', defaultCode: 'package main\n\nimport "fmt"\n\nfunc main() {\n}' },
];

function normalizeStarterCode(language: string, source: string): string {
  return language.toLowerCase() === 'cpp' ? standardizeCppStarterCode(source) : source;
}

export const EditorWorkspace: React.FC<EditorWorkspaceProps> = ({
  problemId,
  problemSlug = '',
  problemTitle = 'DSA Problem',
  problemStatement = '',
  problemConstraints = '',
  codeTemplates = [],
  sampleTestCases = [],
  restoreRequest = null,
  onSubmissionSuccess,
  onCodeStateChange,
  onMistakeDetected,
}) => {
  const { user } = useAuth();
  const [selectedLanguage, setSelectedLanguage] = useState<string>(() => {
    const saved = typeof window === 'undefined' ? null : readEditorLanguage();
    return LANGUAGES.some((language) => language.id === saved) ? saved! : 'cpp';
  });
  const [code, setCode] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'testcases' | 'results' | 'custom' | 'stress'>('testcases');
  const [selectedTestCaseIndex, setSelectedTestCaseIndex] = useState<number>(0);
  const [customInput, setCustomInput] = useState<string>('');
  const [useCustomInput, setUseCustomInput] = useState<boolean>(false);

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [executeResult, setExecuteResult] = useState<ExecuteApiResponse | null>(null);
  const [submissionResult, setSubmissionResult] = useState<SubmissionApiResponse | null>(null);
  /** What the shown run used, because the editor can change while its result stays on screen. */
  const [executed, setExecuted] = useState<{ run: number; code: string; language: string }>({ run: 0, code: '', language: '' });
  const [authPromptRequired, setAuthPromptRequired] = useState<boolean>(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState<boolean>(false);
  const [isTutorOpen, setIsTutorOpen] = useState<boolean>(false);
  const [bottomPanelHeight, setBottomPanelHeight] = useState<number>(256);
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saved' | 'failed'>('idle');
  const [undoSnapshot, setUndoSnapshot] = useState<{ code: string; language: string } | null>(null);
  const pendingDraftRef = useRef<{ code: string; language: string } | null>(null);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledRestoreRef = useRef<number | null>(null);
  const codeRef = useRef<string>('');
  const appliedTemplateRef = useRef<{ language: string; code: string } | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  const templateFor = useCallback((language: string) => {
    const template = codeTemplates.find((item) => item.language.toLowerCase() === language);
    return normalizeStarterCode(language, template?.code || LANGUAGES.find((item) => item.id === language)?.defaultCode || '');
  }, [codeTemplates]);

  // Load a template when entering a language, but never overwrite edits when
  // the parent refreshes problem data and creates a new templates array.
  useEffect(() => {
    const nextCode = templateFor(selectedLanguage);
    const previous = appliedTemplateRef.current;
    const enteredLanguage = previous?.language !== selectedLanguage;
    const templateChanged = previous?.language === selectedLanguage && previous.code !== nextCode;
    const editorIsUntouched = codeRef.current === '' || codeRef.current === previous?.code;

    if (enteredLanguage || (templateChanged && editorIsUntouched)) {
      const draft = problemId ? readDraft(problemId, selectedLanguage) : null;
      const initialCode = draft || nextCode;
      codeRef.current = initialCode;
      setCode(initialCode);
    }
    appliedTemplateRef.current = { language: selectedLanguage, code: nextCode };
  }, [selectedLanguage, templateFor, problemId]);

  useEffect(() => {
    onCodeStateChange?.(code, selectedLanguage);
  }, [code, selectedLanguage, onCodeStateChange]);

  // Set default custom input from sample test case
  useEffect(() => {
    if (sampleTestCases.length > 0 && !customInput) {
      setCustomInput(sampleTestCases[0].input);
    }
  }, [sampleTestCases, customInput]);

  const flushDraft = useCallback(() => {
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = null;
    const pending = pendingDraftRef.current;
    pendingDraftRef.current = null;
    if (pending && problemId) {
      setDraftStatus(saveDraft(problemId, pending.language, pending.code) ? 'saved' : 'failed');
    }
  }, [problemId]);

  // Save the last keystrokes when the tab closes, goes to the background, or the page changes.
  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flushDraft();
    };
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', flushWhenHidden);
      flushDraft();
    };
  }, [flushDraft]);

  const handleCodeEdit = (nextCode: string) => {
    codeRef.current = nextCode;
    setCode(nextCode);
    pendingDraftRef.current = { code: nextCode, language: selectedLanguage };
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(flushDraft, 600);
  };

  const handleLanguageChange = (newLang: string) => {
    flushDraft();
    setDraftStatus('idle');
    saveEditorLanguage(newLang);
    setSelectedLanguage(newLang);
  };

  /** Puts code in the editor and its draft, keeping what it replaces for Undo. */
  const replaceCode = (nextCode: string, language: string) => {
    flushDraft();
    if (problemId) setDraftStatus(saveDraft(problemId, language, nextCode) ? 'saved' : 'failed');
    codeRef.current = nextCode;
    setCode(nextCode);
    if (language !== selectedLanguage) {
      // Mark the language as entered, so the template effect does not replace this code.
      appliedTemplateRef.current = { language, code: templateFor(language) };
      saveEditorLanguage(language);
      setSelectedLanguage(language);
    }
  };

  useEffect(() => {
    if (!restoreRequest || handledRestoreRef.current === restoreRequest.id) return;
    handledRestoreRef.current = restoreRequest.id;
    const language = restoreRequest.language.toLowerCase();
    if (!LANGUAGES.some((item) => item.id === language)) return;
    const replaced = language === selectedLanguage ? codeRef.current : (problemId && readDraft(problemId, language)) || templateFor(language);
    replaceCode(restoreRequest.code, language);
    setUndoSnapshot({ code: replaced, language });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per request id
  }, [restoreRequest]);

  const handleUndoReplace = () => {
    if (!undoSnapshot) return;
    replaceCode(undoSnapshot.code, undoSnapshot.language);
    setUndoSnapshot(null);
  };

  const handleResetCode = () => {
    const starter = templateFor(selectedLanguage);
    if (codeRef.current === starter) return;
    setUndoSnapshot({ code: codeRef.current, language: selectedLanguage });
    replaceCode(starter, selectedLanguage);
    // No draft means the starter, including any later improvement to it.
    if (problemId) clearDraft(problemId, selectedLanguage);
    setDraftStatus('idle');
  };

  const handleRunCode = async () => {
    setIsRunning(true);
    setActiveTab('results');
    setSubmissionResult(null);
    setExecuted((current) => ({ run: current.run + 1, code, language: selectedLanguage }));
    try {
      const response = await fetch('/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemId,
          language: selectedLanguage,
          code,
          customInput: useCustomInput ? customInput : undefined,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        setExecuteResult(data);
      } else {
        setExecuteResult({
          verdict: 'Not Judged',
          stdout: '',
          stderr: data.error || 'Execution failed',
          executionTime: 0,
          memory: 0,
        });
      }
    } catch (err: unknown) {
      setExecuteResult({
        verdict: 'Not Judged',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Execution error',
        executionTime: 0,
        memory: 0,
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitCode = async () => {
    if (!problemId) {
      handleRunCode();
      return;
    }

    if (!user) {
      saveDraft(problemId, selectedLanguage, code);
      setAuthPromptRequired(true);
      setExecuteResult(null);
      setSubmissionResult(null);
      setActiveTab('results');
      return;
    }

    setAuthPromptRequired(false);

    setIsSubmitting(true);
    setActiveTab('results');
    setExecuteResult(null);
    try {
      const headers: HeadersInit = { 'Content-Type': 'application/json' };

      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          problemId,
          language: selectedLanguage,
          code,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        setSubmissionResult(data);
        if (data.learning) {
          onMistakeDetected?.({
            verdict: data.verdict,
            pattern: data.learning.pattern,
            mistakeCategory: data.learning.mistakeCategory,
          });
        } else if (data.verdict === 'Accepted') {
          onMistakeDetected?.(null);
        }
        if (data.verdict === 'Accepted' && onSubmissionSuccess) {
          onSubmissionSuccess();
        }
      } else {
        setSubmissionResult({
          verdict: 'Not Judged',
          passedCount: 0,
          totalCount: 0,
          executionTime: 0,
          memory: 0,
          testResults: [],
          failedTestCase: {
            input: '',
            expectedOutput: '',
            actualOutput: '',
            error: data.error || 'Submission failed',
          },
        });
      }
    } catch (err: unknown) {
      setSubmissionResult({
        verdict: 'Not Judged',
        passedCount: 0,
        totalCount: 0,
        executionTime: 0,
        memory: 0,
        testResults: [],
        failedTestCase: {
          input: '',
          expectedOutput: '',
          actualOutput: '',
          error: err instanceof Error ? err.message : 'Submission error',
        },
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentVerdict = submissionResult?.verdict || executeResult?.verdict;

  const openStressTest = () => {
    setActiveTab('stress');
    const available = (workspaceRef.current?.getBoundingClientRect().height ?? 0) - 260;
    setBottomPanelHeight((current) => Math.max(current, Math.min(420, available)));
  };

  const handleBottomResizeStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!workspaceRef.current) return;

    const workspace = workspaceRef.current;
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const rect = workspace.getBoundingClientRect();
      const nextHeight = rect.bottom - moveEvent.clientY;
      const maxHeight = Math.max(160, rect.height - 260);
      setBottomPanelHeight(Math.min(maxHeight, Math.max(140, nextHeight)));
    };

    const stopResize = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);
  };

  const handleBottomResizeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!workspaceRef.current || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;

    event.preventDefault();
    const maxHeight = Math.max(160, workspaceRef.current.getBoundingClientRect().height - 260);
    const direction = event.key === 'ArrowUp' ? 1 : -1;
    setBottomPanelHeight((current) => Math.min(maxHeight, Math.max(140, current + direction * 16)));
  };

  return (
    <div ref={workspaceRef} className="flex flex-col h-full w-full theme-card border theme-border rounded-xl overflow-hidden shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 theme-page-bg border-b theme-border">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 theme-muted text-xs font-semibold">
            <Code2 className="w-4 h-4 theme-accent-text" />
            <span className="hidden sm:inline">Language:</span>
          </div>
          <select
            aria-label="Programming language"
            value={selectedLanguage}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="bg-[#111115] text-slate-200 border border-white/10 text-xs rounded-md px-2.5 sm:px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>
          {problemId && draftStatus !== 'idle' && (
            <span role="status" className={`text-[11px] ${draftStatus === 'failed' ? 'text-rose-400' : 'theme-muted'}`}>
              {draftStatus === 'saved' ? 'Draft saved' : 'Draft not saved: browser storage is unavailable'}
            </span>
          )}
          {undoSnapshot && (
            <button
              type="button"
              onClick={handleUndoReplace}
              className="flex items-center gap-1 text-[11px] font-semibold theme-accent-text hover:underline"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Undo replace</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleResetCode}
            title="Reset code to default template"
            className="px-3 sm:px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700/60 font-semibold text-xs transition-all flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            onClick={handleRunCode}
            disabled={isRunning || isSubmitting}
            className="px-3 sm:px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700/60 font-semibold text-xs transition-all flex items-center gap-1.5 disabled:opacity-50"
          >
            {isRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
            ) : (
              <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
            )}
            <span>Run Code</span>
          </button>

          <button
            onClick={() => setIsReviewModalOpen(true)}
            title="Get a code review"
            className="px-3 sm:px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700/60 font-semibold text-xs transition-all flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Code Review</span>
          </button>

          <button
            onClick={handleSubmitCode}
            disabled={isRunning || isSubmitting}
            className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-lg theme-btn-primary font-bold text-xs sm:text-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5 fill-current" />
            )}
            <span>Submit</span>
          </button>
        </div>
      </div>

      {/* Editor Body */}
      <div className="flex-1 relative min-h-[300px] flex overflow-hidden">
        <div className="min-w-0 flex-1">
          <CodeEditor
            language={selectedLanguage}
            value={code}
            onChange={handleCodeEdit}
            onRun={handleRunCode}
            onSubmit={handleSubmitCode}
          />
        </div>
        <TutorDrawer
          variant="fixed"
          problemId={problemId}
          problemTitle={problemTitle}
          problemStatement={problemStatement}
          userCode={code}
          language={selectedLanguage}
          isOpen={isTutorOpen}
          onToggle={() => setIsTutorOpen((current) => !current)}
        />
      </div>

      <div
        aria-label="Resize editor and test panel"
        role="separator"
        aria-orientation="horizontal"
        tabIndex={0}
        onPointerDown={handleBottomResizeStart}
        onKeyDown={handleBottomResizeKeyDown}
        className="h-2 shrink-0 cursor-row-resize bg-slate-950 border-y border-slate-800 hover:bg-amber-400/10 focus:bg-amber-400/10 focus:outline-none"
      />

      {/* Bottom Panel (Test Cases & Results) */}
      <div
        className="flex shrink-0 flex-col theme-page-bg"
        style={{ height: `${bottomPanelHeight}px` }}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 theme-card border-b theme-border overflow-x-auto">
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setActiveTab('testcases')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'testcases'
                  ? 'theme-accent-badge'
                  : 'theme-muted hover:theme-text'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Testcases</span>
            </button>

            <button
              onClick={() => setActiveTab('custom')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'custom'
                  ? 'theme-accent-badge'
                  : 'theme-muted hover:theme-text'
              }`}
            >
              <span>Custom Input</span>
              {useCustomInput && (
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              )}
            </button>

            {problemId && (
              <button
                onClick={openStressTest}
                className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                  activeTab === 'stress' ? 'theme-accent-badge' : 'theme-muted hover:theme-text'
                }`}
              >
                <Bug className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Break My Code</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('results')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'results'
                  ? 'theme-accent-badge'
                  : 'theme-muted hover:theme-text'
              }`}
            >
              <span>Test Results</span>
              {currentVerdict && (
                <span
                  className={`px-1.5 py-0.2 text-[10px] font-bold rounded ${
                    currentVerdict === 'Accepted'
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-rose-500/20 text-rose-400'
                  }`}
                >
                  {currentVerdict}
                </span>
              )}
            </button>
          </div>

          {/* Quick Info / Shortcut Hint */}
          <div className="text-[11px] text-slate-500 hidden 2xl:block whitespace-nowrap">
            <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-slate-400">
              Cmd/Ctrl + Enter
            </kbd>{' '}
            Run |{' '}
            <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-slate-400">
              Cmd/Ctrl + Shift + Enter
            </kbd>{' '}
            Submit
          </div>
        </div>

        {/* Tab Contents */}
        <div className="flex-1 p-3 overflow-y-auto font-mono text-xs">
          {/* TAB 1: Sample Testcases */}
          {activeTab === 'testcases' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {sampleTestCases.map((tc, idx) => (
                  <button
                    key={tc.id || idx}
                    onClick={() => setSelectedTestCaseIndex(idx)}
                    className={`px-3 py-1 text-xs rounded-md border transition ${
                      selectedTestCaseIndex === idx
                        ? 'bg-[#17171b] border-amber-400/50 text-amber-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    Case {idx + 1}
                  </button>
                ))}
              </div>

              {sampleTestCases.length > 0 && (
                <div className="space-y-2">
                  <div>
                    <div className="text-slate-400 text-[11px] mb-1 font-sans font-semibold">
                      Input:
                    </div>
                    <pre className="p-2.5 bg-slate-900 border border-slate-800 rounded-md text-slate-200 overflow-x-auto">
                      {sampleTestCases[selectedTestCaseIndex]?.input}
                    </pre>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px] mb-1 font-sans font-semibold">
                      Expected Output:
                    </div>
                    <pre className="p-2.5 bg-slate-900 border border-slate-800 rounded-md text-emerald-400 overflow-x-auto">
                      {sampleTestCases[selectedTestCaseIndex]?.expectedOutput}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Custom Input */}
          {activeTab === 'custom' && (
            <div className="space-y-2 h-full flex flex-col">
              <div className="flex items-center justify-between">
                <label className="text-slate-300 text-xs font-sans font-semibold flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={useCustomInput}
                    onChange={(e) => setUseCustomInput(e.target.checked)}
                    className="rounded border-white/10 bg-[#17171b] text-amber-400 focus:ring-amber-400"
                  />
                  <span>Enable Custom Input for Execution</span>
                </label>
              </div>

              <textarea
                aria-label="Custom standard input"
                value={customInput}
                onChange={(e) => {
                  setCustomInput(e.target.value);
                  setUseCustomInput(true);
                }}
                placeholder="Enter custom input standard input (stdin)..."
                rows={4}
                className="w-full flex-1 p-2.5 bg-[#111115] border border-white/10 rounded-md text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-400 resize-none font-mono text-xs"
              />
            </div>
          )}

          {/* Kept mounted while hidden, so a running search and its result survive tab changes. */}
          {problemId && (
            <div className={activeTab === 'stress' ? '' : 'hidden'}>
              <StressTestPanel
                key={`${problemId}:${selectedLanguage}`}
                problemId={problemId}
                problemSlug={problemSlug}
                problemStatement={problemStatement}
                problemConstraints={problemConstraints}
                samples={sampleTestCases}
                language={selectedLanguage}
                starterCode={templateFor(selectedLanguage)}
                code={code}
                isVisible={activeTab === 'stress'}
                onUseInput={(input) => {
                  setCustomInput(input);
                  setUseCustomInput(true);
                  setActiveTab('custom');
                }}
              />
            </div>
          )}

          {/* TAB 3: Results Panel */}
          {activeTab === 'results' && (
            <div className="space-y-3">
              {isRunning || isSubmitting ? (
                <div className="flex flex-col items-center justify-center py-8 text-slate-400 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-amber-300" />
                  <span className="text-xs font-sans">
                    {isSubmitting ? 'Evaluating against all test cases...' : 'Executing code...'}
                  </span>
                </div>
              ) : authPromptRequired ? (
                <div className="p-4 rounded-xl border border-amber-400/30 bg-amber-400/5 space-y-3 font-sans">
                  <div className="text-sm font-bold text-white">Sign in to submit and track mistakes</div>
                  <p className="text-xs text-slate-300">
                    Your draft code is saved locally. Sign in with GitHub or Google to run all test cases and add any mistakes to your Revision Deck.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={withReturn('/login', `/problems/${problemSlug}`)}
                      className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] text-xs font-bold transition"
                    >
                      Sign In
                    </Link>
                    <Link
                      href={withReturn('/register', `/problems/${problemSlug}`)}
                      className="px-4 py-2 rounded-lg bg-[#111115] hover:bg-[#17171b] text-slate-200 border border-white/10 text-xs font-semibold transition"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              ) : submissionResult ? (
                /* Submission Result Display */
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-900/90 border border-slate-800 rounded-lg">
                    <div className="flex items-center gap-2.5">
                      {submissionResult.verdict === 'Accepted' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-400" />
                      )}
                      <div>
                        <div
                          className={`text-sm font-bold font-sans ${
                            submissionResult.verdict === 'Accepted'
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {submissionResult.verdict}
                        </div>
                        <div className="text-[11px] text-slate-400 font-sans">
                          Passed {submissionResult.passedCount} / {submissionResult.totalCount} test cases
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-slate-400 text-xs">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-300" />
                        <span>{submissionResult.executionTime}s</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Cpu className="w-3.5 h-3.5 text-stone-400" />
                        <span>{submissionResult.memory} MB</span>
                      </div>
                    </div>
                  </div>

                  {submissionResult.verdict === 'Accepted' && problemSlug && !RANDOM_PROBLEMS.has(problemSlug) && (
                    <Link
                      href={`/defend/${problemSlug}`}
                      className="flex items-center justify-between gap-3 rounded-lg border theme-border theme-card p-3 font-sans text-xs theme-text hover:border-amber-400"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 shrink-0 theme-accent-text" aria-hidden="true" />
                        <span>It works. Now prove you understand it: we change one thing in your code, and you break it.</span>
                      </span>
                      <span className="shrink-0 font-bold theme-accent-text">Defend it</span>
                    </Link>
                  )}

                  {submissionResult.learning && (
                    <div className="flex flex-col gap-2.5 p-3.5 theme-accent-badge rounded-lg">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Brain className="w-4 h-4 theme-accent-text shrink-0" />
                          <span className="font-bold text-xs font-sans">Mistake Analysis</span>
                          {submissionResult.learning.mistakeCategory && (
                            <span className="px-2 py-0.5 rounded theme-btn-primary text-[11px] font-bold font-sans">
                              {submissionResult.learning.mistakeCategory}
                            </span>
                          )}
                          {submissionResult.learning.confidence && (
                            <span className="px-2 py-0.5 rounded border theme-border theme-page-bg theme-muted text-[10px] font-semibold font-sans">
                              {submissionResult.learning.confidence.replace(/_/g, ' ')}
                            </span>
                          )}
                        </div>
                        <Link
                          href="/revision"
                          className="shrink-0 px-2.5 py-1 rounded theme-btn-secondary text-[11px] font-semibold font-sans transition text-center"
                        >
                          Review in Revision Deck
                        </Link>
                      </div>
                      <div className="text-[11px] theme-text font-sans space-y-1">
                        <p>
                          <span className="font-semibold">Topic:</span> {submissionResult.learning.pattern}
                          {submissionResult.learning.stuckPoint ? ` — ${submissionResult.learning.stuckPoint}` : ''}
                        </p>
                        {submissionResult.learning.relevantConcept && (
                          <p>
                            <span className="font-semibold">Concept:</span> {submissionResult.learning.relevantConcept}
                            {submissionResult.learning.suspectedLocation ? ` · ${submissionResult.learning.suspectedLocation}` : ''}
                          </p>
                        )}
                        {submissionResult.learning.suggestedCorrection && (
                          <p className="theme-accent-text font-medium">
                            Next step: {submissionResult.learning.suggestedCorrection}
                          </p>
                        )}
                        {submissionResult.learning.evidence && (
                          <p className="font-mono text-[10px] theme-muted break-words">
                            Evidence: {submissionResult.learning.evidence}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {submissionResult.failedTestCase && (
                    <div className="p-3 bg-rose-950/20 border border-rose-900/50 rounded-lg space-y-2">
                      <div className="text-xs font-bold text-rose-400 font-sans">
                        Failed Test Case Details:
                      </div>
                      <div>
                        <div className="text-slate-400 text-[11px] font-sans">Input:</div>
                        <pre className="p-2 bg-slate-900 rounded border border-slate-800 text-slate-200 text-xs overflow-x-auto">
                          {submissionResult.failedTestCase.input}
                        </pre>
                      </div>
                      <div>
                        <div className="text-slate-400 text-[11px] font-sans">Expected Output:</div>
                        <pre className="p-2 bg-slate-900 rounded border border-slate-800 text-emerald-400 text-xs overflow-x-auto">
                          {submissionResult.failedTestCase.expectedOutput}
                        </pre>
                      </div>
                      <div>
                        <div className="text-slate-400 text-[11px] font-sans">Actual Output:</div>
                        <pre className="p-2 bg-slate-900 rounded border border-slate-800 text-rose-300 text-xs overflow-x-auto">
                          {submissionResult.failedTestCase.actualOutput || submissionResult.failedTestCase.error}
                        </pre>
                      </div>
                      {submissionResult.failedTestCase.actualOutput && submissionResult.failedTestCase.error && (
                        <div>
                          <div className="text-slate-400 text-[11px] font-sans">Error:</div>
                          <pre className="p-2 bg-slate-900 rounded border border-slate-800 text-rose-300 text-xs overflow-x-auto">
                            {submissionResult.failedTestCase.error}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : executeResult ? (
                /* Run Code Execution Result Display */
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-900/90 border border-slate-800 rounded-lg">
                    <div className="flex items-center gap-2.5">
                      {executeResult.verdict === 'Accepted' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-400" />
                      )}
                      <div>
                        <div
                          className={`text-sm font-bold font-sans ${
                            executeResult.verdict === 'Accepted'
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {executeResult.verdict}
                        </div>
                        <div className="text-[11px] text-slate-400 font-sans">
                          {executeResult.testResults?.[0]?.expectedOutput === 'N/A (Custom Run)' || !executeResult.testResults?.length
                            ? 'Your custom input'
                            : `Passed ${executeResult.testResults.filter((result) => result.passed).length} / ${executeResult.testResults.length} sample cases`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-slate-400 text-xs">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-300" />
                        <span>{executeResult.executionTime}s</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Cpu className="w-3.5 h-3.5 text-stone-400" />
                        <span>{executeResult.memory} MB</span>
                      </div>
                    </div>
                  </div>

                  {executeResult.stdout && (
                    <div>
                      <div className="text-slate-400 text-[11px] mb-1 font-sans font-semibold">
                        Standard Output (stdout):
                      </div>
                      <pre className="p-2.5 bg-slate-900 border border-slate-800 rounded-md text-emerald-400 overflow-x-auto">
                        {executeResult.stdout}
                      </pre>
                    </div>
                  )}

                  {executeResult.stderr && (
                    <div>
                      <div className="text-slate-400 text-[11px] mb-1 font-sans font-semibold text-rose-400">
                        Standard Error (stderr):
                      </div>
                      <pre className="p-2.5 bg-slate-900 border border-rose-900/50 rounded-md text-rose-300 overflow-x-auto">
                        {executeResult.stderr}
                      </pre>
                    </div>
                  )}

                  {executeResult.learning && (
                    <div className="flex items-start gap-2 p-3 bg-amber-400/5 border border-amber-400/20 rounded-lg">
                      <Brain className="w-4 h-4 text-amber-300 mt-0.5 shrink-0" />
                      <div className="text-[11px] text-amber-100/80 font-sans">
                        <span className="font-bold text-amber-300">Revision Deck learned this stuck point.</span>{' '}
                        Your {executeResult.learning.failureType} on {executeResult.learning.pattern} is due for review now with the failing run details.
                      </div>
                    </div>
                  )}

                  {executeResult.testResults && executeResult.testResults.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-slate-300 text-xs font-semibold font-sans">
                        Sample Test Case Results:
                      </div>
                      {executeResult.testResults.map((tr, idx) => (
                        <div
                          key={idx}
                          className={`p-2.5 rounded-md border text-xs font-mono ${
                            tr.passed
                              ? 'bg-emerald-950/10 border-emerald-900/40 text-emerald-300'
                              : 'bg-rose-950/10 border-rose-900/40 text-rose-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1 font-sans font-medium">
                            <span>Case {idx + 1}</span>
                            <span>{tr.passed ? ' Passed' : ' Failed'}</span>
                          </div>
                          <div>Expected: {tr.expectedOutput}</div>
                          <div>Actual: {tr.actualOutput}</div>
                          {tr.printed && <div className="whitespace-pre-wrap text-slate-400">Printed: {tr.printed}</div>}
                          {problemId && !tr.passed && tr.verdict !== 'Compilation Error' && tr.expectedOutput !== 'N/A (Custom Run)'
                            && idx === executeResult.testResults?.findIndex((result) => !result.passed) && (
                            <div className="pt-2">
                              <FirstWrongStep key={executed.run} problemId={problemId} language={executed.language} code={executed.code} input={tr.input} expectedOutput={tr.expectedOutput} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-8 text-center text-slate-500 font-sans text-xs">
                  Run your code or submit to see detailed output and verdicts.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Code review modal */}
      <CodeReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        problemId={problemId}
        problemTitle={problemTitle}
        problemStatement={problemStatement}
        userCode={code}
        language={selectedLanguage}
        verdict={currentVerdict || 'Accepted'}
      />
    </div>
  );
};

export default EditorWorkspace;
