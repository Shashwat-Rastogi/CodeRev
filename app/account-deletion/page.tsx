'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  Trash2,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Mail,
} from 'lucide-react';

export default function AccountDeletionPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (confirmation !== 'DELETE') {
      setError('Please type DELETE in uppercase to confirm account deletion.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ confirmation }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to delete account. Please try again.');
        return;
      }

      setDeleted(true);
      setConfirmation('');
      await refreshUser();
    } catch {
      setError('Network error while deleting your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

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
            <div className="p-2 rounded-lg bg-[#111115] border border-red-500/30 text-red-400 shrink-0">
              <Trash2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Account Deletion
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Permanently remove your AlgoLume account and associated personal data
              </p>
            </div>
          </div>
        </div>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">What Gets Deleted and Retention</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Deleting your account immediately and permanently removes the following records from our
            primary database inside a single transaction:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
            <li>Your user profile (name, email address, Google link, and password hash).</li>
            <li>All code submissions, progress statistics, streaks, and spaced-repetition revision cards.</li>
            <li>Contest registrations, rating history, and pending email verification codes.</li>
            <li>
              Battle room participations (if you were the sole participant, the room is deleted; if
              other participants remain and you were host, host ownership transfers to the next
              participant).
            </li>
          </ul>
          <p className="text-xs text-slate-400 leading-relaxed pt-1">
            Automated encrypted database backups expire on a rolling 30-day schedule, and sanitized
            operational error logs expire per monitoring retention limits. Once completed, account
            deletion cannot be undone.
          </p>
        </section>

        <section className="space-y-4 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Self-Service Account Deletion</h2>

          {deleted ? (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2 text-sm">
                <p className="text-emerald-200 font-medium">
                  Your account and associated records have been permanently deleted.
                </p>
                <p className="text-slate-300 text-xs">
                  Your session cookie has been cleared. You may return to the{' '}
                  <Link href="/" className="text-amber-300 hover:text-amber-200 underline">
                    home page
                  </Link>{' '}
                  at any time.
                </p>
              </div>
            </div>
          ) : authLoading ? (
            <div className="flex items-center gap-2 text-sm text-slate-400 py-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" aria-hidden="true" />
              <span>Checking your session...</span>
            </div>
          ) : user ? (
            <form onSubmit={handleDelete} className="space-y-4">
              <div className="rounded-lg border border-red-500/30 bg-red-950/20 p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs sm:text-sm text-slate-300 space-y-1 min-w-0">
                  <p className="text-white font-medium break-words">
                    Signed in as {user.name} ({user.email})
                  </p>
                  <p>
                    This action is irreversible and permanently erases your submissions, progress, and
                    ratings.
                  </p>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs sm:text-sm text-red-200"
                >
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="delete-confirmation"
                  className="block text-xs sm:text-sm font-medium text-slate-200"
                >
                  Type <span className="font-mono text-red-300">DELETE</span> to confirm
                </label>
                <input
                  id="delete-confirmation"
                  type="text"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  placeholder="DELETE"
                  autoComplete="off"
                  className="w-full bg-[#08080a] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-400 transition"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || confirmation !== 'DELETE'}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition w-full sm:w-auto"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Deleting Account...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Permanently Delete My Account</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-300 leading-relaxed">
                Sign in to delete your account immediately using the self-service form.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/login?next=/account-deletion"
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] text-sm font-semibold transition"
                >
                  Sign In to Delete Account
                </Link>
              </div>
            </div>
          )}
        </section>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <div className="flex items-center gap-2 text-white font-semibold text-base">
            <Mail className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <h2>Unable to Sign In?</h2>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            If you no longer have access to your account or email inbox, submit a deletion request via
            our{' '}
            <Link href="/contact" className="text-amber-300 hover:text-amber-200 underline">
              Contact and Support page
            </Link>{' '}
            or open a request referencing your registered account email so we can verify ownership and
            process deletion manually.
          </p>
        </section>
      </div>
    </div>
  );
}
