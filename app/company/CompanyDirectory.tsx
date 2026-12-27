'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import type { CompanySummary } from '@/lib/companyDirectory';
import { ArrowRight, Search, Network } from 'lucide-react';

export default function CompanyDirectory({ companies }: { companies: CompanySummary[] }) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCompanies = companies.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen theme-page-bg theme-text p-4 sm:p-6 lg:p-8 space-y-7 max-w-7xl mx-auto font-sans"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b theme-border pb-5">
        <div>
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-md theme-card theme-accent-text border theme-border">
              <Network className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold theme-text tracking-tight">
              Top Tech Company Interview Prep
            </h1>
          </div>
          <p className="text-xs sm:text-sm theme-muted mt-2 sm:ml-11">
            Curated coding question banks tagged by company, topic, difficulty, and interview frequency
          </p>
        </div>

      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 theme-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          aria-label="Filter companies"
          placeholder="Filter by company name or domain..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full theme-card border theme-border rounded-lg pl-10 pr-4 py-2.5 text-xs theme-text placeholder-slate-500 focus:outline-none font-medium transition"
        />
      </div>

      {filteredCompanies.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#0f0f12] p-8 text-center space-y-2">
          <h2 className="text-base font-bold text-white">No Companies Found</h2>
          <p className="text-xs text-slate-400">
            No companies match your search filter. Try clearing your query.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredCompanies.map((comp, idx) => (
            <motion.div
              key={comp.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              whileHover={{ y: -4 }}
            >
              <Link
                href={`/company/${comp.slug}`}
                className="group bg-[#0f0f12] hover:bg-[#151519] p-5 transition-colors flex flex-col justify-between h-full min-h-[220px]"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="p-2.5 rounded-md bg-[#08080a] border border-white/10 shrink-0 flex items-center justify-center">
                      <Image src={comp.logo || '/companies/google.svg'} alt={`${comp.name} logo`} width={28} height={28} unoptimized className="w-7 h-7 object-contain" />
                    </span>
                    <span className="px-2 py-1 rounded-md text-[10px] font-mono text-amber-300 border border-amber-400/20">
                      {comp.problemCount !== null ? `${comp.problemCount} Problems` : 'Count unavailable'}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white group-hover:text-amber-300 transition-colors">
                    {comp.name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                    {comp.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-xs font-bold text-amber-400 group-hover:translate-x-1 transition-transform">
                  <span>View Question Bank</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
