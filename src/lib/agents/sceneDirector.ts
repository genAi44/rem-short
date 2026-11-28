import { z } from 'zod';
import { chatCompletion } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/json';
import { SCENE_KINDS } from '@/lib/constants';
import type { AppSettings, CreativeDirection } from '@/types';
import type { ScriptBeat } from '@/lib/agents/scriptWriter';
import type { SceneKind } from '@/lib/constants';

export const AGENT_NAME = 'Scene Director';

const INTENT_TO_KIND: Record<string, SceneKind> = {
  hook: 'kinetic-title',
  context: 'orbit-map',
  explain: 'flow-diagram',
  evidence: 'stat-bars',
  compare: 'comparison',
  summary: 'quote-card',
  cta: 'end-card',
};

const kindSchema = z.enum(SCENE_KINDS as unknown as [string, ...string[]]);

const outlineSchema = z.object({
  outline: z.array(
    z.object({
      kind: kindSchema,
      reason: z.string().max(160).catch(''),
    }),
  ),
});

/**
 * Assigns each script beat a scene kind. Think of this as the storyboard
 * pass — visual grammar, pacing and variety are decided here, the actual
 * scene code is written by the Remotion Code Generator next.
 */
export async function runSceneDirector(
  title: string,
  beats: ScriptBeat[],
  creative: CreativeDirection,
  settings: AppSettings,
  avoidKinds: string[] = [],
): Promise<{ kinds: SceneKind[]; reasons: string[]; usedFallback: boolean }> {
  const fallbackKinds = beats.map((b) => INTENT_TO_KIND[b.intent] ?? 'big-statement');

  if (settings.llm.provider === 'demo') {
    return { kinds: fallbackKinds, reasons: beats.map(() => 'rule-based storyboard (demo)'), usedFallback: false };
  }

  const system = `You are a veteran motion picture editor and storyboard artist for viral vertical video.
You assign a visual scene type to each narration beat. Optimize for: variety (never repeat a kind unless it earns it), visual metaphor match, and pacing rhythm (big opening, faster evidence section, calm ending).
Respond with ONLY a JSON object. No prose, no markdown fences.`;

  const beatList = beats
    .map((b, i) => `Beat ${i + 1} [${b.intent}]: "${b.narration}"`)
    .join('\n');

  const user = `Video title: "${title}"
Mood: ${creative.mood} · Tone: ${creative.tone}

Beats:
${beatList}

Allowed scene kinds (pick the ONE best per beat):
${SCENE_KINDS.join(', ')}

Guidance:
- hook beats: kinetic-title, particle-burst, big-statement or synthwave-grid.
- evidence beats: stat-bars, ring-progress, timeline or stat-bars.
- explain beats: flow-diagram, orbit-map, wave-terrain, checklist or keyword-galaxy.
- compare beats: comparison.
- summary beats: quote-card, list-reveal, big-statement.
- cta beats: end-card.
${avoidKinds.length ? `Avoid these kinds where sensible: ${avoidKinds.join(', ')}` : ''}

Return JSON exactly:
{"outline": [{"kind": "stat-bars", "reason": "why this fits the beat in ≤ 12 words"}]}
The array MUST have exactly ${beats.length} entries, in beat order.`;

  try {
    const raw = await chatCompletion(
      settings.llm,
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      { json: true, temperature: 0.8, maxTokens: 1200 },
    );
    const parsed = outlineSchema.safeParse(extractJson(raw));
    if (!parsed.success) throw new Error('outline failed validation');
    const kinds = parsed.data.outline.map((o, i) => kindSchema.parse(o.kind) as SceneKind);
    // pad/trim to beats length
    while (kinds.length < beats.length) kinds.push(fallbackKinds[kinds.length]);
    const trimmed = kinds.slice(0, beats.length);
    const reasons = parsed.data.outline.map((o) => o.reason).slice(0, beats.length);
    return { kinds: trimmed, reasons, usedFallback: false };
  } catch {
    return { kinds: fallbackKinds, reasons: beats.map(() => 'rule-based fallback'), usedFallback: true };
  }
}
