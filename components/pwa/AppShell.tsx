'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Brain, Code2, LayoutDashboard, Sparkles, Trophy } from 'lucide-react';

const TABS = [
  { label: 'Problems', href: '/problems', Icon: Code2 },
  { label: 'Visualizer', href: '/visualizer', Icon: Sparkles },
  { label: 'Revision', href: '/revision', Icon: Brain },
  { label: 'Contests', href: '/contests', Icon: Trophy },
  { label: 'Dashboard', href: '/dashboard', Icon: LayoutDashboard },
];

/** Full-screen pages where a tab bar would cover the editor or invite a stray tap mid-contest. */
function isWorkspace(pathname: string) {
  return /^\/(problems|contests|defend)\/./.test(pathname) || pathname.startsWith('/mobile');
}

/** Registers the offline screen, and shows bottom tabs in the installed app on phones (see .app-tab-bar). */
export default function AppShell() {
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);

  if (isWorkspace(pathname)) return null;

  return (
    <nav aria-label="App tabs" className="app-tab-bar">
      {TABS.map(({ label, href, Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              active ? 'theme-accent-text' : 'theme-muted'
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
