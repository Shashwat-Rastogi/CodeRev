import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'How AlgoLume collects, processes, and protects your account information, code submissions, cookies, and telemetry.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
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
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Privacy Policy
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Effective date: December 24, 2026
              </p>
            </div>
          </div>
        </div>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">1. Account Data We Collect</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            When you create or sign into an AlgoLume account, we store the profile fields needed to
            authenticate you and personalize your workspace:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
            <li>
              <span className="text-white font-medium">Profile identifiers:</span> your display name (
              <code className="text-amber-300 text-xs">User.name</code>), email address (
              <code className="text-amber-300 text-xs">email</code>), and optional Google OAuth subject
              identifier (<code className="text-amber-300 text-xs">googleId</code>) if you sign in with
              Google.
            </li>
            <li>
              <span className="text-white font-medium">Credentials and OTP records:</span> salted PBKDF2
              password hashes and short-lived HMAC-hashed email verification records used for signup,
              OTP login, and password resets.
            </li>
            <li>
              <span className="text-white font-medium">Progress and contest records:</span> solved
              problem counts, streaks, spaced-repetition revision cards, battle room participation,
              contest registrations, and rating history.
            </li>
          </ul>
        </section>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">2. Submitted Code and Telemetry</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Code you run or submit is persisted alongside execution metadata such as language, verdict,
            runtime, memory usage, and failing sample diagnostics so you can review past attempts and
            build revision cards. We also record operational diagnostics (request errors, latency, and
            rate-limiting counters) to maintain platform stability and prevent abuse. Avoid placing
            sensitive personal data or secrets inside source code submissions.
          </p>
        </section>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">3. Third-Party Processors</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            AlgoLume relies on specialized infrastructure and service providers strictly to operate core
            features:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
            <li>
              <span className="text-white font-medium">Code Execution Sandbox:</span> executes user-submitted code in
              isolated sandboxes and returns stdout, stderr, compilation output, and resource usage.
            </li>
            <li>
              <span className="text-white font-medium">Resend:</span> delivers transactional one-time
              verification and password-reset emails to your registered email address.
            </li>
            <li>
              <span className="text-white font-medium">AI providers:</span> generate progressive hints,
              code reviews, system-design feedback, and mock interview evaluations from your prompt and
              code context when you invoke AI assistance.
            </li>
            <li>
              <span className="text-white font-medium">Sentry:</span> captures application exceptions and
              performance traces with PII collection disabled by default so we can diagnose crashes.
            </li>
            <li>
              <span className="text-white font-medium">Vercel Web Analytics:</span> counts page views and visitors, with
              the page address, referring site, approximate location, browser, and device type. It does not use cookies.
            </li>
          </ul>
        </section>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">4. Session Cookies</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            AlgoLume sets a single HTTP-only authentication cookie containing a signed
            session token with a 7-day expiration. It is marked <code className="text-xs">HttpOnly</code>{' '}
            and <code className="text-xs">SameSite=Lax</code> (plus <code className="text-xs">Secure</code>{' '}
            in production) and is used exclusively to keep you signed in. We do not use third-party
            advertising or cross-site tracking cookies.
          </p>
        </section>

        <section className="space-y-3 bg-[#111115] border border-white/10 rounded-xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">5. Your Rights and Controls</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            You may access your profile and submission history from your dashboard, sign out at any time
            to clear your session cookie, or permanently delete your account and associated records.
            Visit the{' '}
            <Link href="/account-deletion" className="text-amber-300 hover:text-amber-200 underline">
              Account Deletion page
            </Link>{' '}
            for self-service deletion, or reach out via our{' '}
            <Link href="/contact" className="text-amber-300 hover:text-amber-200 underline">
              Contact page
            </Link>{' '}
            for privacy inquiries.
          </p>
        </section>
      </div>
    </div>
  );
}
