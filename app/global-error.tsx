'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import * as Sentry from '@sentry/nextjs';
import { AlertCircle, Home, RefreshCw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()) {
      Sentry.captureException(error);
    }
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="bg-[#08080a] text-slate-100 min-h-screen antialiased flex items-center justify-center p-4 sm:p-6 font-sans">
        <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#0f0f12] p-6 sm:p-8 text-center space-y-5 shadow-2xl">
          <div className="inline-flex items-center justify-center p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400">
            <AlertCircle className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Something went wrong</h1>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed break-words">
              {error?.message || 'A critical error occurred while rendering the application.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-xs transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#111115] hover:bg-[#17171b] text-slate-200 border border-white/10 font-semibold text-xs transition"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back Home</span>
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
