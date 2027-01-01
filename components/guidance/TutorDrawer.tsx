'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Bot, X, Send, Sparkles, User, Loader2, Zap } from 'lucide-react';
import { ProblemMarkdown } from '@/components/ui/ProblemMarkdown';
import { TEACHING_STYLE_STORAGE_KEY, getTeachingStyle } from '@/lib/teachingStyles';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface TutorDrawerProps {
  isOpen: boolean;
  onToggle: () => void;
  variant?: 'fixed' | 'side-panel';
  problemId?: string;
  problemTitle: string;
  problemStatement?: string;
  userCode: string;
  language: string;
  width?: number;
}

const QUICK_PROMPTS = [
  'Explain this error or issue',
  'How to optimize time complexity?',
  'What edge cases am I missing?',
  'Give me a hint without giving solution',
];

function TutorAvatar({ avatar, name, size = 28 }: { avatar: string; name: string; size?: number }) {
  return (
    <div
      className="rounded-lg bg-slate-950/80 border border-white/10 overflow-hidden flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      {avatar ? (
        <Image
          src={avatar}
          alt=""
          width={size}
          height={size}
          loading="eager"
          className="h-full w-full object-cover"
          aria-hidden="true"
        />
      ) : (
        <Bot className="w-4 h-4" aria-label={name} />
      )}
    </div>
  );
}

export const TutorDrawer: React.FC<TutorDrawerProps> = ({
  isOpen,
  onToggle,
  problemId,
  problemTitle,
  problemStatement = '',
  userCode,
  language,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onToggle]);

  // Read personality from localStorage
  const personality = getTeachingStyle(
    typeof window !== 'undefined' ? localStorage.getItem(TEACHING_STYLE_STORAGE_KEY) : null
  );

  // Set welcome message based on personality
  useEffect(() => {
    setMessages([
      {
        role: 'assistant',
        content: `Hello! I'm your ${personality.name} (${personality.title}). How can I help you tackle "${problemTitle}" today? ${personality.tagline}`,
      },
    ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemTitle]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const sendMessage = async (customText?: string) => {
    const textToSend = customText || input;
    if (!textToSend || !textToSend.trim() || isLoading) return;

    const newMessages: Message[] = [...messages, { role: 'user', content: textToSend }];
    setMessages(newMessages);
    if (!customText) setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/ai/tutor', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemId,
          problemTitle,
          problemStatement,
          userCode,
          language,
          messages: newMessages,
          personality: personality.id,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [...prev, { role: 'assistant', content: data.reply || data.message }]);
      } else {
        const errData = await res.json().catch(() => null);
        const errorText =
          errData?.error ||
          (res.status === 401
            ? 'Sign in to use the AI tutor.'
            : 'Sorry, I had trouble reaching the tutor service. Please try asking again!');
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: errorText,
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
            content: "Network error connecting to the tutor service. Please check your connection.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Toggle Button when Modal is Closed */}
      {!isOpen && (
        <button
          type="button"
          aria-label="Open DSA tutor"
          onClick={onToggle}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-2.5 theme-btn-primary font-bold rounded-lg shadow-2xl transition-all hover:scale-105"
        >
          <Sparkles className="w-4 h-4 fill-current" />
          <span className="text-xs tracking-wide font-sans">DSA Tutor</span>
        </button>
      )}

      {/* Pop-up Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          role="dialog"
          aria-modal="true"
          aria-label="DSA Tutor"
          onClick={onToggle}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl h-[80vh] max-h-[680px] rounded-xl border theme-border theme-card shadow-2xl flex flex-col overflow-hidden font-sans"
          >
            {/* Header */}
            <div className="p-4 theme-page-bg border-b theme-border flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <TutorAvatar avatar={personality.avatar} name={personality.name} size={36} />
                <div>
                  <h3 className="text-sm font-bold theme-text flex items-center gap-1.5">
                    {personality.name} Tutor
                    <span className="px-2 py-0.5 text-[9px] uppercase font-bold rounded theme-accent-badge">
                      AI Coach
                    </span>
                  </h3>
                  <p className="text-[11px] theme-muted">Guiding step-by-step problem solving</p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close DSA tutor"
                onClick={onToggle}
                className="p-1.5 rounded-lg theme-muted hover:theme-text hover:bg-white/5 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Prompt Chips */}
            <div className="p-3 theme-card border-b theme-border flex items-center gap-2 overflow-x-auto shrink-0">
              {QUICK_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => sendMessage(prompt)}
                  disabled={isLoading}
                  className="whitespace-nowrap px-2.5 py-1 text-[11px] font-medium rounded-lg theme-btn-secondary transition flex items-center gap-1 shrink-0"
                >
                  <Zap className="w-3 h-3 theme-accent-text" />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>

            {/* Messages Feed */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 text-xs">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="h-7 w-7 h-fit shrink-0">
                    <TutorAvatar avatar={personality.avatar} name={personality.name} size={28} />
                  </div>
                )}

                <div
                  className={`p-3.5 rounded-2xl max-w-[82%] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-amber-400 text-[#08080a] font-medium rounded-tr-none shadow-md'
                      : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none min-w-0 break-words shadow'
                  }`}
                >
                  {msg.role === 'assistant'
                    ? <ProblemMarkdown content={msg.content} size="compact" className="space-y-2 text-xs" />
                    : msg.content}
                </div>

                {msg.role === 'user' && (
                  <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 h-fit shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3 justify-start items-center text-slate-400 text-xs">
                <div className="h-7 w-7">
                  <TutorAvatar avatar={personality.avatar} name={personality.name} size={28} />
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-none flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                  <span>Thinking & analyzing code logic...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <div className="p-3 theme-page-bg border-t theme-border shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                aria-label="Ask the DSA tutor a question"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask the DSA tutor a question..."
                className="flex-1 theme-card border theme-border rounded-lg px-3.5 py-2.5 text-xs theme-text placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-400 font-sans"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                aria-label="Send question to DSA tutor"
                className="p-2.5 theme-btn-primary font-bold rounded-lg transition disabled:opacity-50"
              >
                <Send className="w-4 h-4 fill-current" />
              </button>
            </form>
          </div>
          </div>
        </div>
      )}
    </>
  );
};

export default TutorDrawer;
