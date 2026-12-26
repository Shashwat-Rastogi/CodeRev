'use client';

import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface FocusModeToggleProps {
  enabled: boolean;
  onToggle: () => void;
}

export function FocusModeToggle({ enabled, onToggle }: FocusModeToggleProps) {
  const Icon = enabled ? EyeOff : Eye;
  return (
    <button
      type="button"
      aria-pressed={enabled}
      onClick={onToggle}
      title={enabled ? 'Difficulty and topics are hidden. Click to show them.' : 'Hide difficulty and topics, like a real interview'}
      className={`shrink-0 inline-flex items-center gap-1.5 self-start rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
        enabled ? 'theme-accent-badge' : 'theme-btn-secondary'
      }`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Focus mode</span>
    </button>
  );
}
