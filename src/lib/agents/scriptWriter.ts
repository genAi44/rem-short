import { z } from 'zod';
import { chatCompletion } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/json';
import { demoBeats, type DemoBeat } from '@/lib/llm/demo';
import type { AppSettings, CreativeDirection } from '@/types';

export const AGENT_NAME = 'Script Writer';

const INTENTS = ['hook', 'context', 'explain', 'evidence', 'compare', 'summary', 'cta'] as const;

const scriptSchema = z.object({
  beats: z
    .array(
      z.object({
        intent: z.enum(INTENTS).catch('explain'),
        narration: z.string().min(4).max(400),
        headline: z.string().min(1).max(120).catch(''),
      }),
    )
    .min(5)
    .max(9),
});

export interface ScriptBeat {
  intent: (typeof INTENTS)[number];
  narration: string;
  headline: string;
  keywords: string[];
}

export function keywordsFromNarration(narration: string): string[] {
  const words = narration
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4)
    .map((w) => w.toUpperCase());
  const seen = new Set<string>();
  for (const w of words) {
    if (['THAT', 'THIS', 'WITH', 'FROM', 'THEY', 'THEM', 'THEIR', 'WHAT', 'WHEN', 'ABOUT'].includes(w)) continue;
    seen.add(w);
    if (seen.size >= 6) break;
  }
  return [...seen];
}

export async function runScriptWriter(
  title: string,
  creative: CreativeDirection,
  settings: AppSettings,
): Promise<{ beats: ScriptBeat[]; usedFallback: boolean }> {
  if (settings.llm.provider === 'demo') {
    const demo: DemoBeat[] = demoBeats(title);
    return {
      beats: demo.map((b) => ({ intent: b.intent, narration: b.narration, headline: b.headline, keywords: b.keywords })),
      usedFallback: false,
    };
  }

  const targetWords = Math.round(settings.defaults.lengthSec * 2.7);
  const system = `You are a world-class short-form scriptwriter. You write narration for vertical YouTube Shorts that people physically cannot stop watching.
Rules: spoken-word rhythm, punchy sentences, one idea per beat, present tense, zero filler, zero hashtags, no emoji.
Respond with ONLY a JSON object. No prose, no markdown fences.`;

  const user = `Video title: "${title}"
Creative angle: ${creative.angle} · Tone: ${creative.tone} · Mood: ${creative.mood}
Hook strategy: ${creative.hookStrategy}
Key points to cover: ${creative.keyPoints.join(' · ')}
Total narration budget: ~${targetWords} words across 6-8 beats (about ${(targetWords / 2.7).toFixed(0)}s at speaking pace).

Structure:
1. "hook" — impossible fact or provocation from the title; MUST land in ≤ 12 words.
2-6. one beat each for context / explain / evidence / compare / summary — weave the key points in naturally.
Final beat: "cta" — one line, channel growth, asks for a follow or comment.

Return JSON exactly:
{
  "beats": [
    {"intent": "hook|context|explain|evidence|compare|summary|cta", "narration": "the exact spoken line", "headline": "≤ 8 word on-screen hook for this beat"}
  ]
}`;

  try {
    const raw = await chatCompletion(
      settings.llm,
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      { json: true, temperature: 1.0, maxTokens: 1800 },
    );
    const parsed = scriptSchema.safeParse(extractJson(raw));
    if (!parsed.success) throw new Error(`Script failed validation: ${parsed.error.issues[0]?.message}`);
    const beats: ScriptBeat[] = parsed.data.beats.map((b) => ({
      intent: b.intent,
      narration: b.narration.trim(),
      headline: (b.headline || b.narration).trim().slice(0, 90),
      keywords: keywordsFromNarration(b.narration),
    }));
    // Guarantee a CTA at the end
    if (beats[beats.length - 1].intent !== 'cta') {
      beats.push({
        intent: 'cta',
        narration: 'Follow for more sharp, thirty-second deep dives — and tell me in the comments what to cover next.',
        headline: 'Enjoyed this?',
        keywords: ['FOLLOW', 'MORE'],
      });
    }
    return { beats, usedFallback: false };
  } catch {
    const demo = demoBeats(title);
    return {
      beats: demo.map((b) => ({ intent: b.intent, narration: b.narration, headline: b.headline, keywords: b.keywords })),
      usedFallback: true,
    };
  }
}
