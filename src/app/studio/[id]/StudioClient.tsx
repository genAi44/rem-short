'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  Clapperboard,
  Download,
  Loader2,
  Mic,
  Wand2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  TriangleAlert,
  PartyPopper,
  FileText,
  Layers,
  ScrollText,
  Braces,
  Check,
  BadgeCheck,
  Film,
  Trash2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { Logo } from '@/components/TopBar';
import { Badge, Button, Card, GradientButton, ProgressBar, Spinner } from '@/components/ui';
import { FPS, TRANSITION_FRAMES, SCENE_KIND_LABEL } from '@/lib/constants';
import { cn, formatDuration, truncate } from '@/lib/utils';
import type { Project } from '@/types';
import { ShortVideo } from '@/remotion/ShortVideo';
import { ScenePreview } from '@/remotion/ScenePreview';

// Player touches browser APIs — load it client-side only
const Player = dynamic(() => import('@remotion/player').then((m) => m.Player), { ssr: false });

type Tab = 'scenes' | 'script' | 'log' | 'source';

export default function StudioClient({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('scenes');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [narrationDrafts, setNarrationDrafts] = useState<Record<string, string>>({});
  const [savedNarration, setSavedNarration] = useState<Record<string, string>>({});
  const [savingScript, setSavingScript] = useState(false);
  const [scriptSavedAt, setScriptSavedAt] = useState<number | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, { cache: 'no-store' });
      if (res.status === 404) {
        setLoadError('Project not found — it may have been deleted.');
        return;
      }
      const data = await res.json();
      setProject(data.project);
    } catch {
      /* transient network blip — next poll retries */
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
    const interval = setInterval(fetchProject, 1400);
    return () => clearInterval(interval);
  }, [fetchProject]);

  // Keep local script drafts in sync with freshly fetched project (only for untouched fields)
  useEffect(() => {
    if (!project) return;
    setNarrationDrafts((prev) => {
      const next = { ...prev };
      for (const scene of project.scenes) {
        if (next[scene.id] === undefined) next[scene.id] = scene.narration;
      }
      return next;
    });
    setSavedNarration((prev) => {
      const next = { ...prev };
      for (const scene of project.scenes) next[scene.id] = scene.narration;
      return next;
    });
  }, [project]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [project?.events.length]);

  const durationFrames = useMemo(() => {
    if (!project) return 0;
    const sum = project.scenes.reduce((acc, s) => acc + Math.max(1, s.durationInFrames), 0);
    return Math.max(FPS, sum - Math.max(0, project.scenes.length - 1) * TRANSITION_FRAMES);
  }, [project]);

  const durationSec = durationFrames / FPS;

  const isPipelineRunning = project?.status === 'queued' || project?.status === 'running';
  const scriptDirty = useMemo(
    () => (project?.scenes ?? []).some((s) => narrationDrafts[s.id] !== undefined && narrationDrafts[s.id] !== savedNarration[s.id]),
    [project, narrationDrafts, savedNarration],
  );

  const renderMp4 = async () => {
    if (busyAction) return;
    setBusyAction('render');
    try {
      await fetch(`/api/projects/${projectId}/render`, { method: 'POST' });
      await fetchProject();
    } finally {
      setBusyAction(null);
    }
  };

  const regenScene = async (sceneId: string) => {
    setBusyAction(`scene:${sceneId}`);
    try {
      await fetch(`/api/projects/${projectId}/regenerate-scene`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sceneId }),
      });
      await fetchProject();
    } finally {
      setBusyAction(null);
    }
  };

  const regenVoice = async (sceneId?: string) => {
    setBusyAction(sceneId ? `voice:${sceneId}` : 'voice:all');
    try {
      await fetch(`/api/projects/${projectId}/regenerate-voice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sceneId ? { sceneId } : {}),
      });
      await fetchProject();
    } finally {
      setBusyAction(null);
    }
  };

  const retryPipeline = async () => {
    setBusyAction('retry');
    try {
      await fetch(`/api/projects/${projectId}/retry`, { method: 'POST' });
      await fetchProject();
    } finally {
      setBusyAction(null);
    }
  };

  const saveScript = async () => {
    if (!project) return;
    setSavingScript(true);
    try {
      for (const scene of project.scenes) {
        const draft = narrationDrafts[scene.id];
        if (draft !== undefined && draft !== savedNarration[scene.id]) {
          await fetch(`/api/projects/${projectId}/script`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sceneId: scene.id, narration: draft }),
          });
        }
      }
      setScriptSavedAt(Date.now());
      setTimeout(() => setScriptSavedAt(null), 2000);
      await fetchProject();
    } finally {
      setSavingScript(false);
    }
  };

  const deleteProject = async () => {
    setBusyAction('delete');
    await fetch(`/api/projects/${projectId}`, { method: 'DELETE' });
    router.push('/');
  };

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-void text-white">
        <AlertCircle size={40} className="text-rose-400" />
        <p className="text-white/60">{loadError}</p>
        <Button onClick={() => router.push('/')} variant="outline"><ArrowLeft size={16} /> Back to studio</Button>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-void">
        <Spinner className="h-8 w-8 text-violet-300" />
      </div>
    );
  }

  const render = project.render;
  const assetBaseUrl = `/api/media/${project.id}`;
  const latestStatus = [...project.events].reverse().find((e) => e.status === 'running');

  return (
    <div className="min-h-screen bg-void">
      {/* ================= STUDIO HEADER ================= */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-void/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1720px] items-center gap-3 px-4 sm:px-6">
          <button onClick={() => router.push('/')} className="rounded-lg p-2 text-white/50 transition-colors hover:bg-white/5 hover:text-white" aria-label="Back">
            <ArrowLeft size={19} />
          </button>
          <Logo className="hidden sm:flex" />
          <div className="mx-1 h-6 w-px bg-white/10" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[13px] font-bold leading-tight text-white/90 sm:text-sm">{project.title}</h1>
            <div className="mt-0.5 flex items-center gap-2">
              {project.status === 'ready' && <Badge tone="mint"><span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-emerald-400" />Ready</Badge>}
              {project.status === 'failed' && <Badge tone="rose"><TriangleAlert size={11} />Failed</Badge>}
              {isPipelineRunning && <Badge tone="amber"><span className="h-1.5 w-1.5 animate-pulse-amber rounded-full bg-amber-400" />Agents working…</Badge>}
              {project.scenes.length > 0 && <span className="font-mono text-[9.5px] text-white/32">{project.scenes.length} scenes · {formatDuration(durationSec)} · 30fps</span>}
            </div>
          </div>
          <button onClick={deleteProject} className="rounded-lg p-2 text-white/35 transition-colors hover:bg-rose-500/10 hover:text-rose-300" aria-label="Delete project" title="Delete project">
            {busyAction === 'delete' ? <Spinner className="h-[18px] w-[18px]" /> : <Trash2 size={18} />}
          </button>
          <Button onClick={() => regenVoice(undefined)} disabled={isPipelineRunning || !!busyAction} variant="ghost" size="md" title="Re-synthesize every voiceover and re-time scenes">
            {busyAction === 'voice:all' ? <Spinner className="h-4 w-4" /> : <Mic size={16} />}
            <span className="hidden md:inline">Re-voice all</span>
          </Button>
          {render.status === 'done' ? (
            <>
              <Button onClick={renderMp4} disabled={busyAction === 'render'} variant="ghost" size="md" title="Render again">
                {busyAction === 'render' ? <Spinner className="h-4 w-4" /> : <RefreshCw size={16} />}
              </Button>
              <a href={`/api/projects/${project.id}/download`} download>
                <Button variant="cyan" size="md" className="shadow-glowCyan"><Download size={17} strokeWidth={2.5} /> Download MP4</Button>
              </a>
            </>
          ) : render.status === 'rendering' ? (
            <div className="flex h-11 w-40 items-center overflow-hidden rounded-xl border border-violet-400/40 bg-violet-500/15 sm:w-52">
              <div className="flex h-full items-center justify-center gap-2 px-3 font-mono text-[12px] font-bold text-violet-200 transition-all" style={{ width: `${Math.max(18, render.progress)}%`, background: 'linear-gradient(90deg, rgba(124,108,255,0.45), rgba(34,211,238,0.4))' }}>
                {Math.round(render.progress)}%
              </div>
              <span className="flex-1 text-center font-mono text-[10px] uppercase tracking-widest text-violet-200/70">Rendering</span>
            </div>
          ) : (
            <GradientButton onClick={renderMp4} disabled={isPipelineRunning || !!busyAction || project.status !== 'ready'} className="h-11 px-5 text-sm">
              {busyAction === 'render' ? <Spinner className="h-4 w-4" /> : <Clapperboard size={17} />}
              <span className="hidden sm:inline">Render MP4</span>
            </GradientButton>
          )}
        </div>
        {/* pipeline progress strip */}
        {isPipelineRunning && (
          <div className="relative h-[3px] overflow-hidden bg-white/[0.06]">
            <div className="animate-indeterminate bg-gradient-to-r from-violet-400 via-indigo-400 to-cyan-300" />
          </div>
        )}
      </header>

      <main className="mx-auto grid max-w-[1720px] grid-cols-12 gap-5 p-4 sm:p-6">
        {/* ================= LEFT — PREVIEW ================= */}
        <section className="col-span-12 flex flex-col gap-4 lg:col-span-4">
          <Card className="relative overflow-hidden p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">
                <Film size={13} className="text-violet-300" /> Program output
              </div>
              <span className="font-mono text-[9.5px] uppercase tracking-widest text-white/28">1080×1920 · 30fps</span>
            </div>
            <div className="relative mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-white/[0.1] bg-black shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
              {project.scenes.length > 0 ? (
        <Player
          key={`${project.id}-${project.revision}`}
          component={ShortVideo as unknown as React.ComponentType<Record<string, unknown>>}
          inputProps={{ project, assetBaseUrl } as unknown as Record<string, unknown>}
                  durationInFrames={durationFrames}
                  fps={FPS}
                  compositionWidth={1080}
                  compositionHeight={1920}
                  style={{ width: '100%', aspectRatio: '1080 / 1920' }}
                  controls
                  autoPlay
                  loop
                  acknowledgeRemotionLicense
                />
              ) : (
                <PipelineSkeleton latest={latestStatus?.message} />
              )}
            </div>
            {/* status ribbon */}
            {project.status === 'failed' && (
              <div className="mt-3 rounded-2xl border border-rose-400/25 bg-rose-500/10 p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-rose-300"><TriangleAlert size={14} /> Pipeline failed</div>
                <p className="mt-1.5 text-[12px] leading-snug text-rose-200/85">{project.error}</p>
                <Button onClick={retryPipeline} disabled={busyAction === 'retry'} variant="danger" size="sm" className="mt-3">
                  {busyAction === 'retry' ? <Spinner className="h-3.5 w-3.5" /> : <RotateCcw size={13} />} Retry pipeline
                </Button>
              </div>
            )}
            {render.status === 'done' && (
              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                <PartyPopper size={20} className="shrink-0 text-emerald-300" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-300">MP4 ready</div>
                  <p className="text-[11.5px] text-emerald-100/70">1080×1920 H.264 · upload straight to YouTube.</p>
                </div>
                <a href={`/api/projects/${project.id}/download`} download className="ml-auto shrink-0">
                  <Button size="sm" variant="cyan"><Download size={14} /> MP4</Button>
                </a>
              </div>
            )}
            {render.status === 'failed' && (
              <div className="mt-3 rounded-2xl border border-rose-400/25 bg-rose-500/10 p-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-rose-300">Render failed</div>
                <p className="mt-1 text-[11px] leading-snug text-rose-200/80">{render.error}</p>
                <Button onClick={renderMp4} variant="danger" size="sm" className="mt-2"><RotateCcw size={13} /> Try again</Button>
              </div>
            )}
          </Card>

          {/* warnings */}
          {project.warnings.length > 0 && (
            <Card className="border-amber-400/20 bg-amber-400/[0.05] p-4">
              <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300/90"><TriangleAlert size={13} /> QC notes · {project.warnings.length}</div>
              <ul className="max-h-36 space-y-1.5 overflow-y-auto text-[10.5px] leading-snug text-amber-100/70">
                {project.warnings.slice(0, 8).map((w, i) => <li key={i}>• {w}</li>)}
              </ul>
            </Card>
          )}
        </section>

        {/* ================= RIGHT — TABS ================= */}
        <section className="col-span-12 lg:col-span-8">
          <div className="mb-3 flex items-center gap-1 border-b border-white/[0.07]">
            {([
              { id: 'scenes', label: `Scenes · ${project.scenes.length}`, icon: Layers },
              { id: 'script', label: 'Script & Captions', icon: FileText },
              { id: 'log', label: 'Agent Log', icon: ScrollText },
              { id: 'source', label: 'Source & JSON', icon: Braces },
            ] as Array<{ id: Tab; label: string; icon: React.ElementType }>).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'relative flex items-center gap-2 rounded-t-xl px-3 py-3 text-[11px] font-bold uppercase tracking-[0.14em] transition-colors sm:px-5',
                  tab === t.id ? 'text-white' : 'text-white/38 hover:text-white/70',
                )}
              >
                <t.icon size={14} />
                <span className="hidden sm:inline">{t.label}</span>
                {tab === t.id && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-violet-400 to-cyan-300" />}
              </button>
            ))}
          </div>

          {tab === 'scenes' && (
            <div className="space-y-3">
              {project.scenes.length === 0 && (
                <Card className="flex h-48 items-center justify-center text-sm text-white/35">Scenes will appear here as the code generator writes them…</Card>
              )}
              {project.scenes.map((scene, i) => (
                <SceneRow
                  key={scene.id}
                  scene={scene}
                  index={i}
                  busyScene={busyAction === `scene:${scene.id}`}
                  busyVoice={busyAction === `voice:${scene.id}`}
                  disabled={isPipelineRunning || !!busyAction}
                  onRegen={() => regenScene(scene.id)}
                  onRevoice={() => regenVoice(scene.id)}
                />
              ))}
            </div>
          )}

          {tab === 'script' && (
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-white/90">Narration script</h3>
                  <p className="mt-0.5 text-[10.5px] text-white/38">Edits update captions on the next render. To re-time audio, hit “Re-voice” on a scene.</p>
                </div>
                <Button onClick={saveScript} disabled={!scriptDirty || savingScript} variant="cyan" size="sm">
                  {savingScript ? <Spinner className="h-3.5 w-3.5" /> : scriptSavedAt ? <Check size={14} strokeWidth={3} /> : null}
                  {savingScript ? 'Saving…' : scriptSavedAt ? 'Saved' : 'Save edits'}
                </Button>
              </div>
              <div className="space-y-4">
                {project.scenes.map((scene, i) => {
                  const draft = narrationDrafts[scene.id] ?? scene.narration;
                  const words = draft.trim().split(/\s+/).filter(Boolean).length;
                  return (
                    <div key={scene.id} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-violet-300/80">Scene {String(i + 1).padStart(2, '0')} · {SCENE_KIND_LABEL[scene.kind]}</span>
                        <span className="font-mono text-[9.5px] text-white/30">{words}w · {(scene.durationInFrames / FPS).toFixed(1)}s</span>
                      </div>
                      <textarea
                        value={draft}
                        onChange={(e) => setNarrationDrafts((prev) => ({ ...prev, [scene.id]: e.target.value }))}
                        rows={Math.max(2, Math.ceil(draft.length / 110))}
                        className="w-full resize-y rounded-lg border border-transparent bg-transparent px-1 py-1 text-[13px] leading-relaxed text-white/85 outline-none transition-colors focus:border-violet-400/40 focus:bg-white/[0.03]"
                      />
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {tab === 'log' && (
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">Pipeline · stdout</span>
                <span className="font-mono text-[9.5px] text-white/25">{project.events.length} events</span>
              </div>
              <div ref={logRef} className="h-[540px] space-y-[3px] overflow-y-auto bg-[#080810] p-4 font-mono text-[11px] leading-relaxed">
                {project.events.length === 0 && <div className="text-white/30">Waiting for the first agent…</div>}
                {project.events.map((ev) => (
                  <div key={ev.id} className="flex items-start gap-2.5">
                    <span className="mt-[1px] shrink-0 text-white/22">{new Date(ev.ts).toLocaleTimeString('en-GB', { hour12: false })}</span>
                    <span className={cn(
                      'mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full',
                      ev.status === 'done' && 'bg-emerald-400',
                      ev.status === 'running' && 'animate-pulse-amber bg-cyan-300',
                      ev.status === 'error' && 'bg-rose-400',
                      ev.status === 'info' && 'bg-violet-400',
                    )} />
                    <span className="w-36 shrink-0 truncate text-violet-300/75">{ev.agent}</span>
                    <span className={cn('min-w-0', ev.status === 'error' ? 'text-rose-300' : 'text-white/62')}>{ev.message}</span>
                  </div>
                ))}
                {isPipelineRunning && <div className="flex items-center gap-2 pl-[138px] text-cyan-300/70"><Spinner className="h-3 w-3" /><span className="animate-pulse-amber">working…</span></div>}
              </div>
            </Card>
          )}

          {tab === 'source' && (
            <SourcePanel project={project} />
          )}
        </section>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pipeline skeleton — indeterminate shimmer while agents warm up      */
/* ------------------------------------------------------------------ */

const PipelineSkeleton: React.FC<{ latest?: string }> = ({ latest }) => (
  <div className="flex aspect-[9/16] w-full flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#0d0b22] to-[#070b1f] p-8 text-center">
    <Spinner className="h-10 w-10 text-violet-300" />
    <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-violet-300/80">Eight agents at work</div>
    <p className="min-h-[2.4em] max-w-[240px] text-[12px] leading-snug text-white/45">{latest ?? 'Reading your title…'}</p>
    <div className="flex flex-wrap justify-center gap-1.5">
      {['Creative', 'Script', 'Scenes', 'Code', 'Voice', 'Sound', 'Edit', 'QC'].map((s) => (
        <span key={s} className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.18em] text-white/35">{s}</span>
      ))}
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Scene row — mini live player + metadata + regenerate actions        */
/* ------------------------------------------------------------------ */

const SceneRow: React.FC<{
  scene: Project['scenes'][number];
  index: number;
  busyScene: boolean;
  busyVoice: boolean;
  disabled: boolean;
  onRegen: () => void;
  onRevoice: () => void;
}> = ({ scene, index, busyScene, busyVoice, disabled, onRegen, onRevoice }) => {
  const [showCode, setShowCode] = useState(false);
  const fallback = scene.codegen?.model === 'demo-offline' || /fallback/i.test(scene.codegen?.rationale ?? '');
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-panel p-3 transition-colors hover:border-white/[0.14] sm:flex-row">
      {/* mini live preview */}
      <div className="relative w-[108px] shrink-0 self-start overflow-hidden rounded-xl border border-white/[0.1] bg-black">
        <Player
          key={scene.id + scene.codegen?.rationale}
          component={ScenePreview as unknown as React.ComponentType<Record<string, unknown>>}
          inputProps={{ scene, captionStyle: 'karaoke' } as unknown as Record<string, unknown>}
          durationInFrames={scene.durationInFrames}
          fps={FPS}
          compositionWidth={1080}
          compositionHeight={1920}
          style={{ width: '100%', aspectRatio: '1080 / 1920' }}
          autoPlay
          loop
          acknowledgeRemotionLicense
        />
        <div className="pointer-events-none absolute left-1 top-1 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-300 backdrop-blur">
          {String(index + 1).padStart(2, '0')}
        </div>
      </div>

      {/* details */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">{SCENE_KIND_LABEL[scene.kind] ?? scene.kind}</Badge>
          <Badge tone="outline">{scene.intent}</Badge>
          {fallback && <Badge tone="amber">template</Badge>}
          <span className="ml-auto font-mono text-[10px] text-white/35">{(scene.durationInFrames / FPS).toFixed(1)}s</span>
        </div>
        <h4 className="mt-2 text-[14px] font-extrabold leading-tight tracking-tight text-white/92">{truncate(scene.headline, 110)}</h4>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-white/48">{scene.narration}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-[0.14em] text-white/30">
          <span>transition · {scene.transition}</span>
          <span>sfx · {scene.sfx}</span>
          <span className="max-w-[180px] truncate">src · {scene.codegen?.model ?? 'n/a'}</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={onRegen} disabled={disabled} title="Re-run the Remotion Code Generator for this scene (same narration, fresh visual)">
            {busyScene ? <Spinner className="h-3.5 w-3.5" /> : <Wand2 size={13} />} Regenerate visual
          </Button>
          <Button size="sm" variant="outline" onClick={onRevoice} disabled={disabled} title="Re-synthesize this scene's narration and re-time it">
            {busyVoice ? <Spinner className="h-3.5 w-3.5" /> : <Mic size={13} />} Re-voice
          </Button>
          <button
            onClick={() => setShowCode((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300/80 transition-colors hover:bg-cyan-400/10 hover:text-cyan-200"
          >
            {showCode ? <ChevronUp size={13} /> : <ChevronDown size={13} />} scene code
          </button>
        </div>

        {showCode && (
          <div className="mt-3 space-y-2">
            {scene.codegen?.rationale && (
              <p className="border-l-2 border-violet-400/40 pl-3 text-[10.5px] italic leading-snug text-violet-200/75">
                {scene.codegen.rationale}
              </p>
            )}
            <pre className="code-block max-h-64 overflow-auto">{scene.codegen?.visualCode || '// No source recorded for this scene.'}</pre>
          </div>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Source panel — full JSON export + metadata                          */
/* ------------------------------------------------------------------ */

const SourcePanel: React.FC<{ project: Project }> = ({ project }) => {
  const exportJson = useMemo(
    () =>
      JSON.stringify(
        {
          id: project.id,
          title: project.title,
          createdAt: new Date(project.createdAt).toISOString(),
          format: '1080x1920 · 30fps · H.264',
          lengthSec: project.lengthSec,
          mood: project.mood,
          captionStyle: project.captionStyle,
          creativeDirection: project.creative,
          scenes: project.scenes.map((s) => ({
            index: s.index + 1,
            kind: s.kind,
            intent: s.intent,
            headline: s.headline,
            narration: s.narration,
            keywords: s.keywords,
            durationInFrames: s.durationInFrames,
            transition: s.transition,
            sfx: s.sfx,
            colors: s.colors,
            params: s.params,
            codegen: { model: s.codegen.model, rationale: s.codegen.rationale },
          })),
          render: project.render,
          warnings: project.warnings,
        },
        null,
        2,
      ),
    [project],
  );

  const download = () => {
    const blob = new Blob([exportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id}-short.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-white/90">Project source of truth</h3>
            <p className="mt-0.5 text-[10.5px] text-white/38">Every scene, palette, param and timing — machine-readable, reproducible.</p>
          </div>
          <Button variant="outline" size="sm" onClick={download}><Braces size={14} /> Export JSON</Button>
        </div>
        <pre className="code-block mt-4 max-h-[480px] overflow-auto">{exportJson}</pre>
      </Card>
      {project.creative && (
        <Card className="p-5">
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300/85"><BadgeCheck size={13} /> Creative direction</div>
          <div className="grid grid-cols-2 gap-3 text-[11.5px] text-white/60 sm:grid-cols-4">
            <div><div className="text-[9px] uppercase tracking-widest text-white/30">Angle</div>{project.creative.angle}</div>
            <div><div className="text-[9px] uppercase tracking-widest text-white/30">Tone</div>{project.creative.tone}</div>
            <div><div className="text-[9px] uppercase tracking-widest text-white/30">Mood</div>{project.creative.mood}</div>
            <div><div className="text-[9px] uppercase tracking-widest text-white/30">Hook</div>{truncate(project.creative.hookStrategy, 80)}</div>
          </div>
        </Card>
      )}
    </div>
  );
};
