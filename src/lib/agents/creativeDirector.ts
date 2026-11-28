import { z } from 'zod';
import { chatCompletion } from '@/lib/llm/client';
import { extractJson } from '@/lib/llm/json';
import { demoCreative } from '@/lib/llm/demo';
import { CONTRAST_FALLBACK } from '@/lib/agents/fallbacks';
import { isHexColor, clamp } from '@/lib/constants';
import type { AppSettings, CreativeDirection } from '@/types';

export const AGENT_NAME = 'Creative Director';

const paletteSchema = z.object({
  bg: z.tuple([z.string(), z.string()]),
  accent: z.string(),
  accent2: z.string(),
  text: z.string().default('#f8fafc'),
});

const creativeSchema = z.object({
  angle: z.string().catch('mechanism-reveal'),
  tone: z.string().catch('energetic documentary'),
  audience: z.string().catch('curious general viewers on YouTube Shorts'),
  hookStrategy: z.string().catch('open with an impossible fact'),
  mood: z.enum(['mysterious', 'energetic', 'cinematic', 'chill', 'epic']).catch('cinematic'),
  palette: paletteSchema,
  keyPoints: z.array(z.string()).min(2).max(8),
  titlePunch: z.string().catch(''),
});

export async function runCreativeDirector(
  title: string,
  settings: AppSettings,
): Promise<{ creative: CreativeDirection; usedFallback: boolean }> {
  if (settings.llm.provider === 'demo') {
    return { creative: demoCreative(title, settings.defaults.lengthSec), usedFallback: false };
  }

  const system = `You are the Creative Director of an elite short-form video studio.
You design the storytelling approach for a YouTube Short (vertical, 1080x1920) that will be generated entirely from code — no stock footage, no AI images. Every visual will be procedural typography, SVG shapes, gradients, charts and particles.
Respond with ONLY a JSON object. No prose, no markdown fences.`;

  const user = `Video title: "${title}"
Target length: ${settings.defaults.lengthSec} seconds.

Design the creative direction. Return JSON exactly in this shape:
{
  "angle": "the narrative angle, e.g. mechanism-reveal | hidden-history | myth-vs-reality | scale-shift | countdown | future-shock",
  "tone": "voice & energy, e.g. 'energetic documentary', 'calm explainer', 'heist-style narration'",
  "audience": "who this is for",
  "hookStrategy": "how the opening 3 seconds stops the scroll",
  "mood": "one of: mysterious | energetic | cinematic | chill | epic",
  "palette": {"bg": ["#rrggbb", "#rrggbb"], "accent": "#rrggbb", "accent2": "#rrggbb", "text": "#f8fafc"},
  "keyPoints": ["4-6 key points to cover, concrete and specific to the title"],
  "titlePunch": "the 1-3 word essence of the title, uppercase-able"
}
Palette rules: deep, cinematic backgrounds (near-black with a colored hue), one high-energy accent that pops on the background, an accent2 supporting color. All hex colors.`;

  try {
    const raw = await chatCompletion(
      settings.llm,
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      { json: true, temperature: 0.9, maxTokens: 1200 },
    );
    const parsed = creativeSchema.safeParse(extractJson(raw));
    if (!parsed.success) throw new Error(`Creative direction failed validation: ${parsed.error.issues[0]?.message}`);
    const p = parsed.data;
    const bg0 = isHexColor(p.palette.bg[0]) ? p.palette.bg[0] : '#0b1026';
    const bg1 = isHexColor(p.palette.bg[1]) ? p.palette.bg[1] : '#1e1440';
    const accent = isHexColor(p.palette.accent) ? p.palette.accent : CONTRAST_FALLBACK;
    const accent2 = isHexColor(p.palette.accent2) ? p.palette.accent2 : '#a78bfa';
    const clampedPoints = p.keyPoints.slice(0, 6);
    return {
      creative: {
        ...p,
        palette: { bg: [bg0, bg1], accent, accent2, text: isHexColor(p.palette.text) ? p.palette.text : '#f8fafc' },
        keyPoints: clampedPoints,
        titlePunch: (p.titlePunch || p.keyPoints[0] || 'THIS').slice(0, 40),
      },
      usedFallback: false,
    };
  } catch (err) {
    const fallback = demoCreative(title, settings.defaults.lengthSec);
    fallback.angle = `${fallback.angle} (fallback)`;
    void err;
    void clamp;
    return { creative: fallback, usedFallback: true };
  }
}
