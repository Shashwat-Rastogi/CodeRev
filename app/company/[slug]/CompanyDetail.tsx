'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { CompanyDetailData, CompanyProblemItem } from '@/lib/companyDetail';
import { ChevronLeft, Search, ExternalLink } from 'lucide-react';

export default function CompanyDetail({ data }: { data: CompanyDetailData }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [difficulty, setDifficulty] = useState<'ALL' | CompanyProblemItem['difficulty']>('ALL');

  const filteredProblems = data.problems.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.difficulty.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.topicTags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch && (difficulty === 'ALL' || p.difficulty === difficulty);
  });

  const getDiffBadge = (diff: string) => {
    switch (diff.toUpperCase()) {
      case 'EASY':
        return <span className="font-bold text-emerald-400">Easy</span>;
      case 'MEDIUM':
        return <span className="font-bold text-amber-400">Medium</span>;
      case 'HARD':
        return <span className="font-bold text-rose-400">Hard</span>;
      default:
        return <span className="font-bold text-slate-400">{diff}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-[#08080a] text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Navigation & Company Header */}
      <div className="bg-[#0f0f12] border border-white/10 rounded-xl p-6 shadow-xl space-y-3">
        <Link href="/company" className="text-xs text-amber-400 flex items-center gap-1 hover:underline">
          <ChevronLeft className="w-4 h-4" />
          Back to Tech Companies Directory
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <span className="text-4xl p-3 rounded-lg bg-[#08080a] border border-white/10 shrink-0 flex items-center justify-center">
              <Image src={data.company.logo} alt={`${data.company.name} logo`} width={44} height={44} unoptimized className="w-11 h-11 object-contain" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight break-words">
                {data.company.name} Interview Questions
              </h1>
              <p className="text-xs text-slate-400 mt-1 max-w-xl">{data.company.description}</p>
            </div>
          </div>

          <div className="bg-[#08080a] border border-white/10 rounded-lg p-3 text-center shrink-0 min-w-[140px]">
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
              Curated Problems
            </span>
            <div className="text-2xl font-extrabold text-amber-400 mt-0.5">
              {data.company.problemCount}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search company interview questions"
            placeholder="Search questions by title or topic..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#111115] border border-white/10 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 text-[11px]">Difficulty:</span>
          {(['ALL', 'EASY', 'MEDIUM', 'HARD'] as const).map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={difficulty === level}
              onClick={() => setDifficulty(level)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                difficulty === level
                  ? 'bg-amber-400 text-[#08080a]'
                  : 'bg-[#111115] border border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              {level.charAt(0) + level.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Problem Table */}
      <div className="bg-[#0f0f12] border border-white/10 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#08080a] text-slate-400 uppercase tracking-wider text-[11px] border-b border-white/10">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Title & Topics</th>
                <th className="py-3.5 px-4 font-semibold text-center">Difficulty</th>
                <th className="py-3.5 px-4 font-semibold text-center">Acceptance</th>
                <th className="py-3.5 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredProblems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 px-4 text-center text-slate-400 text-xs">
                    No questions match your current search or difficulty filter.
                  </td>
                </tr>
              ) : (
                filteredProblems.map((prob) => (
                <tr key={prob.id} className="hover:bg-slate-800/40 transition-colors group">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-white group-hover:text-amber-300 transition-colors">
                      {prob.title}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {prob.topicTags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-1.5 py-0.5 rounded text-[10px] bg-[#08080a] text-slate-400 border border-white/10"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-center">{getDiffBadge(prob.difficulty)}</td>

                  <td className="py-3.5 px-4 text-center text-slate-400 font-mono">
                    {prob.acceptanceRate === null ? 'No attempts' : `${prob.acceptanceRate}%`}
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <Link
                      href={`/problems/${prob.slug}`}
                      className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold rounded-lg text-xs transition-colors inline-flex items-center gap-1"
                    >
                      <span>Solve</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
