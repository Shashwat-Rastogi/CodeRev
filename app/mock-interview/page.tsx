'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Building2,
  Clock,
  Play,
  Send,
  Award,
  Bot,
  User,
  Loader2,
  Code2,
  X,
  ShieldCheck,
  Check,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import CodeEditor from '@/components/editor/CodeEditor';
import { EvaluationReport } from '@/app/api/ai/mock-interview/route';
import { useToast } from '@/components/ui/Toast';
import { useDialogAccessibility } from '@/lib/useDialogAccessibility';
import { ProblemMarkdown } from '@/components/ui/ProblemMarkdown';

const COMPANIES = ['Google', 'Meta', 'Amazon', 'Apple', 'Netflix', 'Microsoft', 'Uber'];
const TOPICS = [
  'Arrays & Hashing',
  'Two Pointers & Sliding Window',
  'Dynamic Programming',
  'Trees & Graphs',
  'System Design & Microservices',
];

const INTERVIEW_SECONDS = 45 * 60;
const ACTIVE_SESSION_KEY = 'coderev_active_interview_session';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function MockInterviewPage() {
  const { showToast } = useToast();
  const [stage, setStage] = useState<'setup' | 'interview'>('setup');
  const [selectedCompany, setSelectedCompany] = useState<string>('Google');
  const [selectedTopic, setSelectedTopic] = useState<string>('Arrays & Hashing');
  const [problemTitle, setProblemTitle] = useState<string>('DSA Coding Interview');
  const [problemId, setProblemId] = useState<string>('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<
    'NOT_STARTED' | 'IN_PROGRESS' | 'EVALUATION_PENDING' | 'COMPLETED' | 'EVALUATION_UNAVAILABLE'
  >('NOT_STARTED');
  const [pastSessions, setPastSessions] = useState<
    Array<{
      id: string;
      company: string;
      topic: string;
      problemTitle: string;
      status: string;
      updatedAt: string;
      evaluation?: { score?: number; verdict?: string } | null;
    }>
  >([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [code, setCode] = useState<string>(
    '// Write your candidate C++ solution here\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n'
  );
  const [language, setLanguage] = useState<string>('cpp');

  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [actionError, setActionError] = useState<{ action: 'start' | 'message' | 'evaluate'; message: string } | null>(null);

  const [evalReport, setEvalReport] = useState<EvaluationReport | null>(null);
  const [showEvalModal, setShowEvalModal] = useState<boolean>(false);

  const [timeLeft, setTimeLeft] = useState<number>(INTERVIEW_SECONDS);
  const [timerActive, setTimerActive] = useState<boolean>(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const isOpenRef = useRef<boolean>(true);
  const requestControllersRef = useRef<Set<AbortController>>(new Set());
  const evaluationDialogRef = useDialogAccessibility(showEvalModal, () => setShowEvalModal(false));

  const restoreSessionById = async (id: string, showCompleted = true) => {
    const res = await fetch(`/api/ai/mock-interview?sessionId=${encodeURIComponent(id)}`);
    if (!res.ok) {
      if (res.status === 404) window.localStorage.removeItem(ACTIVE_SESSION_KEY);
      throw new Error('Could not open that interview. Please try again.');
    }
    const data = await res.json();
    const s = data?.session;
    if (!s) return;
    const isCompleted = s.status === 'COMPLETED';
    if (isCompleted && !showCompleted) {
      window.localStorage.removeItem(ACTIVE_SESSION_KEY);
      return;
    }
    setSessionId(s.id);
    if (!isCompleted) window.localStorage.setItem(ACTIVE_SESSION_KEY, s.id);
    setSelectedCompany(s.company || 'Google');
    setSelectedTopic(s.topic || 'Arrays & Hashing');
    setProblemId(s.problemId || '');
    setProblemTitle(s.problemTitle || 'DSA Coding Interview');
    setLanguage(s.language || 'cpp');
    setCode(s.code || '');
    setMessages(Array.isArray(s.messages) ? s.messages : []);
    setSessionStatus(s.status || 'IN_PROGRESS');
    setEvalReport(s.evaluation || null);
    setShowEvalModal(Boolean(s.evaluation));
    setActionError(null);
    // The clock keeps running while the page is closed.
    const elapsed = Math.floor((Date.now() - new Date(s.createdAt).getTime()) / 1000);
    setTimeLeft(isCompleted ? 0 : Math.min(INTERVIEW_SECONDS, Math.max(0, INTERVIEW_SECONDS - elapsed)));
    setTimerActive(!isCompleted);
    setStage('interview');
  };

  const openPastSession = (id: string) => {
    setActionError(null);
    restoreSessionById(id).catch((error: unknown) => {
      showToast(error instanceof Error ? error.message : 'Could not open that interview.', 'error');
    });
  };

  const loadPastSessions = () => {
    fetch('/api/ai/mock-interview?limit=5')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.sessions)) setPastSessions(data.sessions);
      })
      .catch(() => undefined);
  };

  const leaveInterview = () => {
    window.localStorage.removeItem(ACTIVE_SESSION_KEY);
    setShowEvalModal(false);
    setTimerActive(false);
    setActionError(null);
    setEvalReport(null);
    setSessionId(null);
    setSessionStatus('NOT_STARTED');
    setStage('setup');
    loadPastSessions();
  };

  useEffect(() => {
    loadPastSessions();
    const savedId = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (savedId) restoreSessionById(savedId, false).catch(() => undefined);
  }, []);

  // In development React runs this cleanup once right after the page opens. Waiting a moment tells
  // that apart from really leaving, so a quick click on Start does not lose its request.
  useEffect(() => {
    const controllers = requestControllersRef.current;
    isOpenRef.current = true;
    return () => {
      isOpenRef.current = false;
      setTimeout(() => {
        if (isOpenRef.current) return;
        controllers.forEach((controller) => controller.abort());
        controllers.clear();
      }, 0);
    };
  }, []);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (timerActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    }
    return () => { if (interval !== null) clearInterval(interval); };
  }, [timerActive, timeLeft]);

  useEffect(() => {
    // Scroll the chat itself. scrollIntoView also moved the whole page down to the footer.
    const feed = chatEndRef.current?.parentElement;
    feed?.scrollTo({ top: feed.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (stage === 'interview') window.scrollTo(0, 0);
  }, [stage]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const startInterview = async () => {
    setIsStarting(true);
    setActionError(null);
    const controller = new AbortController();
    requestControllersRef.current.add(controller);
    try {
      const res = await fetch('/api/ai/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'start',
          company: selectedCompany,
          topic: selectedTopic,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setSessionId(data.sessionId || null);
        if (data.sessionId && typeof window !== 'undefined') {
          window.localStorage.setItem(ACTIVE_SESSION_KEY, data.sessionId);
        }
        setSessionStatus(data.status || 'IN_PROGRESS');
        setEvalReport(null);
        setInputMessage('');
        setCode('');
        setProblemId(data.problemId || '');
        setProblemTitle(data.problemTitle || `Technical Interview (${selectedCompany})`);
        setMessages([{ role: 'assistant', content: data.message }]);
        setStage('interview');
        setTimeLeft(INTERVIEW_SECONDS);
        setTimerActive(true);
        showToast(`Your ${selectedCompany} style interview has started.`, 'success');
      } else {
        const errData = await res.json().catch(() => null);
        const msg = errData?.error || 'Failed to initialize interview session';
        setActionError({ action: 'start', message: msg });
        showToast(msg, 'error');
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        console.error('Error starting interview:', err);
        const msg = 'Error connecting to interview service';
        setActionError({ action: 'start', message: msg });
        showToast(msg, 'error');
      }
    } finally {
      requestControllersRef.current.delete(controller);
      if (!controller.signal.aborted) setIsStarting(false);
    }
  };

  const sendCandidateMessage = async () => {
    if (!inputMessage.trim() || isSending || sessionStatus === 'COMPLETED') return;

    const previousMessages = messages;
    const draft = inputMessage;
    const newMsgs: ChatMessage[] = [...messages, { role: 'user', content: draft }];
    // An answer that did not reach the interviewer goes back into the input box.
    const failToSend = (message: string) => {
      setMessages(previousMessages);
      setInputMessage(draft);
      setActionError({ action: 'message', message });
    };
    setActionError(null);
    setMessages(newMsgs);
    setInputMessage('');
    setIsSending(true);
    const controller = new AbortController();
    requestControllersRef.current.add(controller);

    try {
      const res = await fetch('/api/ai/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'message',
          sessionId,
          company: selectedCompany,
          topic: selectedTopic,
          problemId,
          problemTitle,
          language,
          messages: newMsgs,
          code,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);
      } else {
        const errData = await res.json().catch(() => null);
        failToSend(errData?.error || 'Could not send message. Please sign in or try again.');
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        failToSend('Could not reach the interviewer. Check your connection and send again.');
      }
    } finally {
      requestControllersRef.current.delete(controller);
      if (!controller.signal.aborted) setIsSending(false);
    }
  };

  const evaluateInterview = async () => {
    setIsEvaluating(true);
    setSessionStatus('EVALUATION_PENDING');
    setActionError(null);
    setTimerActive(false);
    showToast('Generating scorecard & hiring recommendation...', 'info');
    const controller = new AbortController();
    requestControllersRef.current.add(controller);
    try {
      const res = await fetch('/api/ai/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'evaluate',
          sessionId,
          company: selectedCompany,
          topic: selectedTopic,
          problemId,
          problemTitle,
          language,
          messages,
          code,
        }),
      });

      if (res.ok) {
        const data: EvaluationReport = await res.json();
        setEvalReport(data);
        setSessionStatus('COMPLETED');
        window.localStorage.removeItem(ACTIVE_SESSION_KEY);
        setShowEvalModal(true);
        showToast('Interview Scorecard Ready!', 'success');
      } else {
        const errData = await res.json().catch(() => null);
        const msg = errData?.error || 'AI interview evaluation is temporarily unavailable. Your answers are saved.';
        setSessionStatus(res.status === 503 ? 'EVALUATION_UNAVAILABLE' : 'IN_PROGRESS');
        setActionError({ action: 'evaluate', message: msg });
        showToast(msg, 'error');
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        console.error('Error evaluating interview:', err);
        const msg = 'Error generating evaluation report';
        setSessionStatus('IN_PROGRESS');
        setActionError({ action: 'evaluate', message: msg });
        showToast(msg, 'error');
      }
    } finally {
      requestControllersRef.current.delete(controller);
      if (!controller.signal.aborted) setIsEvaluating(false);
    }
  };

  const isCompleted = sessionStatus === 'COMPLETED';

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-[calc(100svh-56px)] bg-slate-950 text-slate-100 flex flex-col font-sans"
    >
      {stage === 'setup' && (
        <div className="flex-1 max-w-4xl mx-auto w-full p-4 sm:p-6 flex flex-col justify-center space-y-8">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Senior Engineer Interview Suite</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              Simulate Live Tech Interviews with <span className="text-amber-300">AI Coach</span>
            </h1>
            <p className="text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
              Practice real-world coding & system design interviews under time constraints. Get instant feedback on communication, algorithm choice, and final code quality.
            </p>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-6 shadow-2xl backdrop-blur-xl">
            {/* Company Selection */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-300" />
                <span>Target Tech Company</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {COMPANIES.map((comp) => (
                  <button
                    key={comp}
                    onClick={() => setSelectedCompany(comp)}
                    className={`p-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                      selectedCompany === comp
                        ? 'bg-[#17171b] border-amber-400 text-amber-300 shadow-md'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>{comp}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Topic Selection */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Code2 className="w-4 h-4 text-amber-300" />
                <span>Interview Focus Topic</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TOPICS.map((top) => (
                  <button
                    key={top}
                    onClick={() => setSelectedTopic(top)}
                    className={`p-3 rounded-xl border text-xs font-semibold text-left transition ${
                      selectedTopic === top
                        ? 'bg-[#17171b] border-amber-400 text-amber-300 shadow-md'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>{top}</span>
                  </button>
                ))}
              </div>
            </div>

            {actionError?.action === 'start' && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-300"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{actionError.message}</span>
                </div>
                <button
                  type="button"
                  onClick={startInterview}
                  disabled={isStarting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-xs transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            <button
              onClick={startInterview}
              disabled={isStarting}
              className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-[#08080a] font-extrabold text-sm rounded-lg shadow-xl shadow-amber-400/10 transition flex items-center justify-center gap-2 disabled:opacity-50 hover:scale-[1.01]"
            >
              {isStarting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin fill-slate-950" />
                  <span>Preparing your interview...</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>Start 45-Minute Live Interview Session</span>
                </>
              )}
            </button>
          </div>

          {pastSessions.length > 0 && (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Recent Interview Sessions
              </div>
              <div className="space-y-2">
                {pastSessions.map((ps) => (
                  <div
                    key={ps.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-white">
                        {ps.company} · {ps.problemTitle}
                      </div>
                      <div className="text-slate-400">
                        {ps.topic} · Status: <span className="text-amber-300 font-semibold">{ps.status.replace(/_/g, ' ')}</span>
                        {ps.evaluation?.score ? ` · Score ${ps.evaluation.score}/100 (${ps.evaluation.verdict})` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPastSession(ps.id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold transition"
                    >
                      {ps.status === 'COMPLETED' ? 'View' : 'Resume'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {stage === 'interview' && (
        <div className="min-h-[calc(100svh-56px)] lg:h-[calc(100svh-56px)] lg:overflow-hidden w-full flex flex-col bg-slate-950">
          {/* Header Bar */}
          <header className="min-h-14 bg-slate-950 border-b border-slate-800 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex min-w-0 items-center gap-3">
              <span className="px-3 py-1 rounded-lg bg-[#111115] border border-white/10 text-xs font-bold text-amber-300">
                {selectedCompany} Interview
              </span>
              <span className="truncate text-xs text-slate-400 font-semibold">{selectedTopic}</span>
            </div>

            {/* Timer */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-amber-400 font-mono text-xs font-bold">
              <Clock className="w-4 h-4" />
              <span>{isCompleted ? 'Completed' : timeLeft === 0 ? 'Time is up' : formatTime(timeLeft)}</span>
            </div>

            <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={leaveInterview}
              disabled={isEvaluating}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition disabled:opacity-50"
            >
              {isCompleted ? 'New Interview' : 'Leave'}
            </button>
            <button
              onClick={isCompleted ? () => setShowEvalModal(true) : evaluateInterview}
              disabled={isEvaluating}
              className="flex items-center gap-2 px-4 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#08080a] text-xs font-bold rounded-lg shadow transition disabled:opacity-50"
            >
              {isEvaluating ? (
                <Loader2 className="w-4 h-4 animate-spin fill-slate-950" />
              ) : (
                <Award className="w-4 h-4 fill-slate-950" />
              )}
              <span>{isCompleted ? 'View Scorecard' : 'End & Get Scorecard'}</span>
            </button>
            </div>
          </header>

          {actionError && actionError.action !== 'start' && (
            <div
              role="alert"
              className="mx-3 sm:mx-6 mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-300"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{actionError.message}</span>
              </div>
              {actionError.action === 'evaluate' && (
                <button
                  type="button"
                  onClick={evaluateInterview}
                  disabled={isEvaluating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-xs transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Evaluation</span>
                </button>
              )}
            </div>
          )}

          {/* Main Interview Body: 2 Columns */}
          <div className="min-h-0 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-y-auto lg:overflow-hidden">
            {/* Left Column: Live Chat with Staff Engineer (5 Cols) */}
            <div className="min-h-[420px] lg:min-h-0 lg:col-span-5 flex flex-col h-full border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/30 overflow-hidden">
              <div className="p-3 bg-slate-950 border-b border-slate-800 text-xs font-bold text-slate-300 flex items-center gap-2">
                <Bot className="w-4 h-4 text-amber-300" />
                <span>AI Interviewer</span>
              </div>

              {/* Chat Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs font-sans">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {m.role === 'assistant' && (
                      <div className="p-1.5 rounded-lg bg-amber-400/10 text-amber-300 border border-amber-400/30 h-fit shrink-0">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={`p-3.5 rounded-2xl max-w-[85%] leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-amber-400 text-[#08080a] font-medium rounded-tr-none whitespace-pre-line'
                          : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none'
                      }`}
                    >
                      {m.role === 'assistant' ? (
                        <ProblemMarkdown content={m.content} size="compact" className="space-y-2 text-xs" />
                      ) : (
                        m.content
                      )}
                    </div>

                    {m.role === 'user' && (
                      <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 h-fit shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                ))}
                {isSending && (
                  <div className="flex gap-2 items-center text-slate-400 text-xs italic">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                    <span>Interviewer is evaluating your response...</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input */}
              <div className="p-3 bg-slate-950 border-t border-slate-800">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendCandidateMessage();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    aria-label="Message the interviewer"
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    disabled={isCompleted}
                    maxLength={10_000}
                    placeholder={isCompleted ? 'This interview is finished.' : 'Explain your approach to the interviewer...'}
                    className="flex-1 bg-[#111115] border border-white/10 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-400"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    disabled={isSending || isEvaluating || isCompleted || !inputMessage.trim()}
                    className="p-2.5 bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold rounded-lg shadow transition disabled:opacity-50"
                  >
                    <Send className="w-4 h-4 fill-slate-950" />
                  </button>
                </form>
              </div>
            </div>

            {/* Right Column: Code Workspace (7 Cols) */}
            <div className="min-h-[520px] lg:min-h-0 lg:col-span-7 h-full flex flex-col p-3 bg-slate-950 overflow-hidden">
              <div className="flex-1 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col">
                <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-300 font-semibold">
                    <Code2 className="w-4 h-4 text-amber-300" />
                    <span>Candidate Code Workspace</span>
                  </div>
                  <select
                    aria-label="Interview programming language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="bg-slate-950 text-slate-200 border border-slate-800 rounded px-2.5 py-1 text-xs"
                  >
                    <option value="python">Python 3</option>
                    <option value="cpp">C++</option>
                    <option value="javascript">JavaScript</option>
                    <option value="java">Java</option>
                  </select>
                </div>

                <div className="flex-1">
                  <CodeEditor
                    language={language}
                    value={code}
                    onChange={(val) => setCode(val)}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EVALUATION SCORECARD MODAL */}
      {showEvalModal && evalReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md font-sans">
          <motion.div
            ref={evaluationDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="interview-evaluation-title"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-3xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-400/10 border border-amber-400/30 text-amber-300">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <h2 id="interview-evaluation-title" className="text-lg font-bold text-white tracking-tight">
                    Interview Evaluation Scorecard
                  </h2>
                  <p className="text-xs text-slate-400">
                    {selectedCompany} practice interview, scored by AI
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close interview evaluation"
                onClick={() => setShowEvalModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Score & Verdict Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex items-center gap-4">
                  <div className="text-3xl font-extrabold text-amber-300 font-mono">
                    {evalReport.score}/100
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-slate-400 uppercase">
                      Overall Score
                    </div>
                    <div className="text-xs font-semibold text-slate-200">
                      Technical Rating
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex items-center gap-3">
                  <ShieldCheck className="w-6 h-6 text-emerald-400" />
                  <div>
                    <div className="text-[11px] font-bold text-slate-400 uppercase">
                      Hiring Verdict
                    </div>
                    <div className="text-sm font-extrabold text-emerald-400">
                      {evalReport.verdict}
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">
                    Skill Breakdown
                  </div>
                  <div className="text-xs text-slate-300 font-mono">
                    Problem Solving: <span className="text-amber-300">{evalReport.problemSolvingScore}%</span>
                  </div>
                  <div className="text-xs text-slate-300 font-mono">
                    Code Quality: <span className="text-amber-200">{evalReport.codeQualityScore}%</span>
                  </div>
                </div>
              </div>

              {/* Summary */}
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  Executive Summary
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {evalReport.summary}
                </p>
              </div>

              {/* Technical Communication */}
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <div className="text-xs font-bold text-amber-200 uppercase tracking-wider">
                  Technical Communication & Thought Process
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {evalReport.technicalCommunication}
                </p>
              </div>

              {/* Strengths & Areas to Improve */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-emerald-950/20 border border-emerald-900/40 rounded-xl space-y-2">
                  <div className="text-xs font-bold text-emerald-400 uppercase">Key Strengths</div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {evalReport.keyStrengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-amber-950/20 border border-amber-900/40 rounded-xl space-y-2">
                  <div className="text-xs font-bold text-amber-400 uppercase">Areas to Improve</div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {evalReport.areasToImprove.map((a, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-amber-400 font-bold">•</span>
                        <span>{a}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end gap-3">
              <button
                onClick={leaveInterview}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white rounded-lg transition"
              >
                Start New Interview
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
