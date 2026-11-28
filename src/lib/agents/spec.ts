import { z } from 'zod';
import {
  FPS,
  MIN_SCENE_SECONDS,
  MAX_SCENE_SECONDS,
  SCENE_KINDS,
  TRANSITIONS,
  SFX_KINDS,
  clamp,
  isHexColor,
} from '@/lib/constants';
import type { SceneSpec } from '@/types';

export function framesForNarration(text: string): { words: number; frames: number } {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const sec = clamp(words / 2.7, MIN_SCENE_SECONDS, MAX_SCENE_SECONDS);
  return { words, frames: Math.max(FPS * MIN_SCENE_SECONDS, Math.round(sec * FPS)) };
}

const hexColor = z
  .string()
  .transform((s) => s.trim())
  .refine(isHexColor, 'expected #rgb or #rrggbb');

export const sceneColorsSchema = z.object({
  bg: z.tuple([hexColor, hexColor]).catch(['#0b1026', '#1e1440']),
  accent: hexColor.catch('#22d3ee'),
  accent2: hexColor.catch('#a78bfa'),
  text: hexColor.catch('#f8fafc'),
});

const sceneKindSchema = z.enum(SCENE_KINDS as unknown as [string, ...string[]]);
const transitionSchema = z.enum(TRANSITIONS as unknown as [string, ...string[]]).catch('fade');
const sfxSchema = z
  .enum([...SFX_KINDS, 'none'] as unknown as [string, ...string[]])
  .catch('whoosh');

/** What the LLM scene-code generator must return (before defaults fill the gaps). */
export const llmSceneSpecSchema = z.object({
  kind: sceneKindSchema,
  intent: z
    .enum(['hook', 'context', 'explain', 'evidence', 'compare', 'summary', 'cta'])
    .catch('explain'),
  headline: z.string().min(1).max(120),
  narration: z.string().min(1).max(600),
  keywords: z.array(z.string().min(1).max(32)).max(10).catch([]),
  colors: sceneColorsSchema.catch({
    bg: ['#0b1026', '#1e1440'],
    accent: '#22d3ee',
    accent2: '#a78bfa',
    text: '#f8fafc',
  }),
  transition: transitionSchema,
  sfx: sfxSchema,
  params: z.record(z.unknown()).catch({}),
  rationale: z.string().max(280).catch(''),
  visualCode: z.string().max(4000).catch(''),
});

export type LlmSceneSpec = z.infer<typeof llmSceneSpecSchema>;

/**
 * Normalize kind-specific params. Every field the scenes read has a sane
 * default, so a thin/hallucinated `params` object still yields a beautiful scene.
 */
export function normalizeParams(
  kind: string,
  raw: Record<string, unknown>,
  keywords: string[],
): Record<string, unknown> {
  const r = raw ?? {};
  const str = (v: unknown, fallback: string) =>
    typeof v === 'string' && v.trim() ? v.trim() : fallback;
  const strArr = (v: unknown, fallback: string[]): string[] =>
    Array.isArray(v) ? v.map((s) => String(s).trim()).filter(Boolean).slice(0, 10) : fallback;
  const num = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || fallback;
  const kw = keywords.length ? keywords : ['IDEA', 'SIGNAL', 'PROOF'];

  const bars = () => {
    const rb = Array.isArray(r.bars) ? (r.bars as Array<Record<string, unknown>>) : [];
    const parsed = rb
      .map((b) => ({
        label: str(b?.label, 'Item'),
        value: Math.max(0, Math.min(100, num(b?.value, 50))),
      }))
      .slice(0, 5);
    if (parsed.length >= 3) return parsed;
    const stages = ['First signal', 'Lab proof', 'Field data', 'Today'];
    const vals = [22, 44, 71, 95];
    const shift = Math.floor(Math.random() * 3);
    return stages.map((label, i) => ({ label, value: vals[(i + shift) % vals.length] }));
  };

  switch (kind) {
    case 'kinetic-title':
      return {
        kicker: str(r.kicker, 'DEEP DIVE'),
        words: strArr(r.words, kw.slice(0, 4)),
      };
    case 'particle-burst':
      return {
        centerWord: str(r.centerWord, kw[0] ?? 'WOW'),
        chips: strArr(r.chips, kw.slice(1, 5)),
      };
    case 'stat-bars':
      return {
        unit: str(r.unit, '%'),
        bars: bars(),
        source: str(r.source, ''),
      };
    case 'orbit-map':
      return {
        core: str(r.core, kw[0] ?? 'CORE'),
        nodes: strArr(r.nodes, kw.slice(0, 6)),
      };
    case 'flow-diagram':
      return {
        steps: strArr(r.steps, ['Question', 'Evidence', 'Mechanism', 'Takeaway']).slice(0, 5),
      };
    case 'comparison': {
      const leftItems = strArr(r.leftItems, ['What we assumed', 'Surface reading']);
      const rightItems = strArr(r.rightItems, ['What the evidence shows', 'Deeper mechanism']);
      return {
        leftTitle: str(r.leftTitle, 'The myth'),
        rightTitle: str(r.rightTitle, 'The reality'),
        leftItems,
        rightItems,
        vs: str(r.vs, 'VS'),
      };
    }
    case 'list-reveal':
      return { items: strArr(r.items, kw.slice(0, 5)) };
    case 'quote-card':
      return {
        quote: str(r.quote, 'What I cannot create, I do not understand.'),
        source: str(r.source, 'Richard Feynman'),
      };
    case 'timeline':
      return {
        events: strArr(r.events, ['First signal', 'Evidence builds', 'Breakthrough', 'Now']).slice(0, 6),
      };
    case 'ring-progress':
      return {
        percent: clamp(num(r.percent, 73), 1, 100),
        label: str(r.label, 'of the full picture, hidden in plain sight'),
        suffix: str(r.suffix, '%'),
      };
    case 'wave-terrain':
      return { tagline: str(r.tagline, kw[0] ?? 'RIDE THE SIGNAL') };
    case 'synthwave-grid':
      return { tagline: str(r.tagline, kw[0] ?? 'SIGNAL'), sun: str(r.sun, 'GRID') };
    case 'keyword-galaxy':
      return { words: strArr(r.words, [...kw, ...kw.map((w) => w.toUpperCase())]).slice(0, 9) };
    case 'big-statement':
      return {
        lines: strArr(r.lines, [kw[0] ?? 'IT', 'CHANGES', 'EVERYTHING']).slice(0, 4),
        highlight: str(r.highlight, kw[1] ?? 'EVERYTHING'),
      };
    case 'checklist':
      return { items: strArr(r.items, ['Notice the pattern', 'Ask why now', 'Test small', 'Share what works']).slice(0, 6) };
    case 'end-card':
      return {
        cta: str(r.cta, 'Follow for more deep dives'),
        handle: str(r.handle, '@remshort'),
        button: str(r.button, 'SUBSCRIBE'),
      };
    default:
      return r;
  }
}

/** Assemble a persisted SceneSpec from an LLM payload + scene meta. */
export function buildSceneSpec(args: {
  id: string;
  index: number;
  llm: LlmSceneSpec;
  fallbackColors: { bg: [string, string]; accent: string; accent2: string; text: string };
  model: string;
}): SceneSpec {
  const { id, index, llm, fallbackColors, model } = args;
  const { frames } = framesForNarration(llm.narration);
  const keywords = (llm.keywords ?? []).map((k) => k.trim()).filter(Boolean).slice(0, 8);
  const params = normalizeParams(llm.kind, llm.params ?? {}, keywords.length ? keywords : [llm.headline]);
  return {
    id,
    index,
    kind: llm.kind as SceneSpec['kind'],
    intent: llm.intent,
    headline: llm.headline.trim(),
    narration: llm.narration.trim(),
    keywords: keywords.length ? keywords : [llm.headline.trim().toUpperCase()],
    durationInFrames: frames,
    colors: {
      bg: (llm.colors?.bg as [string, string]) ?? fallbackColors.bg,
      accent: llm.colors?.accent ?? fallbackColors.accent,
      accent2: llm.colors?.accent2 ?? fallbackColors.accent2,
      text: llm.colors?.text ?? fallbackColors.text,
    },
    transition: (llm.transition ?? 'fade') as SceneSpec['transition'],
    sfx: (llm.sfx ?? 'whoosh') as SceneSpec['sfx'],
    params,
    codegen: {
      model,
      rationale: llm.rationale ?? '',
      visualCode: llm.visualCode?.trim() ? llm.visualCode : defaultVisualCode(llm, params),
    },
  };
}

function defaultVisualCode(llm: LlmSceneSpec, params: Record<string, unknown>): string {
  return `// Auto-generated Remotion scene (${llm.kind})
export const Scene = () => (
  <SceneRoot bg={${JSON.stringify(llm.colors?.bg)}} accent={${JSON.stringify(llm.colors?.accent)}}>
    <${pascal(llm.kind)} params={${JSON.stringify(params, null, 2)}} />
    <CaptionTrack />
  </SceneRoot>
);`;
}

export function pascal(kind: string): string {
  return kind
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');
}
