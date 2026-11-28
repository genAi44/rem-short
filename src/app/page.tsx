'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Shuffle,
  ArrowRight,
  Clapperboard,
  Palette,
  PenLine,
  LayoutList,
  Code2,
  Mic,
  AudioWaveform,
  Scissors,
  ShieldCheck,
  Trash2,
  Film,
  Loader2,
  ChevronRight,
  CirclePlay,
  TriangleAlert,
  FileVideo,
} from 'lucide-react';
import { TopBar } from '@/components/TopBar';
import { GradientButton, Card, Badge, Spinner } from '@/components/ui';
import type { ProjectSummary } from '@/types';
import { formatDuration, timeAgo, truncate } from '@/lib/utils';

const EXAMPLE_TITLES = [
  'The Octopus That Edits Its Own RNA',
  'Why GPS Clocks Tick Faster in Orbit',
  'The 6,000-Year-Old Algorithm in Your Pocket',
  'How Roman Concrete Heals Its Own Cracks',
  'The Fish That Survives Ocean Pressure',
  'What One Hour of Sleep Deprivation Does',
  'The Map of Antarctica Is a Lie',
  'Why Lighthouses Blink in Morse Code',
];

const PIPELINE = [
  { icon: Palette, name: 'Creative Director', line: 'Angle, mood, palette & hook strategy from your title alone' },
  { icon: PenLine, name: 'Script Writer', line: 'Word-budgeted narration — hook in 3 seconds, CTA at the end' },
  { icon: LayoutList, name: 'Scene Director', line: 'Storyboards every beat — pacing, variety, transitions' },
  { icon: Code2, name: 'Remotion Code Generator', line: 'Writes the actual React scene code — typography, SVG, particles' },
  { icon: Mic, name: 'Voice Director', line: 'ElevenLabs or Kokoro neural narration, timed to the frame' },
  { icon: AudioWaveform, name: 'Sound Designer', line: 'Procedural cinematic score + synthesized whooshes & chimes' },
  { icon: Scissors, name: 'Video Editor', line: 'TransitionSeries assembly — wipes, fades, word-level captions' },
  { icon: ShieldCheck, name: 'Quality Control', line: 'Contrast, pacing, timing & retention checks before you render' },
];

export default function DashboardPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const exampleIndex = useRef(0);

  const refresh = useCallback(() => {
    fetch('/api/projects')
      .then((r) => r.json())
      .then((d) => setProjects(d.projects ?? []))
      .catch(() => setProjects([]));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const cycleExample = () => {
    exampleIndex.current = (exampleIndex.current + 1) % EXAMPLE_TITLES.length;
    setTitle(EXAMPLE_TITLES[exampleIndex.current]);
    inputRef.current?.focus();
  };

  const generate = async () => {
    const clean = title.trim();
    if (clean.length < 3 || generating) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Generation failed to start');
      router.push(`/studio/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setGenerating(false);
    }
  };

  const deleteProject = async (id: string, ev: React.MouseEvent) => {
    ev.stopPropagation();
    setDeleting(id);
    try {
      await fetch(`/api/projects/${id}`, { method: 'DELETE' });
      setProjects((prev) => prev?.filter((p) => p.id !== id) ?? null);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="min-h-screen bg-void bg-studio-grid bg-[size:44px_44px]">
      <TopBar />

      {/* ================= HERO ================= */}
      <section className="relative overflow-hidden">
        {/* decorative glow orbs */}
        <div aria-hidden className="pointer-events-none absolute -left-40 top-24 h-96 w-96 animate-float-slow rounded-full bg-violet-600/25 blur-[130px]" />
        <div aria-hidden className="pointer-events-none absolute -right-40 top-64 h-96 w-96 animate-float-slow rounded-full bg-cyan-500/20 blur-[130px]" style={{ animationDelay: '-3.5s' }} />

        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:pb-24 lg:pt-16">
          {/* Left: copy + input */}
          <div className="flex flex-col justify-center lg:col-span-7">
            <div className="mb-5 inline-flex w-fit items-center gap-2.5 rounded-full border border-violet-400/25 bg-violet-500/10 py-1.5 pl-2 pr-4">
              <span className="h-2 w-2 animate-pulse-dot rounded-full bg-emerald-400" />
              <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-violet-300">8-agent pipeline · code-only visuals</span>
            </div>

            <h1 className="text-[13.5vw] font-black leading-[0.95] tracking-[-0.045em] text-white sm:text-7xl xl:text-[84px]">
              One title in.
              <br />
              <span className="bg-gradient-to-r from-[#a78bfa] via-[#818cf8] to-[#22d3ee] bg-clip-text text-transparent">
                A finished Short out.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-balance text-[15px] leading-relaxed text-white/60 sm:text-lg">
              REM//SHORT runs your title through eight specialized AI agents — script, storyboard,
              hand-written <span className="text-white/90">Remotion scene code</span>, neural voice, procedural
              music &amp; SFX, edit and QC — then renders a cinematic{' '}
              <span className="text-white/90">1080×1920 MP4</span>. No stock footage. No AI images. Every frame
              generated by code.
            </p>

            {/* Generate panel */}
            <Card className="mt-8 border-white/[0.09] bg-panel2/80 p-5 shadow-glow/20">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="title" className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/45">
                  Video title
                </label>
                <span className="font-mono text-[10px] text-white/30">{title.length}/220</span>
              </div>
              <div className="relative">
                <input
                  id="title"
                  ref={inputRef}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && generate()}
                  placeholder="e.g. The Octopus That Edits Its Own RNA"
                  maxLength={220}
                  autoFocus
                  className="h-16 w-full rounded-2xl border border-white/[0.1] bg-white/[0.045] pl-5 pr-14 text-lg font-semibold text-white placeholder:text-white/25 focus:border-violet-400/60 focus:outline-none focus:ring-4 focus:ring-violet-500/15"
                />
                <button
                  onClick={cycleExample}
                  title="Surprise me"
                  aria-label="Insert a random example title"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-2.5 text-white/40 transition-colors hover:bg-white/5 hover:text-cyan-300"
                >
                  <Shuffle size={19} />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {EXAMPLE_TITLES.slice(0, 3).map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setTitle(ex)}
                    className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10.5px] font-medium text-white/45 transition-colors hover:border-cyan-400/40 hover:text-cyan-300"
                  >
                    {truncate(ex, 44)}
                  </button>
                ))}
              </div>
              <GradientButton onClick={generate} disabled={generating || title.trim().length < 3} className="mt-4 w-full">
                {generating ? (
                  <>
                    <Spinner className="h-5 w-5" /> Launching the pipeline…
                  </>
                ) : (
                  <>
                    <Sparkles size={19} strokeWidth={2.4} /> Generate Short <ArrowRight size={18} strokeWidth={2.6} />
                  </>
                )}
              </GradientButton>
              {error && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-[12px] leading-snug text-rose-300">
                  <TriangleAlert size={15} className="mt-0.5 shrink-0" /> {error}
                </div>
              )}
              <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-white/30">
                1080×1920 · 30fps · H.264 · karaoke captions · ~60s end-to-end
              </p>
            </Card>
          </div>

          {/* Right: animated phone mock */}
          <div className="relative flex items-center justify-center lg:col-span-5">
            <PhoneMock />
          </div>
        </div>
      </section>

      {/* ================= STATS ================= */}
      <section className="border-y border-white/[0.06] bg-black/30">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-white/[0.06] px-4 sm:grid-cols-4 sm:px-6">
          {[
            ['16', 'procedural scene types'],
            ['8', 'specialized AI agents'],
            ['0', 'stock assets or image models'],
            ['1080×1920', 'rendered MP4 out'],
          ].map(([n, label]) => (
            <div key={label} className="flex flex-col items-center gap-1 py-6 text-center">
              <span className="text-2xl font-black tracking-tight text-white sm:text-3xl">{n}</span>
              <span className="max-w-[150px] text-[9.5px] font-semibold uppercase leading-tight tracking-[0.14em] text-white/38">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ================= PIPELINE ================= */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.26em] text-cyan-300/80">
              <Clapperboard size={13} /> The pipeline
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white sm:text-4xl">Eight agents. One take.</h2>
          </div>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-white/30 md:block">every scene written as real Remotion code</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE.map((agent, i) => (
            <div
              key={agent.name}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-panel p-4 transition-all duration-200 hover:border-violet-400/30 hover:bg-panel2"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/12 text-violet-300 transition-colors group-hover:text-cyan-300">
                  <agent.icon size={19} strokeWidth={2} />
                </div>
                <span className="font-mono text-[11px] font-bold text-white/22">0{i + 1}</span>
              </div>
              <div className="text-[13px] font-extrabold tracking-tight text-white/90">{agent.name}</div>
              <p className="mt-1 text-[10.5px] leading-snug text-white/42">{agent.line}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ================= RECENT PROJECTS ================= */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-black tracking-tight text-white/90 sm:text-2xl">Your Shorts</h2>
          <button onClick={refresh} className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/35 transition-colors hover:text-cyan-300">
            Refresh
          </button>
        </div>

        {projects === null ? (
          <div className="flex h-40 items-center justify-center"><Spinner className="h-6 w-6 text-white/30" /></div>
        ) : projects.length === 0 ? (
          <button
            onClick={() => inputRef.current?.focus()}
            className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.12] text-white/35 transition-colors hover:border-violet-400/40 hover:text-white/60"
          >
            <Film size={26} strokeWidth={1.6} />
            <span className="text-sm font-semibold">No Shorts yet — your first one takes about a minute.</span>
          </button>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} onOpen={() => router.push(`/studio/${p.id}`)} onDelete={deleteProject} deleting={deleting === p.id} />
            ))}
          </div>
        )}
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-white/[0.06] py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-[10px] font-medium uppercase tracking-[0.2em] text-white/28 sm:flex-row sm:px-6">
          <span>REM//SHORT — code-only AI video studio</span>
          <span>OpenAI · Claude · Gemini · OpenRouter · Offline Demo</span>
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Recent project card — code-drawn cover, no thumbnails needed        */
/* ------------------------------------------------------------------ */

function ProjectCard({
  project,
  onOpen,
  onDelete,
  deleting,
}: {
  project: ProjectSummary;
  onOpen: () => void;
  onDelete: (id: string, ev: React.MouseEvent) => void;
  deleting: boolean;
}) {
  const statusTone =
    project.status === 'ready' ? 'mint' : project.status === 'failed' ? 'rose' : 'amber';
  const words = project.headlineWords.length ? project.headlineWords : ['REM', 'SHORT'];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/[0.08] bg-panel text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-400/35 hover:shadow-glow"
    >
      {/* cover */}
      <div
        className="relative flex h-44 flex-col items-center justify-center gap-0.5 overflow-hidden"
        style={{ background: 'radial-gradient(120% 130% at 50% 0%, #1b1040 0%, #0b1026 70%)' }}
      >
        <div className="pointer-events-none absolute h-40 w-40 rounded-full" style={{ background: `radial-gradient(circle, ${project.accent}33 0%, transparent 70%)`, top: -30 }} />
        {words.slice(0, 3).map((w, i) => (
          <span
            key={i}
            className="text-[27px] font-black uppercase leading-[0.95] tracking-tight"
            style={{ color: i === 1 ? project.accent : '#f8fafc', textShadow: '0 4px 22px rgba(0,0,0,0.6)' }}
          >
            {w}
          </span>
        ))}
        <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 backdrop-blur-[2px] transition-opacity duration-200 group-hover:opacity-100">
          <CirclePlay size={44} strokeWidth={1.6} className="text-white" />
        </div>
        <button
          onClick={(e) => onDelete(project.id, e)}
          aria-label="Delete project"
          className="absolute right-2.5 top-2.5 rounded-lg border border-white/10 bg-black/45 p-2 text-white/55 opacity-0 backdrop-blur transition-all hover:border-rose-400/40 hover:text-rose-300 focus:opacity-100 group-hover:opacity-100"
        >
          {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
        </button>
        {project.renderStatus === 'done' && (
          <Badge tone="mint" className="absolute left-2.5 top-2.5 border-emerald-300/30 bg-emerald-500/20 text-emerald-200">
            <FileVideo size={11} /> MP4
          </Badge>
        )}
      </div>
      {/* meta */}
      <div className="space-y-2 p-4">
        <h3 className="line-clamp-2 min-h-[2.35em] text-[13px] font-bold leading-snug text-white/88">{project.title}</h3>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge tone={statusTone as 'mint' | 'rose' | 'amber'}>
              {project.status === 'ready' ? 'Ready' : project.status === 'failed' ? 'Failed' : 'Working'}
            </Badge>
            <span className="font-mono text-[10px] text-white/32">{project.sceneCount} sc · {formatDuration(project.durationSec)}</span>
          </div>
          <span className="text-[10px] font-medium text-white/30">{timeAgo(project.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Animated code-drawn phone mock — pure React/CSS, mirrors a scene    */
/* ------------------------------------------------------------------ */

function PhoneMock() {
  return (
    <div className="relative w-[290px] sm:w-[320px]">
      {/* glow */}
      <div aria-hidden className="absolute inset-0 -m-10 rounded-[64px] bg-gradient-to-br from-violet-600/35 via-indigo-600/20 to-cyan-400/30 blur-3xl" />
      <div className="relative overflow-hidden rounded-[44px] border border-white/[0.14] bg-[#070b1f] shadow-[0_40px_120px_rgba(0,0,0,0.65)] ring-8 ring-black/60">
        {/* status bar */}
        <div className="flex items-center justify-between px-6 pt-4 text-[10px] font-bold text-white/70">
          <span>9:41</span>
          <div className="h-5 w-24 rounded-full bg-black" />
          <div className="flex items-center gap-1">
            <div className="h-2.5 w-4 rounded-[3px] border border-white/60 p-[1.5px]"><div className="h-full w-3/4 rounded-[1.5px] bg-emerald-400" /></div>
          </div>
        </div>
        {/* scene content */}
        <div className="relative flex h-[430px] flex-col items-center justify-center overflow-hidden sm:h-[470px]">
          {/* aurora orbs */}
          <div className="absolute left-1/2 top-16 h-56 w-56 -translate-x-1/2 rounded-full bg-violet-600/40 blur-3xl" />
          <div className="absolute bottom-24 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-cyan-400/25 blur-3xl" />
          {/* stars */}
          {[
            [18, 60], [72, 44], [84, 120], [28, 150], [52, 26], [64, 190], [14, 210], [88, 280], [36, 258], [70, 330],
          ].map(([x, y], i) => (
            <div key={i} className="absolute h-[2.5px] w-[2.5px] rounded-full bg-white" style={{ left: `${x}%`, top: y, opacity: 0.5 + (i % 4) * 0.14 }} />
          ))}
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="relative text-center"
          >
            <div className="mb-3 text-[9px] font-black uppercase tracking-[0.5em] text-cyan-300">Deep dive</div>
            {['OCTOPUS', 'EDITS', 'ITS RNA'].map((word, i) => (
              <motion.div
                key={word}
                initial={{ opacity: 0, y: 44 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 170, damping: 15, delay: 0.3 + i * 0.22 }}
                className="text-[44px] font-black leading-[0.95] tracking-tight sm:text-[48px]"
                style={{ color: i === 1 ? '#22d3ee' : '#f8fafc', textShadow: i === 1 ? '0 0 30px rgba(34,211,238,0.5)' : 'none' }}
              >
                {word}
              </motion.div>
            ))}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.7, delay: 0.9 }}
              className="mx-auto mt-4 h-[3px] w-40 origin-center rounded-full bg-gradient-to-r from-transparent via-cyan-300 to-transparent"
            />
          </motion.div>
          {/* caption pill */}
          <div className="absolute bottom-6 flex gap-1.5 rounded-xl border border-white/10 bg-black/55 px-3 py-2 backdrop-blur-md">
            {['AN', 'OCTOPUS', 'REWRITES', 'ITS', 'OWN', 'RNA'].map((w, i) => (
              <motion.span
                key={i}
                animate={{ color: ['#f8fafc', '#22d3ee', '#f8fafc'], opacity: [0.55, 1, 0.55] }}
                transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.18, repeatDelay: 0.6 }}
                className="text-[11px] font-black tracking-wide"
              >
                {w}
              </motion.span>
            ))}
          </div>
        </div>
        {/* caption bar bottom */}
        <div className="flex items-center justify-between border-t border-white/[0.07] px-6 py-3">
          <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/40">REM//SHORT</span>
          <div className="flex gap-1">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-1 w-4 rounded-full bg-white/15" style={i < 3 ? { background: '#7c6cff' } : undefined} />
            ))}
          </div>
        </div>
      </div>
      {/* floating badge */}
      <motion.div
        animate={{ y: [0, -12, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-6 top-24 rounded-2xl border border-white/12 bg-[#12121f]/95 px-4 py-3 shadow-glow backdrop-blur"
      >
        <div className="flex items-center gap-2">
          <Code2 size={15} className="text-cyan-300" />
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.14em] text-white/85">scene.tsx</div>
            <div className="text-[9px] font-medium text-white/40">written by AI, compiled by Remotion</div>
          </div>
        </div>
      </motion.div>
      <motion.div
        animate={{ y: [0, 11, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
        className="absolute -left-8 top-56 rounded-2xl border border-white/12 bg-[#12121f]/95 px-4 py-3 shadow-glowCyan backdrop-blur"
      >
        <div className="flex items-center gap-2">
          <AudioWaveform size={15} className="text-violet-300" />
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.14em] text-white/85">narration.wav</div>
            <div className="text-[9px] font-medium text-white/40">neural voice · word-timed</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
