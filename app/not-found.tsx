import Link from 'next/link';
import { Code2, Compass, Home, Trophy } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-[calc(100svh-56px)] bg-[#08080a] text-slate-100 flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-lg rounded-xl border border-white/10 bg-[#0f0f12] p-6 sm:p-8 text-center space-y-6 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-mono font-bold">
          <span>404</span>
          <span>NOT_FOUND</span>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Page Not Found
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            The route you requested does not exist or may have moved. Jump back into practice below.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-xs transition"
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <Link
            href="/problems"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#111115] hover:bg-[#17171b] text-slate-200 border border-white/10 font-semibold text-xs transition"
          >
            <Code2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Problems</span>
          </Link>
          <Link
            href="/contests"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#111115] hover:bg-[#17171b] text-slate-200 border border-white/10 font-semibold text-xs transition"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Contests</span>
          </Link>
          <Link
            href="/company"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#111115] hover:bg-[#17171b] text-slate-200 border border-white/10 font-semibold text-xs transition"
          >
            <Compass className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Companies</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
