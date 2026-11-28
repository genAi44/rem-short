import { chatCompletion } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/json';
import { contrastRatio, FPS, TRANSITION_FRAMES } from '@/lib/constants';
import type { AppSettings, Project } from '@/types';
import { z } from 'zod';

export const AGENT_NAME = 'Quality Control';

const qcSchema = z.object({
  issues: z.array(
    z.object({
      scene: z.number().nullable().catch(null),
      severity: z.enum(['info', 'minor', 'critical']).catch('info'),
      message: z.string().max(300),
    }),
  ),
  verdict: z.string().max(300).catch(''),
});

export interface QCReport {
  warnings: string[];
}

/**
 * Two-pass QC: hard rule checks (deterministic, always applied) followed by
 * an optional LLM review pass (skipped for the offline demo provider).
 */
export async function runQualityControl(
  project: Project,
  settings: AppSettings,
  log: (msg: string) => void,
): Promise<QCReport> {
  const warnings: string[] = [];

  /* ---------- Pass 1: deterministic rules ---------- */
  const scenes = project.scenes;

  if (scenes.length < 4) {
    warnings.push(`Only ${scenes.length} scenes — consider a richer script (target 6-8).`);
  }
  if (scenes.length > 9) {
    warnings.push(`${scenes.length} scenes may be too dense for ${project.lengthSec}s.`);
  }

  scenes.forEach((scene, i) => {
    if (!scene.narration || scene.narration.trim().length < 10) {
      warnings.push(`Scene ${i + 1}: narration is very short ("${scene.narration}").`);
    }
    const contrast = contrastRatio(scene.colors.text, scene.colors.bg[0]);
    if (contrast < 4.5) {
      warnings.push(`Scene ${i + 1}: text/background contrast ${contrast.toFixed(2)} — below 4.5 WCAG AA.`);
    }
    const accentContrast = contrastRatio(scene.colors.accent, scene.colors.bg[0]);
    if (accentContrast < 2.0) {
      warnings.push(`Scene ${i + 1}: accent color barely separates from background (contrast ${accentContrast.toFixed(2)}).`);
    }
    if (scene.headline.length > 90) {
      warnings.push(`Scene ${i + 1}: headline is ${scene.headline.length} chars — it will wrap awkwardly on screen.`);
    }
    const seconds = scene.durationInFrames / FPS;
    if (seconds < 2) warnings.push(`Scene ${i + 1}: only ${seconds.toFixed(1)}s — captions may flash by.`);
    if (seconds > 14) warnings.push(`Scene ${i + 1}: ${seconds.toFixed(1)}s on a single visual risks retention drop-off.`);
  });

  // Total length sanity
  const totalFrames = scenes.reduce((a, s) => a + s.durationInFrames, 0) - Math.max(0, scenes.length - 1) * TRANSITION_FRAMES;
  const totalSec = totalFrames / FPS;
  if (totalSec > project.lengthSec * 1.5) {
    warnings.push(`Assembled runtime ${totalSec.toFixed(1)}s exceeds the ${project.lengthSec}s brief — consider trimming narration.`);
  }

  // Adjacent-kind repetition
  for (let i = 1; i < scenes.length; i++) {
    if (scenes[i].kind === scenes[i - 1].kind) {
      warnings.push(`Scenes ${i} and ${i + 1} both use "${scenes[i].kind}" back-to-back — variety suffers.`);
    }
  }

  /* ---------- Pass 2: LLM creative review (optional) ---------- */
  if (settings.llm.provider !== 'demo') {
    try {
      const summary = scenes
        .map(
          (s, i) =>
            `Scene ${i + 1} [${s.kind}] headline="${s.headline}" narration="${s.narration}"`,
        )
        .join('\n');
      const raw = await chatCompletion(
        settings.llm,
        [
          {
            role: 'system',
            content:
              'You are a ruthless short-form quality controller. You review scene plans for retention, pacing and coherence. Respond with ONLY JSON.',
          },
          {
            role: 'user',
            content: `Review this vertical YouTube Short scene plan titled "${project.title}":\n\n${summary}\n\nReturn JSON: {"issues": [{"scene": <1-based index or null>, "severity": "info|minor|critical", "message": "..."}], "verdict": "one line verdict"}. Max 6 issues, most important first.`,
          },
        ],
        { json: true, temperature: 0.3, maxTokens: 700 },
      );
      const parsed = qcSchema.safeParse(extractJson(raw));
      if (parsed.success) {
        for (const issue of parsed.data.issues) {
          const where = issue.scene ? `Scene ${issue.scene}` : 'Global';
          warnings.push(`[${issue.severity.toUpperCase()}] ${where}: ${issue.message}`);
          log(`QC flagged ${where}: ${issue.message}`);
        }
        if (parsed.data.verdict) log(`QC verdict: ${parsed.data.verdict}`);
      }
    } catch {
      log('QC LLM pass unavailable — rule-based checks only.');
    }
  }

  return { warnings };
}
