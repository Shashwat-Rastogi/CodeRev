import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText, ArrowLeft } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'Terms governing acceptable use, sandbox execution rules, AI guidance disclaimers, and account termination on AlgoLume.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#08080a] text-stone-100 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="space-y-4 border-b border-white/10 pb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-amber-300 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-[#111115] border border-white/10 text-amber-400 shrink-0">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Terms of Service
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Effective date: December 24, 2026
              </p>
            </div>
          </div>
        </div>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">1. Acceptable Use</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            AlgoLume is provided for data-structures practice, competitive programming contests, and
            technical interview preparation. You agree not to:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
            <li>Attempt unauthorized access to accounts, databases, or administrative endpoints.</li>
            <li>Bypass authentication, rate limits, or contest anti-cheat controls.</li>
            <li>
              Use automated scrapers or high-volume bots that degrade service availability for other
              users.
            </li>
            <li>Submit unlawful, abusive, or malicious content in rooms, profiles, or feedback.</li>
          </ul>
        </section>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">2. Sandbox Execution Constraints</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            All code execution requests run inside ephemeral, resource-bounded execution sandboxes.
            Submissions are strictly subject to per-problem CPU time limits, memory caps, and output
            size limits. Attempting to probe the host environment, spawn fork bombs, access restricted
            network resources, or intentionally exhaust sandbox capacity is prohibited and may result
            in immediate rate limiting or account suspension.
          </p>
        </section>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">3. AI Guidance Disclaimer</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Progressive hints, code reviews, system-design evaluations, and mock interview feedback are
            generated automatically by third-party language models. AI responses are educational aids
            only and are not guaranteed to be complete, bug-free, or authoritative for production or
            hiring decisions. You remain solely responsible for verifying any code or architectural
            guidance you rely upon.
          </p>
        </section>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">4. Account Termination</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            You may terminate your account at any time using our{' '}
            <Link href="/account-deletion" className="text-amber-300 hover:text-amber-200 underline">
              Account Deletion page
            </Link>
            . AlgoLume reserves the right to suspend or terminate accounts that violate these terms,
            abuse execution sandboxes, or compromise platform security. Questions regarding these terms
            can be directed through our{' '}
            <Link href="/contact" className="text-amber-300 hover:text-amber-200 underline">
              Contact page
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
