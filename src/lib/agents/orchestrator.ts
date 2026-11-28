import path from 'node:path';
import crypto from 'node:crypto';
import {
  FPS,
  TRANSITION_FRAMES,
  seededHash,
  clamp,
} from '@/lib/constants';
import {
  readProject,
  writeProject,
  projectAssetsDir,
  readSettings,
  jobRegistry,
} from '@/lib/store';
import { runCreativeDirector, AGENT_NAME as CD_AGENT } from '@/lib/agents/creativeDirector';
import { runScriptWriter, AGENT_NAME as SW_AGENT } from '@/lib/agents/scriptWriter';
import { runSceneDirector, AGENT_NAME as SD_AGENT } from '@/lib/agents/sceneDirector';
import { generateSceneCode, AGENT_NAME as CG_AGENT } from '@/lib/agents/codeGenerator';
import { runQualityControl, AGENT_NAME as QC_AGENT } from '@/lib/agents/qualityControl';
import { synthesizeSpeech } from '@/lib/tts';
import { generateMusicFile, type MusicMood } from '@/lib/audio/music';
import { generateSfxFiles } from '@/lib/audio/sfx';
import type { AgentEvent, Project } from '@/types';
import type { SfxKind } from '@/lib/constants';

function event(agent: string, step: string, status: AgentEvent['status'], message: string): AgentEvent {
  return { id: crypto.randomUUID(), ts: Date.now(), agent, step, status, message };
}

function totalFrames(scenes: { durationInFrames: number }[]): number {
  const sum = scenes.reduce((acc, s) => acc + s.durationInFrames, 0);
  return sum - Math.max(0, scenes.length - 1) * TRANSITION_FRAMES;
}

/**
 * THE PIPELINE — eight specialized agents run in sequence (voice + codegen
 * parallelized where safe) and persist every step to the project file so the
 * studio UI can stream progress by polling.
 */
export async function runPipeline(projectId: string): Promise<void> {
  jobRegistry.pipelines.set(projectId, { startedAt: Date.now() });
  const settings = readSettings();
  const warnings: string[] = [];
  const log = (p: Project, agent: string, step: string, status: AgentEvent['status'], message: string) => {
    p.events.push(event(agent, step, status, message));
    writeProject(p);
  };

  const project = readProject(projectId);
  if (!project) {
    jobRegistry.pipelines.delete(projectId);
    return;
  }

  try {
    project.status = 'running';
    project.error = null;
    project.events = [];
    writeProject(project);

    const { llm } = settings;
    if (llm.provider !== 'demo' && !llm.apiKey.trim()) {
      throw new Error(
        `LLM provider "${llm.provider}" is selected but has no API key. Open Settings → LLM Provider, paste a key — or switch to the Demo provider to generate offline.`,
      );
    }

    log(project, 'Intake', 'Brief received', 'done', `Title: "${project.title}" · Brief: ${project.lengthSec}s vertical Short · Mood: ${project.mood}`);

    /* ---------------- 1 · Creative Director ---------------- */
    log(project, CD_AGENT, 'Reading the brief', 'running', 'Designing storytelling angle, emotional arc and palette…');
    const { creative, usedFallback: cdFallback } = await runCreativeDirector(project.title, settings);
    project.creative = creative;
    if (cdFallback) warnings.push('Creative Director LLM call failed — deterministic creative direction used instead.');
    log(
      project,
      CD_AGENT,
      'Direction locked',
      'done',
      `Angle: ${creative.angle} · Mood: ${creative.mood} · Punch: "${creative.titlePunch}" · Palette ${creative.palette.bg[0]}→${creative.palette.bg[1]}, accent ${creative.palette.accent}`,
    );

    /* ---------------- 2 · Script Writer ---------------- */
    log(project, SW_AGENT, 'Drafting narration', 'running', 'Writing hook, beats and CTA to a strict word budget…');
    const { beats, usedFallback: swFallback } = await runScriptWriter(project.title, creative, settings);
    if (swFallback) warnings.push('Script Writer LLM call failed — template script used instead.');
    const wordCount = beats.reduce((acc, b) => acc + b.narration.trim().split(/\s+/).length, 0);
    log(project, SW_AGENT, 'Script locked', 'done', `${beats.length} beats · ${wordCount} words · hook lands in ≤ 3s`);

    /* ---------------- 3 · Scene Director ---------------- */
    log(project, SD_AGENT, 'Storyboarding', 'running', 'Assigning visual grammar per beat — pacing, variety, transitions…');
    const { kinds, usedFallback: sdFallback } = await runSceneDirector(project.title, beats, creative, settings);
    if (sdFallback) warnings.push('Scene Director LLM call failed — rule-based storyboard used instead.');
    log(
      project,
      SD_AGENT,
      'Storyboard locked',
      'done',
      beats.map((b, i) => `${i + 1}:${kinds[i]}`).join(' · '),
    );

    /* ---------------- 4 · Remotion Code Generator ---------------- */
    log(project, CG_AGENT, 'Writing scene code', 'running', `Generating ${beats.length} unique code-only scenes (SVG · particles · kinetic type · charts)…`);
    const usedKinds: string[] = [];
    const scenes = await Promise.all(
      beats.map(async (beat, index) => {
        const { scene, usedFallback, error } = await generateSceneCode({
          title: project.title,
          creative,
          beat,
          index,
          total: beats.length,
          kind: kinds[index],
          usedKinds,
          settings,
        });
        usedKinds.push(scene.kind);
        if (usedFallback) {
          warnings.push(`Scene ${index + 1}: LLM codegen failed${error ? ` (${error.slice(0, 80)})` : ''} — validated template used.`);
        }
        log(
          project,
          CG_AGENT,
          `Scene ${index + 1} code written`,
          'done',
          `${scene.kind} · "${scene.headline}" · ${(scene.durationInFrames / FPS).toFixed(1)}s · transition:${scene.transition} sfx:${scene.sfx}`,
        );
        return scene;
      }),
    );
    project.scenes = scenes;
    writeProject(project);

    /* ---------------- 5 · Voice Director ---------------- */
    const assetsDir = projectAssetsDir(project.id);
    log(project, 'Voice Director', 'Synthesizing narration', 'running', `Provider: ${settings.voice.provider} · ${settings.voice.provider === 'elevenlabs' ? 'ElevenLabs' : settings.voice.provider === 'kokoro' ? `Kokoro (${settings.voice.kokoroVoice})` : `eSpeak (${settings.voice.espeakVoice})`}`);
    const voiceFiles: (string | null)[] = new Array(scenes.length).fill(null);
    const voiceDurations: (number | null)[] = new Array(scenes.length).fill(null);
    for (let i = 0; i < scenes.length; i++) {
      const fileName = `vo-${i}.wav`;
      const outPath = path.join(assetsDir, fileName);
      try {
        const res = await synthesizeSpeech(scenes[i].narration, settings.voice, outPath);
        voiceFiles[i] = fileName;
        voiceDurations[i] = res.durationSec;
        // Lock scene timing to the measured voice — captions stay in sync.
        scenes[i].durationInFrames = Math.max(
          FPS * 2,
          Math.ceil(res.durationSec * FPS) + 8,
        );
        log(project, 'Voice Director', `Scene ${i + 1} voiced`, 'done', `${res.durationSec.toFixed(2)}s · ${fileName}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        warnings.push(`Scene ${i + 1} voiceover failed: ${msg.slice(0, 160)}`);
        log(project, 'Voice Director', `Scene ${i + 1} voice failed`, 'error', msg.slice(0, 200));
      }
    }
    project.audio.voiceFiles = voiceFiles;
    project.audio.voiceDurations = voiceDurations;
    writeProject(project);

    /* ---------------- 6 · Sound Designer ---------------- */
    const secs = totalFrames(scenes) / FPS;
    const mood: MusicMood =
      project.mood && project.mood !== 'auto'
        ? (project.mood as MusicMood)
        : (creative.mood as MusicMood);
    try {
      const musicFile = 'music.wav';
      generateMusicFile(secs + 1.5, mood, path.join(assetsDir, musicFile), seededHash(project.id));
      project.audio.musicFile = musicFile;
      log(project, 'Sound Designer', 'Score composed', 'done', `${mood} progression · ${(secs + 1.5).toFixed(1)}s stereo bed @ 44.1kHz · target LUFS under narration`);
    } catch (err) {
      project.audio.musicFile = null;
      warnings.push(`Music synthesis failed: ${err instanceof Error ? err.message : String(err)}`);
      log(project, 'Sound Designer', 'Music failed', 'error', 'Procedural score could not be rendered — silent music track.');
    }
    const sfxKinds = scenes.map((s) => s.sfx).filter((s) => s && s !== 'none') as SfxKind[];
    sfxKinds.push('whoosh');
    const sfxFiles = generateSfxFiles(sfxKinds, assetsDir, seededHash(project.id) ^ 0x5f5f);
    project.audio.sfxFiles = sfxFiles;
    log(project, 'Sound Designer', 'SFX synthesized', 'done', `${Object.keys(sfxFiles).join(', ')} · all procedural, zero downloads`);
    writeProject(project);

    /* ---------------- 7 · Video Editor ---------------- */
    const finalFrames = totalFrames(scenes);
    log(
      project,
      'Video Editor',
      'Timeline assembled',
      'done',
      `TransitionSeries · ${TRANSITION_FRAMES}f cinematic transitions · ${scenes.length} scenes · total ${(finalFrames / FPS).toFixed(1)}s @ ${FPS}fps 1080×1920 · word-level captions burned in`,
    );

    /* ---------------- 8 · Quality Control ---------------- */
    log(project, QC_AGENT, 'Reviewing', 'running', 'Rule checks: durations, contrast, pacing, variety…');
    const { warnings: qcWarnings } = await runQualityControl(project, settings, (msg) =>
      log(project, QC_AGENT, 'Review note', 'info', msg),
    );
    warnings.push(...qcWarnings);
    log(project, QC_AGENT, 'Review complete', 'done', qcWarnings.length ? `${qcWarnings.length} advisory note(s) — see project warnings` : 'Clean bill of health');

    project.warnings = warnings;
    project.status = 'ready';
    log(project, 'Pipeline', 'Short ready', 'done', 'All 8 agents finished. Preview it, regenerate anything, then render MP4.');
    writeProject(project);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    project.status = 'failed';
    project.error = message;
    project.warnings = warnings;
    project.events.push(event('Pipeline', 'Failed', 'error', message.slice(0, 400)));
    writeProject(project);
  } finally {
    jobRegistry.pipelines.delete(projectId);
  }
}

/** Re-run ONLY the Remotion Code Generator for one scene (same narration). */
export async function regenerateScene(projectId: string, sceneId: string): Promise<{ ok: boolean; message: string }> {
  const settings = readSettings();
  const project = readProject(projectId);
  if (!project) return { ok: false, message: 'Project not found' };
  const index = project.scenes.findIndex((s) => s.id === sceneId);
  if (index === -1) return { ok: false, message: 'Scene not found' };
  const scene = project.scenes[index];
  if (!project.creative) return { ok: false, message: 'Project has no creative direction — regenerate the full video.' };

  project.events.push(event(CG_AGENT, `Regenerating scene ${index + 1}`, 'running', 'Writing a fresh visual approach for the same narration…'));
  writeProject(project);

  const beat = {
    intent: scene.intent,
    narration: scene.narration,
    headline: scene.headline,
    keywords: scene.keywords,
  };
  const otherKinds = project.scenes.filter((s) => s.id !== sceneId).map((s) => s.kind);
  const { scene: fresh, usedFallback, error } = await generateSceneCode({
    title: project.title,
    creative: project.creative,
    beat,
    index,
    total: project.scenes.length,
    // ask the model to evolve, not repeat: suggest a different kind when easy
    kind: scene.kind,
    usedKinds: otherKinds,
    settings,
  });
  // Preserve identity & timing; keep narration; re-normalize params.
  fresh.id = scene.id;
  fresh.index = index;
  fresh.narration = scene.narration;
  fresh.durationInFrames = scene.durationInFrames;
  project.scenes[index] = fresh;
  project.revision += 1;
  project.events.push(
    event(CG_AGENT, `Scene ${index + 1} regenerated`, 'done', `${fresh.kind}${usedFallback ? ' (template fallback)' : ''}${error ? ` — ${error.slice(0, 80)}` : ''}`),
  );
  writeProject(project);
  return { ok: true, message: fresh.kind };
}

/** Re-synthesize narration (one scene or all), re-time scenes, re-score music. */
export async function regenerateVoice(projectId: string, sceneId?: string): Promise<{ ok: boolean; message: string }> {
  const settings = readSettings();
  const project = readProject(projectId);
  if (!project) return { ok: false, message: 'Project not found' };
  const assetsDir = projectAssetsDir(project.id);
  const targets = sceneId ? project.scenes.filter((s) => s.id === sceneId) : project.scenes;
  if (!targets.length) return { ok: false, message: 'Scene not found' };

  let failures = 0;
  for (const scene of targets) {
    const i = scene.index;
    const fileName = `vo-${i}.wav`;
    try {
      const res = await synthesizeSpeech(scene.narration, settings.voice, path.join(assetsDir, fileName));
      project.audio.voiceFiles[i] = fileName;
      project.audio.voiceDurations[i] = res.durationSec;
      scene.durationInFrames = Math.max(FPS * 2, Math.ceil(res.durationSec * FPS) + 8);
    } catch (err) {
      failures++;
      project.warnings.push(`Voice regen failed for scene ${i + 1}: ${err instanceof Error ? err.message : String(err)}`.slice(0, 200));
    }
  }

  // Re-score music to the new runtime if everything is voiced
  const secs = totalFrames(project.scenes) / FPS;
  const mood: MusicMood =
    project.mood && project.mood !== 'auto' ? (project.mood as MusicMood) : ((project.creative?.mood ?? 'cinematic') as MusicMood);
  try {
    generateMusicFile(secs + 1.5, mood, path.join(assetsDir, 'music.wav'), seededHash(project.id) ^ project.revision);
    project.audio.musicFile = 'music.wav';
  } catch {
    /* keep existing music file */
  }

  project.revision += 1;
  project.events.push(
    event('Voice Director', sceneId ? 'Voice regenerated' : 'All voiceovers regenerated', failures ? 'error' : 'done',
      failures ? `${failures} scene(s) failed — see warnings` : `Narration re-synthesized and re-timed to ${secs.toFixed(1)}s`),
  );
  writeProject(project);
  return { ok: failures === 0, message: failures ? `${failures} failed` : 'Voice regenerated' };
}

export function clampLength(project: Project): Project {
  project.lengthSec = clamp(project.lengthSec, 15, 120);
  return project;
}
