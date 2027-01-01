import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, BookOpen } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Credits',
  description: 'The open source work AlgoLume builds on, and the licences it is used under.',
  alternates: { canonical: '/credits' },
};

const linkClass = 'text-amber-300 hover:text-amber-200 underline';

export default function CreditsPage() {
  return (
    <div className="min-h-screen bg-[#08080a] text-stone-100 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="space-y-4 border-b border-white/10 pb-6">
          <Link href="/" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-amber-300 transition">
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#111115] border border-white/10 text-amber-400 shrink-0">
              <BookOpen className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Credits</h1>
          </div>
        </div>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Problem editorials</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Most editorials and their solution code are adapted from{' '}
            <a href="https://github.com/doocs/leetcode" target="_blank" rel="noreferrer" className={linkClass}>doocs/leetcode</a>
            , made by the Doocs community and shared under the{' '}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className={linkClass}>
              Creative Commons Attribution-ShareAlike 4.0 International licence
            </a>
            .
          </p>
          <p className="text-sm text-slate-300 leading-relaxed">
            We shortened and reformatted them for this site. You may reuse our versions under the same
            licence. Doocs does not endorse AlgoLume.
          </p>
        </section>
      </div>
    </div>
  );
}
