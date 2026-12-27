'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  HelpCircle,
  Zap,
  Shield,
  Brain,
  Trophy,
  Code2,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface FaqItem {
  question: string;
  answer: string;
  visitorsOnly?: boolean;
}

const FAQS: FaqItem[] = [
  {
    question: 'How does code execution work?',
    answer:
      'Code runs inside an isolated sandbox with strict time and memory limits. Supported languages: Python, C++, JavaScript, Java, and Go. Your submissions never touch the application host.',
  },
  {
    question: 'How does the mistake-to-revision loop work?',
    answer:
      'Every failed submission is classified into Edge Case, Complexity, Wrong Pattern, or Implementation and saved to your Revision Deck with the failing test case. Solving it again later advances your spaced-repetition interval.',
  },
  {
    question: 'How does the contest rating system work?',
    answer:
      'Ratings follow an Elo algorithm (800–3500) that updates after each rated contest based on rank vs expected rank, problem scores, and solve time.',
  },
  {
    question: 'How do progressive hints work?',
    answer:
      'Hints unlock in 3 levels tailored to your current code: Level 1 gives high-level intuition, Level 2 suggests the data structure and pattern, and Level 3 outlines the step-by-step logic without spoiling the full solution.',
  },
  {
    question: 'Can I practice company-specific questions?',
    answer:
      'Yes. Company Prep includes curated problem lists for 8 tech companies — Google, Amazon, Microsoft, Meta, Apple, Netflix, Uber, and Flipkart. Filter each list by topic and difficulty.',
  },
  {
    question: 'Can I try a problem before signing up?',
    answer:
      'Yes. You can open any problem, write code in all 5 languages, and run sample test cases without an account. Sign in with GitHub or Google when you want to save submissions and track your Revision Deck.',
    visitorsOnly: true,
  },
];

const TRUST_STATS = [
  { icon: <Code2 className="w-5 h-5 text-amber-400" />, value: '623', label: 'DSA Problems', sub: 'Arrays to Dynamic Programming' },
  { icon: <Brain className="w-5 h-5 text-amber-300" />, value: '75', label: 'Visualizers', sub: 'Step-by-step algorithm scenes' },
  { icon: <Zap className="w-5 h-5 text-amber-400" />, value: '5', label: 'Languages', sub: 'Python · C++ · JS · Java · Go' },
  { icon: <Trophy className="w-5 h-5 text-amber-300" />, value: '8', label: 'Company Tracks', sub: 'Google, Meta, Amazon & more' },
  { icon: <BarChart3 className="w-5 h-5 text-amber-200" />, value: 'Elo', label: 'Rating System', sub: '800 – 3500 range' },
  { icon: <Shield className="w-5 h-5 text-slate-300" />, value: 'Sandbox', label: 'Isolated Runner', sub: 'Time & memory bounded' },
];

export const FaqAndTestimonials: React.FC = () => {
  const { user } = useAuth();
  const faqs = FAQS.filter((faq) => !(user && faq.visitorsOnly));
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleFaq = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section className="py-16 px-6 max-w-7xl mx-auto space-y-20">

      {/* Trust Stats Strip */}
      <div className="space-y-8">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-white/10 text-amber-300 text-xs font-semibold">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Platform at a Glance</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            What&apos;s Under the Hood
          </h2>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            A personal project built with modern tools, real code execution, and real data.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {TRUST_STATS.map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.07 }}
              whileHover={{ y: -3, scale: 1.02 }}
              className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 backdrop-blur-xl text-center flex flex-col items-center gap-2 shadow-lg hover:border-slate-700 transition-all duration-200"
            >
              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                {stat.icon}
              </div>
              <div className="text-xl font-black text-white">{stat.value}</div>
              <div className="text-xs font-bold text-slate-300 leading-tight">{stat.label}</div>
              <div className="text-[11px] text-slate-400 leading-tight">{stat.sub}</div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-slate-800/60" />

      {/* FAQ Accordion Section */}
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-white/10 text-amber-300 text-xs font-semibold">
            <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
            <span>FAQ</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Common Questions
          </h2>
          <p className="text-sm text-slate-400">
            How the platform works under the hood.
          </p>
        </div>

        <div className="space-y-2">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <motion.div
                key={faq.question}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className={`rounded-xl border transition-colors duration-200 overflow-hidden shadow-lg ${
                  isOpen
                    ? 'border-amber-400/30 bg-[#111115]'
                    : 'border-white/10 bg-[#0f0f12] hover:border-white/20'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${idx}`}
                  className="w-full px-6 py-4 flex items-center justify-between text-left"
                >
                  <span className="text-sm sm:text-base font-bold text-slate-100 pr-4">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 shrink-0 ${
                    isOpen ? 'rotate-180 text-amber-400' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      id={`faq-panel-${idx}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 pb-5 pt-1 text-sm text-slate-400 border-t border-slate-800/60 leading-relaxed">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Bottom CTA strip */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="rounded-lg border border-white/10 bg-[#0f0f12] p-8 sm:p-10 text-center"
      >
        <div className="text-3xl sm:text-4xl font-bold text-white mb-3">
          Your next solved problem starts here.
        </div>
        <p className="text-slate-400 text-sm mb-6 max-w-md mx-auto">
            Open the workspace and build a practice loop that remembers where you need work.
        </p>
        <Link
          href="/problems"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-amber-400 text-[#08080a] font-bold text-sm hover:bg-amber-300 transition-colors"
        >
          <Code2 className="w-4 h-4" />
          Open problems
        </Link>
      </motion.div>

    </section>
  );
};
