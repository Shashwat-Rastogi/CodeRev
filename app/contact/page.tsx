import type { Metadata } from 'next';
import Link from 'next/link';
import { LifeBuoy, ArrowLeft, ExternalLink, ShieldCheck, FileText, Trash2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Contact & Support',
  description:
    'Get help with AlgoLume, report bugs on GitHub Issues, or access privacy, terms, and account deletion resources.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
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
              <LifeBuoy className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Contact and Support
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Reach the AlgoLume team for bug reports, account help, and policy questions
              </p>
            </div>
          </div>
        </div>

        <section className="space-y-4 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Support Channels</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            For platform bugs, feature questions, or problem statement corrections, open an issue on the
            official AlgoLume repository. For security vulnerabilities or account-specific requests,
            please avoid posting passwords, tokens, or private personal data in public issues.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <a
              href="https://github.com/Shashwat-Rastogi/CodeRev/issues"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] text-sm font-semibold transition"
            >
              <span>Report an Issue on GitHub</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <Link
              href="/account-deletion"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#08080a] border border-white/15 hover:border-amber-400/50 text-slate-200 text-sm font-medium transition"
            >
              <Trash2 className="w-4 h-4 text-red-400" aria-hidden="true" />
              <span>Account Deletion Request</span>
            </Link>
          </div>
        </section>

        <section className="space-y-4 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Legal and Account Resources</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href="/privacy"
              className="p-4 rounded-lg bg-[#08080a] border border-white/10 hover:border-amber-400/40 transition space-y-1.5"
            >
              <div className="flex items-center gap-2 text-white font-medium text-sm">
                <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Privacy Policy</span>
              </div>
              <p className="text-xs text-slate-400">
                Data collection, third-party processors, and cookies.
              </p>
            </Link>

            <Link
              href="/terms"
              className="p-4 rounded-lg bg-[#08080a] border border-white/10 hover:border-amber-400/40 transition space-y-1.5"
            >
              <div className="flex items-center gap-2 text-white font-medium text-sm">
                <FileText className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Terms of Service</span>
              </div>
              <p className="text-xs text-slate-400">
                Acceptable use, sandbox rules, and AI disclaimers.
              </p>
            </Link>

            <Link
              href="/account-deletion"
              className="p-4 rounded-lg bg-[#08080a] border border-white/10 hover:border-amber-400/40 transition space-y-1.5"
            >
              <div className="flex items-center gap-2 text-white font-medium text-sm">
                <Trash2 className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                <span>Account Deletion</span>
              </div>
              <p className="text-xs text-slate-400">
                Self-service account removal and retention policy.
              </p>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
