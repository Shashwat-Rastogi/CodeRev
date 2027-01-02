'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Download } from 'lucide-react';
import { installApp, useCanInstall, useIsInstalledApp } from './installPrompt';

export default function InstallPanel() {
  const canInstall = useCanInstall();
  const isApp = useIsInstalledApp();
  const [installed, setInstalled] = useState(false);

  if (isApp || installed) {
    return (
      <div role="status" className="flex items-center gap-3 rounded-lg border theme-border theme-card p-5 theme-text">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
        <p className="text-sm">
          {isApp ? 'You are using the AlgoLamp app.' : 'AlgoLamp is installed. Open it from your home screen or app list.'}{' '}
          <Link href="/problems" className="theme-accent-text underline underline-offset-4">Go to problems</Link>
        </p>
      </div>
    );
  }

  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={async () => setInstalled(await installApp())}
      className="inline-flex min-h-12 items-center gap-2 rounded-lg px-6 text-sm font-bold theme-btn-primary"
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      <span>Install AlgoLamp</span>
    </button>
  );
}
