'use client';

import React from 'react';
import { cn } from '@/lib/utils';

/* Minimal shadcn-style primitives, hand-rolled to keep the dependency surface small. */

export function Button({
  className,
  variant = 'default',
  size = 'md',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'ghost' | 'outline' | 'danger' | 'cyan';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}) {
  const variants = {
    default:
      'bg-white/10 hover:bg-white/15 text-white border border-white/10',
    ghost: 'hover:bg-white/8 text-white/75 hover:text-white border border-transparent',
    outline: 'border border-white/14 hover:border-white/25 text-white/90 hover:bg-white/5',
    danger: 'border border-rose-400/25 text-rose-300 hover:bg-rose-500/10',
    cyan: 'bg-cyan-400/90 hover:bg-cyan-300 text-[#04121a] font-bold border border-cyan-300/40',
  } as const;
  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm rounded-xl gap-2',
    lg: 'h-12 px-6 text-[15px] rounded-xl gap-2',
    icon: 'h-9 w-9 justify-center rounded-lg',
  } as const;
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-150 disabled:opacity-45 disabled:pointer-events-none select-none',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

export function GradientButton({
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        'group relative overflow-hidden inline-flex items-center justify-center gap-2 h-14 px-8 rounded-2xl text-[16px] font-extrabold tracking-tight text-[#0a0618]',
        'bg-gradient-to-r from-[#8b7cff] via-[#6d5df6] to-[#22d3ee] shadow-glow transition-transform duration-150 hover:scale-[1.025] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 w-24 animate-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent"
      />
      <span className="relative inline-flex items-center gap-2">{children}</span>
    </button>
  );
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-white/[0.08] bg-panel/90 backdrop-blur-sm shadow-[0_18px_60px_rgba(0,0,0,0.45)]',
        className,
      )}
      {...props}
    />
  );
}

export function Badge({
  className,
  tone = 'default',
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: 'default' | 'accent' | 'mint' | 'amber' | 'rose' | 'cyan' | 'outline';
}) {
  const tones = {
    default: 'bg-white/8 text-white/75 border-white/10',
    accent: 'bg-violet-500/15 text-violet-300 border-violet-400/25',
    mint: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/25',
    amber: 'bg-amber-400/10 text-amber-300 border-amber-400/25',
    rose: 'bg-rose-400/10 text-rose-300 border-rose-400/25',
    cyan: 'bg-cyan-400/10 text-cyan-300 border-cyan-400/25',
    outline: 'bg-transparent text-white/55 border-white/12',
  } as const;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em]',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-11 w-full rounded-xl border border-white/[0.09] bg-white/[0.04] px-4 text-sm text-white placeholder:text-white/30 transition-colors focus:border-violet-400/50 focus:bg-white/[0.06] focus:outline-none',
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-11 w-full appearance-none rounded-xl border border-white/[0.09] bg-white/[0.04] px-4 text-sm text-white transition-colors focus:border-violet-400/50 focus:outline-none [&>option]:bg-panel2',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-xl border border-white/[0.09] bg-white/[0.04] px-4 py-3 text-sm leading-relaxed text-white placeholder:text-white/30 transition-colors focus:border-violet-400/50 focus:outline-none resize-y',
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('text-[10px] font-bold uppercase tracking-[0.18em] text-white/45', className)}
      {...props}
    />
  );
}

export function ProgressBar({ value, className, accent = '#7c6cff' }: { value: number; className?: string; accent?: string }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-white/[0.07]', className)}>
      <div
        className="h-full rounded-full transition-[width] duration-300 ease-out"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: `linear-gradient(90deg, ${accent}, #22d3ee)`, boxShadow: `0 0 16px ${accent}88` }}
      />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.6" />
      <path d="M21.5 12a9.5 9.5 0 0 0-9.5-9.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
