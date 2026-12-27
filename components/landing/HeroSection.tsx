'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Code2,
  Building2,
  Zap,
  CheckCircle2,
  Braces,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export const HeroSection: React.FC = () => {
  const { user, loading } = useAuth();
  // Until we know who is visiting, keep the space but hide the wording, so signed-in users never see the visitor copy.
  const authCopyVisibility = loading ? 'invisible' : '';
  const stats = [
    {
      label: 'Curated Problems',
      value: '623',
      sub: 'Arrays to Dynamic Programming',
      icon: <Code2 className="w-5 h-5 theme-accent-text" />,
      color: 'theme-border',
    },
    {
      label: 'Company Tracks',
      value: '8',
      sub: 'Google, Meta, Amazon, Apple & more',
      icon: <Building2 className="w-5 h-5 text-violet-300" />,
      color: 'border-violet-300/25',
    },
    {
      label: 'Visual Walkthroughs',
      value: '75',
      sub: 'Step-by-step algorithm scenes',
      icon: <Zap className="w-5 h-5 text-emerald-300" />,
      color: 'border-emerald-300/25',
    },
    {
      label: 'Spaced Revision',
      value: '4-Type Loop',
      sub: 'Edge Case, Complexity, Pattern, Logic',
      icon: <Bot className="w-5 h-5 text-sky-300" />,
      color: 'border-sky-300/25',
    },
  ];

  return (
    <section className="relative pt-20 pb-16 px-4 sm:px-6 max-w-7xl mx-auto flex flex-col items-center text-center overflow-hidden">
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg theme-card border theme-border theme-muted text-xs font-semibold mb-8"
      >
        <Braces className="w-4 h-4 theme-accent-text" />
        <span className="theme-text">Mistake-Driven DSA & Interview Practice</span>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
      </motion.div>

      <motion.h1
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
        className="text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-tight theme-text max-w-5xl leading-[1.1]"
      >
        Don&apos;t just solve.{' '}
        <span className="theme-accent-text underline underline-offset-8">
          Stop repeating mistakes.
        </span>
      </motion.h1>

      <motion.p
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className={`mt-6 max-w-3xl text-base sm:text-xl theme-muted leading-relaxed font-normal ${authCopyVisibility}`}
      >
        {user ? 'Run code in 5 languages.' : 'Run code in 5 languages without signing up.'} Every failed submission diagnoses whether you missed an edge case, complexity bound, pattern, or implementation detail—and schedules a spaced-repetition retry.
      </motion.p>

      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className={`mt-8 flex flex-wrap items-center justify-center gap-4 ${authCopyVisibility}`}
      >
        <Link
          href={user ? '/problems' : '/problems/two-sum'}
          className="group relative inline-flex items-center gap-2.5 px-6 py-3 rounded-lg theme-btn-primary font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <span>{user ? 'Continue Practicing' : 'Try a Problem Free'}</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </motion.div>

      {/* Stats Ticker Cards */}
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.4 }}
        className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-6 w-full max-w-5xl"
      >
        {stats.map((item) => (
          <motion.div
            key={item.label}
            whileHover={{ y: -4, scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className={`rounded-lg theme-card border ${item.color} p-5 text-left flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="p-2 rounded-lg theme-page-bg border theme-border">{item.icon}</span>
              <CheckCircle2 className="w-4 h-4 theme-muted" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-semibold theme-text tracking-tight">{item.value}</div>
              <div className="text-xs font-bold theme-text mt-1">{item.label}</div>
              <div className="text-[11px] theme-muted mt-0.5">{item.sub}</div>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
};
