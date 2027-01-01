'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Lock } from 'lucide-react';
import { safeLocalPath } from '@/lib/safePath';
import { useAuth } from '@/context/AuthContext';
import { PasswordStrengthMeter } from '@/components/ui/PasswordStrengthMeter';

export function LinkAccountForm({ email, providerName }: { email: string; providerName: string }) {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [replacing, setReplacing] = useState(false);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch('/api/auth/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(replacing ? { newPassword: password } : { password }),
      });
      if (response.ok) {
        await refreshUser();
        router.push(safeLocalPath(new URLSearchParams(window.location.search).get('next'), '/dashboard'));
        return;
      }
      const data = await response.json().catch(() => null);
      setError(data?.error || 'Sign-in failed. Please try again.');
    } catch {
      setError('Could not reach the server. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <form onSubmit={submit} className="w-full max-w-md bg-slate-900/80 border border-slate-800 rounded-lg p-5 sm:p-8 shadow-2xl space-y-5">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-black text-white tracking-tight">Connect {providerName}</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            <span className="text-slate-200 break-all">{email}</span> already has an AlgoLamp account with a password.{' '}
            {replacing
              ? 'Choose a new password. Your progress stays, and other devices are signed out.'
              : `Enter it once to connect ${providerName}. Your password keeps working.`}
          </p>
        </div>

        {error && (
          <div role="alert" className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-400 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="link-password" className="text-xs font-semibold text-slate-300">
            {replacing ? 'New password' : 'AlgoLamp password'}
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="link-password"
              key={replacing ? 'new' : 'current'}
              type="password"
              required
              autoFocus
              minLength={replacing ? 8 : undefined}
              maxLength={128}
              autoComplete={replacing ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full bg-[#08080a] border border-white/10 rounded-lg pl-10 pr-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-400 font-medium transition"
            />
          </div>
          {replacing && <PasswordStrengthMeter password={password} />}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#08080a] font-bold text-sm transition disabled:opacity-50"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{replacing ? 'Save and sign in' : 'Connect and sign in'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setReplacing(!replacing);
            setPassword('');
            setError(null);
          }}
          className="w-full text-xs font-semibold text-amber-300 hover:text-amber-200 transition"
        >
          {replacing ? 'I know my current password' : "I don't know this password"}
        </button>
      </form>
    </div>
  );
}
