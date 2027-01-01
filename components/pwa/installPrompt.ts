'use client';

import { useSyncExternalStore } from 'react';
import { INSTALL_EVENT } from './captureInstallPrompt';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    __algolampInstall?: InstallPromptEvent | null;
  }
}

function subscribeToPrompt(onChange: () => void) {
  window.addEventListener(INSTALL_EVENT, onChange);
  return () => window.removeEventListener(INSTALL_EVENT, onChange);
}

export function useCanInstall(): boolean {
  return useSyncExternalStore(subscribeToPrompt, () => Boolean(window.__algolampInstall), () => false);
}

export async function installApp(): Promise<boolean> {
  const prompt = window.__algolampInstall;
  if (!prompt) return false;
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  // The browser accepts each offer only once.
  window.__algolampInstall = null;
  window.dispatchEvent(new Event(INSTALL_EVENT));
  return outcome === 'accepted';
}

const STANDALONE = '(display-mode: standalone)';

function subscribeToDisplayMode(onChange: () => void) {
  const query = window.matchMedia(STANDALONE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** True when the page is open in the installed app instead of a browser tab. */
export function useIsInstalledApp(): boolean {
  return useSyncExternalStore(subscribeToDisplayMode, () => window.matchMedia(STANDALONE).matches, () => false);
}
