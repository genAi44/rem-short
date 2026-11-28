import React from 'react';
import Link from 'next/link';
import { Settings } from 'lucide-react';

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${className ?? ''}`}>
      <svg width="34" height="34" viewBox="0 0 64 64" className="transition-transform duration-300 group-hover:rotate-6">
        <rect width="64" height="64" rx="15" fill="#0d0d17" />
        <polygon points="32,7 55,20.5 55,43.5 32,57 9,43.5 9,20.5" fill="none" stroke="#7c6cff" strokeWidth="3.6" strokeLinejoin="round" />
        <polygon points="27.5,23.5 43.5,32 27.5,40.5" fill="#22d3ee" />
      </svg>
      <span className="text-[17px] font-black tracking-[0.08em] text-white">
        REM<span className="text-violet-400">//</span>SHORT
        <span className="ml-2 hidden rounded-md border border-cyan-400/30 bg-cyan-400/10 px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase tracking-[0.22em] text-cyan-300 sm:inline-block">
          AI
        </span>
      </span>
    </Link>
  );
}

export function TopBar() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-void/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1.5 sm:gap-3">
          <a
            href="https://www.remotion.dev/docs/"
            target="_blank"
            rel="noreferrer"
            className="hidden rounded-lg px-3 py-2 text-[13px] font-medium text-white/55 transition-colors hover:text-white md:block"
          >
            Remotion docs
          </a>
          <Link
            href="/settings"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 text-[13px] font-semibold text-white/85 transition-all hover:border-violet-400/40 hover:text-white"
          >
            <Settings size={16} strokeWidth={2.2} />
            <span className="hidden sm:inline">Settings</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
