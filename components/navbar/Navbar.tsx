'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { avatarFor } from '@/lib/avatar';
import { withReturn } from '@/lib/signInLink';
import {
  BarChart3,
  Bot,
  Brain,
  Building2,
  ChevronDown,
  Code2,
  Download,
  Github,
  LayoutDashboard,
  LogIn,
  LogOut,
  Sparkles,
  Target,
  Repeat2,
  SearchCode,
  ShieldCheck,
  Trophy,
  UserPlus,
  Menu,
  X,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  // Hold back the sign-in links until we know who is visiting, so signed-in users never see them flash.
  const signInVisibility = loading ? 'invisible' : '';
  const { theme, setTheme } = useTheme();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const githubUrl = 'https://github.com/Shashwat-Rastogi/CodeRev';

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsProfileMenuOpen(false);
    setIsMoreMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMobileMenuOpen && !isProfileMenuOpen && !isMoreMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsProfileMenuOpen(false);
        setIsMoreMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen, isProfileMenuOpen, isMoreMenuOpen]);

  useEffect(() => {
    if (!isProfileMenuOpen && !isMoreMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (isProfileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setIsProfileMenuOpen(false);
      }
      if (isMoreMenuOpen && moreMenuRef.current && !moreMenuRef.current.contains(target)) {
        setIsMoreMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isProfileMenuOpen, isMoreMenuOpen]);

  // Hide main navbar inside problem detail view if it uses full screen workspace layout
  if (pathname.startsWith('/problems/') && pathname !== '/problems') {
    return null;
  }

  const navLinks = [
    { label: 'Problems', href: '/problems', icon: <Code2 className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Revision Deck', href: '/revision', icon: <Brain className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> },
  ];

  const secondaryLinks = [
    { label: 'Defend Your Code', href: '/defend', icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" /> },
    { label: 'My Mistakes', href: '/mistakes', icon: <Repeat2 className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Catch the Bug', href: '/catch-the-bug', icon: <SearchCode className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Pattern Drill', href: '/pattern-drill', icon: <Target className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Visualizer', href: '/visualizer', icon: <Sparkles className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Company Prep', href: '/company', icon: <Building2 className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Contests', href: '/contests', icon: <Trophy className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Mock Interview', href: '/mock-interview', icon: <Bot className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Leaderboard', href: '/leaderboard', icon: <BarChart3 className="h-4 w-4" aria-hidden="true" /> },
  ];

  const profileLinks = [
    { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Leaderboard', href: '/leaderboard', icon: <BarChart3 className="h-4 w-4" aria-hidden="true" /> },
    ...(user?.role === 'ADMIN'
      ? [{ label: 'Admin', href: '/admin', icon: <Sparkles className="h-4 w-4" aria-hidden="true" /> }]
      : []),
  ];

  return (
    <nav className="liquid-navbar sticky top-0 z-50 flex h-14 items-center justify-between px-4 font-sans sm:px-6">
      {/* Left Brand Emblem & Nav Links */}
      <div className="flex min-w-0 items-center gap-4">
        {/* Glowing Logo Emblem */}
        <Link href="/" className="liquid-brand group flex items-center gap-2 text-white" aria-label="AlgoLamp home">
          <div className="liquid-brand-mark">
            <Code2 className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="text-[15px] font-medium leading-none">
            AlgoLamp<span className="liquid-brand-caret">_</span>
          </span>
        </Link>

        {/* Desktop Nav Links */}
        <div className="hidden lg:flex items-center gap-1.5">
          {navLinks.map((link) => {
            const isActive = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`liquid-nav-link flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'liquid-nav-link-active text-white'
                    : 'text-slate-300/80 hover:text-white'
                }`}
              >
                {link.icon}
                <span>{link.label}</span>
              </Link>
            );
          })}
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsMoreMenuOpen((open) => !open)}
              aria-expanded={isMoreMenuOpen}
              aria-haspopup="menu"
              className="liquid-nav-link flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300/80 hover:text-white transition"
            >
              <span>Practice Modes</span>
              <ChevronDown className={`h-3.5 w-3.5 transition ${isMoreMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            <AnimatePresence>
              {isMoreMenuOpen && (
                <motion.div
                  role="menu"
                  aria-label="Practice modes"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.12 }}
                  className="profile-menu absolute left-0 top-10 w-52 overflow-hidden rounded-lg border theme-border theme-card p-1.5 shadow-2xl"
                >
                  {secondaryLinks.map((link) => {
                    const isActive = pathname.startsWith(link.href);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        role="menuitem"
                        className={`profile-menu-link flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                          isActive ? 'bg-white/[0.08] text-white' : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        {link.icon}
                        <span>{link.label}</span>
                      </Link>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Right Controls: Auth Buttons / User Profile */}
      <div className="hidden md:flex items-center gap-3">
        {user ? (
          <div ref={profileMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsProfileMenuOpen((open) => !open)}
              aria-expanded={isProfileMenuOpen}
              aria-haspopup="menu"
              className="liquid-profile flex items-center gap-2 p-1.5 pr-2 transition"
            >
              <Image
                src={avatarFor(user.name)}
                alt={user.name}
                width={32}
                height={32}
                unoptimized
                className="h-8 w-8 shrink-0 rounded-md border border-white/10 bg-[#08080a] transition"
              />
              <span className="max-w-32 truncate text-sm font-medium text-slate-50">{user.name}</span>
              <ChevronDown className={`h-4 w-4 text-slate-400 transition ${isProfileMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            <AnimatePresence>
              {isProfileMenuOpen && (
                <motion.div
                  role="menu"
                  aria-label="Profile menu"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.12 }}
                  className="profile-menu absolute right-0 top-12 w-56 overflow-hidden rounded-lg border theme-border theme-card p-1.5 shadow-2xl"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 rounded-md border theme-border px-2.5 py-1.5">
                    <span className="text-xs font-medium theme-muted">Theme</span>
                    <div role="group" aria-label="UI Theme" className="inline-flex rounded-md border theme-border p-0.5 theme-page-bg">
                      <button
                        type="button"
                        onClick={() => setTheme('classic')}
                        aria-pressed={theme === 'classic'}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                          theme === 'classic' ? 'theme-btn-primary' : 'theme-muted hover:theme-text'
                        }`}
                      >
                        Classic
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme('amber')}
                        aria-pressed={theme === 'amber'}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                          theme === 'amber' ? 'theme-btn-primary' : 'theme-muted hover:theme-text'
                        }`}
                      >
                        Amber
                      </button>
                    </div>
                  </div>
                  {profileLinks.map((link) => {
                    const isActive = pathname.startsWith(link.href);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        role="menuitem"
                        className={`profile-menu-link flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition ${
                          isActive ? 'bg-white/[0.08] text-white' : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        {link.icon}
                        <span>{link.label}</span>
                      </Link>
                    );
                  })}
                  <Link
                    href="/app"
                    role="menuitem"
                    className="hide-in-app profile-menu-link flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Get the App</span>
                  </Link>
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    className="profile-menu-link flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <Github className="h-4 w-4" aria-hidden="true" />
                    <span>GitHub</span>
                  </a>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => logout()}
                    className="profile-menu-link flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium text-rose-200 transition hover:bg-rose-400/10 hover:text-rose-100"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div role="group" aria-label="UI Theme" className="inline-flex items-center rounded-lg border theme-border p-0.5 theme-card">
              <button
                type="button"
                onClick={() => setTheme('classic')}
                aria-pressed={theme === 'classic'}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  theme === 'classic' ? 'theme-btn-primary' : 'theme-muted hover:theme-text'
                }`}
              >
                Classic
              </button>
              <button
                type="button"
                onClick={() => setTheme('amber')}
                aria-pressed={theme === 'amber'}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  theme === 'amber' ? 'theme-btn-primary' : 'theme-muted hover:theme-text'
                }`}
              >
                Amber
              </button>
            </div>
            <Link
              href={withReturn('/login', pathname)}
              className={`liquid-action-button flex items-center gap-1.5 px-3 py-2 text-xs font-medium theme-text ${signInVisibility}`}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign In</span>
            </Link>
            <Link
              href={withReturn('/register', pathname)}
              className={`liquid-primary-button flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${signInVisibility}`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Sign Up</span>
            </Link>
          </div>
        )}
      </div>

      {/* Mobile Drawer Hamburger Button */}
      <div className="flex lg:hidden items-center gap-2">
        <button
          ref={menuButtonRef}
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          type="button"
          aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-navigation-menu"
          className="liquid-icon-button h-9 w-9"
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            id="mobile-navigation-menu"
            role="region"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="liquid-mobile-menu absolute left-0 top-14 z-50 w-full space-y-4 px-4 py-4 shadow-2xl lg:hidden"
          >
            <div className="space-y-1">
              {[...navLinks, ...secondaryLinks].map((link) => {
                const isActive = pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`liquid-mobile-link flex items-center gap-3 px-4 py-3 text-sm font-medium transition ${
                      isActive
                        ? 'liquid-mobile-link-active text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {link.icon}
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="mb-3 flex items-center justify-between rounded-lg border theme-border theme-card px-3 py-2">
                <span className="text-xs font-medium theme-muted">Theme</span>
                <div role="group" aria-label="Mobile UI Theme" className="inline-flex rounded-md border theme-border p-0.5 theme-page-bg">
                  <button
                    type="button"
                    onClick={() => setTheme('classic')}
                    aria-pressed={theme === 'classic'}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                      theme === 'classic' ? 'theme-btn-primary' : 'theme-muted'
                    }`}
                  >
                    Classic
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('amber')}
                    aria-pressed={theme === 'amber'}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                      theme === 'amber' ? 'theme-btn-primary' : 'theme-muted'
                    }`}
                  >
                    Amber
                  </button>
                </div>
              </div>
              <Link
                href="/app"
                onClick={() => setIsMobileMenuOpen(false)}
                className="hide-in-app liquid-mobile-link flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-300 transition hover:text-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Get the App</span>
              </Link>
              {user ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-3 px-3 py-2">
                    <Image
                      src={avatarFor(user.name)}
                      alt={user.name}
                      width={32}
                      height={32}
                      unoptimized
                      className="h-8 w-8 shrink-0 rounded-md border border-white/10 bg-slate-950"
                    />
                    <span className="truncate text-sm font-medium text-white">{user.name}</span>
                  </div>
                  {profileLinks.map((link) => {
                    const isActive = pathname.startsWith(link.href);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`liquid-mobile-link flex items-center gap-3 px-4 py-3 text-sm font-medium transition ${
                          isActive
                            ? 'liquid-mobile-link-active text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {link.icon}
                        <span>{link.label}</span>
                      </Link>
                    );
                  })}
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="liquid-mobile-link flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-300 transition hover:text-white"
                  >
                    <Github className="h-4 w-4" aria-hidden="true" />
                    <span>GitHub</span>
                  </a>
                  <button
                    onClick={() => {
                      logout();
                      setIsMobileMenuOpen(false);
                    }}
                    type="button"
                    className="liquid-mobile-link flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-rose-200 transition hover:text-rose-100"
                    >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : (
                <div className={`grid grid-cols-2 gap-3 ${signInVisibility}`}>
                  <Link
                    href={withReturn('/login', pathname)}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="liquid-action-button flex items-center justify-center gap-2 py-2.5 text-xs font-medium text-slate-100"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>Sign In</span>
                  </Link>
                  <Link
                    href={withReturn('/register', pathname)}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="liquid-primary-button flex items-center justify-center gap-2 py-2.5 text-xs font-medium"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Sign Up</span>
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
