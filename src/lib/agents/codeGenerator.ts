import crypto from 'node:crypto';
import { chatCompletion } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/json';
import { llmSceneSpecSchema, buildSceneSpec, normalizeParams, type LlmSceneSpec } from '@/lib/agents/spec';
import { SCENE_KINDS, SFX_KINDS, TRANSITIONS } from '@/lib/constants';
import type { AppSettings, CreativeDirection, SceneSpec } from '@/types';
import type { ScriptBeat } from '@/lib/agents/scriptWriter';
import type { SceneKind } from '@/lib/constants';

export const AGENT_NAME = 'Remotion Code Generator';

const PARAMS_DOC = `
KIND-SPECIFIC params (JSON):
- kinetic-title:  {"kicker": "DEEP DIVE", "words": ["≤4 big words revealed one by one"]}
- particle-burst: {"centerWord": "the detonating word", "chips": ["3-5 tiny stat labels"]}
- stat-bars:      {"unit": "%", "source": "tiny footer attribution (or \"\")", "bars": [{"label": "…", "value": 0-100}]}  — 3-5 bars, monotonically rising if growth
- orbit-map:      {"core": "central concept (≤3 words)", "nodes": ["4-6 orbiting concepts, ≤3 words each"]}
- flow-diagram:   {"steps": ["3-5 short step labels, ≤4 words each"]}
- comparison:     {"vs": "VS", "leftTitle": "…", "rightTitle": "…", "leftItems": ["3-5 short"], "rightItems": ["3-5 short"]}
- list-reveal:    {"items": ["3-6 list items, ≤6 words each"]}
- quote-card:     {"quote": "the quote (≤ 24 words)", "source": "who said it"}
- timeline:       {"events": ["4-6 phases, ≤4 words each"]}
- ring-progress:  {"percent": 0-100, "label": "≤10 words what the number means", "suffix": "%"}
- wave-terrain:   {"tagline": "≤4 word cinematic tagline"}
- synthwave-grid: {"tagline": "≤3 word chrome text", "sun": "1-2 word sun label"}
- keyword-galaxy: {"words": ["6-9 orbiting words/phrases"]}
- big-statement:  {"lines": ["2-4 stacked lines ≤3 words each"], "highlight": "the word to glow"}
- checklist:      {"items": ["3-5 actionable checks, ≤6 words each"]}
- end-card:       {"cta": "subscribe ask line ≤8 words", "handle": "@handle", "button": "SUBSCRIBE"}`;

const CODEGEN_SYSTEM = `You are the Remotion Code Generator of an elite programmatic video studio.
You write React + TypeScript scene visuals for vertical YouTube Shorts. EVERY visual must be 100% code-generated: animated typography, SVG paths, gradients, particles, charts — never images.
You respond with ONLY a JSON object describing the scene. No prose, no markdown fences.`;

function codegenUserPrompt(args: {
  title: string;
  creative: CreativeDirection;
  beat: ScriptBeat;
  index: number;
  total: number;
  kind: SceneKind;
  usedKinds: string[];
}): string {
  const { title, creative, beat, index, total, kind, usedKinds } = args;
  return `Video: "${title}"
Scene ${index + 1} of ${total} · beat intent: ${beat.intent}
Narration (spoken verbatim): "${beat.narration}"
Director-assigned kind: ${kind}${usedKinds.length ? ` (kinds already used elsewhere: ${usedKinds.join(', ')})` : ''}

Creative context: tone=${creative.tone}, mood=${creative.mood}, angle=${creative.angle}
Base palette (feel free to push hues, keep cinematic contrast): bg=${creative.palette.bg.join('→')} accent=${creative.palette.accent} accent2=${creative.palette.accent2} text=${creative.palette.text}

Return JSON exactly in this shape:
{
  "kind": "${kind}",
  "intent": "${beat.intent}",
  "headline": "≤ 8 words, rendered huge on screen",
  "narration": ${JSON.stringify(beat.narration)},
  "keywords": ["2-6 punchy UPPERCASE keywords from the narration"],
  "colors": {"bg": ["#rrggbb", "#rrggbb"], "accent": "#rrggbb", "accent2": "#rrggbb", "text": "#f8fafc"},
  "transition": "one of ${TRANSITIONS.join(' | ')}",
  "sfx": "one of ${SFX_KINDS.join(' | ')} | none",
  "params": { ...kind params... },
  "rationale": "≤ 25 words: why this visual metaphor serves this exact narration",
  "visualCode": "a compact, self-contained React+Remotion TSX component for THIS scene (useCurrentFrame, interpolate, spring, random from 'remotion'; inline SVG; no imports besides react/remotion; 15-45 lines). It must be real, runnable-shaped code with animated elements. This code is archived and shown in the UI as this scene's source of truth."
}
${PARAMS_DOC}
Rules:
- params content MUST reference concepts from the narration, not generic filler.
- headline is what viewers READ; narration is what they HEAR — they can differ, but must agree.
- colors must reach ≥ 4.5 contrast between text and bg.
- sfx choice should match the beat (boom for hooks, chime for reveals, whoosh for motion).`;
}

function demoVisualCode(beat: ScriptBeat, kind: SceneKind): string {
  const words = JSON.stringify(beat.keywords.slice(0, 4));
  return `import { useCurrentFrame, interpolate, spring, random } from 'remotion';
import { Background, ParticleField, KineticWords, CaptionTrack, SceneRoot } from '@/remotion/kit';

// ${kind} — generated offline by the REM//SHORT demo agent
export const Scene = () => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, ${kind === 'kinetic-title' ? 90 : 120}], [1.12, 1], {
    extrapolateRight: 'clamp',
  });
  return (
    <SceneRoot bg="#070B1F" accent="#22D3EE">
      <div style={{ transform: \`scale(\${zoom})\`, position: 'absolute', inset: 0 }}>
        <Background variant="aurora" seed={frame > 0 ? 7 : 7} />
        <ParticleField count={80} seed={7} />
        <KineticWords words={${words}} delayPerWord={9} />
      </div>
      <CaptionTrack /> {/* word-by-word karaoke highlight */}
    </SceneRoot>
  );
};`;
}

export interface CodegenResult {
  scene: SceneSpec;
  usedFallback: boolean;
  error?: string;
}

export async function generateSceneCode(args: {
  title: string;
  creative: CreativeDirection;
  beat: ScriptBeat;
  index: number;
  total: number;
  kind: SceneKind;
  usedKinds: string[];
  settings: AppSettings;
}): Promise<CodegenResult> {
  const { title, creative, beat, index, total, kind, usedKinds, settings } = args;
  const seedPalette = creative.palette;
  const modelLabel =
    settings.llm.provider === 'demo' ? 'demo-offline' : `${settings.llm.provider}:${settings.llm.model}`;

  const fallbackSpec = (reason?: string): SceneSpec => {
    const spec = buildSceneSpec({
      id: crypto.randomUUID(),
      index,
      llm: {
        kind,
        intent: beat.intent,
        headline: beat.headline || beat.narration.slice(0, 60),
        narration: beat.narration,
        keywords: beat.keywords,
        colors: seedPalette,
        transition: 'fade',
        sfx: 'whoosh',
        params: {},
        rationale: reason ? `template fallback (${reason})` : 'template fallback',
        visualCode: '',
      } satisfies LlmSceneSpec,
      fallbackColors: seedPalette,
      model: modelLabel,
    });
    return spec;
  };

  if (settings.llm.provider === 'demo') {
    // Deterministic offline scene synthesis — same spec shape as the LLM path,
    // generated from curated templates + normalized params. Zero network.
    const palette = seedPalette;
    const transitions = ['fade', 'slide', 'wipe', 'flip'] as const;
    const transition = transitions[(index * 7 + beat.narration.length) % transitions.length];
    const sfx =
      beat.intent === 'hook' ? 'boom'
      : beat.intent === 'evidence' ? 'chime'
      : beat.intent === 'cta' ? 'success'
      : beat.intent === 'compare' ? 'pop'
      : 'whoosh';
    const spec = buildSceneSpec({
      id: crypto.randomUUID(),
      index,
      llm: {
        kind,
        intent: beat.intent,
        headline: beat.headline || beat.narration.slice(0, 60),
        narration: beat.narration,
        keywords: beat.keywords,
        colors: palette,
        transition,
        sfx,
        params: {},
        rationale: 'Deterministic offline scene (Demo provider). Connect an LLM in Settings for bespoke visuals.',
        visualCode: demoVisualCode(beat, kind),
      } satisfies LlmSceneSpec,
      fallbackColors: palette,
      model: 'demo-offline',
    });
    return { scene: spec, usedFallback: true };
  }

  const user = codegenUserPrompt(args);
  let lastError = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await chatCompletion(
        settings.llm,
        [
          { role: 'system', content: CODEGEN_SYSTEM },
          { role: 'user', content: attempt === 0 ? user : `${user}\n\nYour previous reply was invalid (${lastError}). Return ONLY the corrected JSON object.` },
        ],
        { json: true, temperature: 0.95, maxTokens: 2600 },
      );
      const parsed = llmSceneSpecSchema.safeParse(extractJson(raw));
      if (!parsed.success) {
        lastError = parsed.error.issues[0]?.message ?? 'schema mismatch';
        continue;
      }
      const llm = parsed.data;
      // Force the narration to stay verbatim — the voiceover is generated from it.
      llm.narration = beat.narration;
      llm.params = normalizeParams(llm.kind, llm.params ?? {}, llm.keywords ?? beat.keywords);
      const scene = buildSceneSpec({
        id: crypto.randomUUID(),
        index,
        llm,
        fallbackColors: seedPalette,
        model: modelLabel,
      });
      return { scene, usedFallback: false };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  return { scene: fallbackSpec(lastError.slice(0, 60)), usedFallback: true, error: lastError };
}
