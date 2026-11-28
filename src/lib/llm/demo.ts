import {
  FPS,
  seededHash,
  mulberry32,
  clamp,
  TRANSITIONS,
  DEFAULT_ACCENTS,
} from '@/lib/constants';
import type { CreativeDirection, SceneSpec } from '@/types';
import { framesForNarration, normalizeParams } from '@/lib/agents/spec';

/* ------------------------------------------------------------------ */
/* Keyword extraction                                                  */
/* ------------------------------------------------------------------ */

const STOPWORDS = new Set(
  `a,an,and,are,as,at,be,but,by,for,from,how,i,in,into,is,it,its,of,on,or,that,the,this,to,with,you,your,what,why,who,when,where,which,about,into,over,after,before,between,through,during,could,would,should,there,here,they,them,their,his,her,our,out,up,down,off,again,once`.split(','),
);

export function extractKeywords(title: string, max = 9): string[] {
  const words = title
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3);
  const seen = new Set<string>();
  const freq = new Map<string, number>();
  for (const raw of words) {
    const w = raw.toLowerCase();
    if (STOPWORDS.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const scored = [...freq.entries()].sort((a, b) => b[1] - a[1]);
  for (const [w] of scored) {
    seen.add(w);
    if (seen.size >= max) break;
  }
  return [...seen];
}

function titleCase(s: string): string {
  return s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x: number) => Math.round(255 * x).toString(16).padStart(2, '0');
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
}

const PALETTE_SEEDS: Array<{ bg: [string, string]; accent: string; accent2: string }> = [
  { bg: ['#070b1f', '#1b1040'], accent: '#22d3ee', accent2: '#a78bfa' },
  { bg: ['#0f0518', '#2b0f3f'], accent: '#f472b6', accent2: '#fbbf24' },
  { bg: ['#031413', '#083344'], accent: '#34d399', accent2: '#22d3ee' },
  { bg: ['#150a02', '#331607'], accent: '#fbbf24', accent2: '#fb7185' },
  { bg: ['#050816', '#0f1e4d'], accent: '#38bdf8', accent2: '#a78bfa' },
  { bg: ['#12041f', '#3b0764'], accent: '#c084fc', accent2: '#f472b6' },
];

export function demoCreative(title: string, lengthSec: number): CreativeDirection {
  const seed = seededHash(title.toLowerCase());
  const rnd = mulberry32(seed);
  const palette = PALETTE_SEEDS[Math.floor(rnd() * PALETTE_SEEDS.length)];
  const moods: CreativeDirection['mood'][] = ['mysterious', 'energetic', 'cinematic', 'epic', 'chill'];
  const mood = moods[Math.floor(rnd() * moods.length)];
  const keywords = extractKeywords(title, 5);
  const punch = keywords[0] ? titleCase(keywords[0]) : titleCase(title.split(' ')[0] ?? 'This');
  return {
    angle: ['hidden-history', 'mechanism-reveal', 'myth-vs-reality', 'scale-shift'][Math.floor(rnd() * 4)],
    tone: ['energetic documentary', 'calm explainer', 'curious explorer'][Math.floor(rnd() * 3)],
    audience: 'curious general viewers on YouTube Shorts',
    hookStrategy: 'open with an impossible-sounding fact, pay it off within 5 seconds',
    mood,
    palette: { ...palette, text: '#f8fafc' },
    keyPoints: keywords.map((k) => titleCase(k)),
    titlePunch: punch,
  };
}

/* ------------------------------------------------------------------ */
/* Script beats (deterministic, title-aware)                            */
/* ------------------------------------------------------------------ */

const HOOK_TEMPLATES = [
  (t: string) => `Stop scrolling. ${t} — and almost nobody can explain why.`,
  (t: string) => `${t}. The wildest part is what happens next.`,
  (t: string) => `Everything you were told about ${t} is missing the point.`,
  (t: string) => `Why is everyone suddenly obsessed with ${t}? Here is the real story.`,
];

const QUOTES = [
  { quote: 'What I cannot create, I do not understand.', source: 'Richard Feynman' },
  { quote: 'Somewhere, something incredible is waiting to be known.', source: 'Carl Sagan' },
  { quote: 'Everything should be made as simple as possible, but not simpler.', source: 'Albert Einstein' },
  { quote: 'The measure of intelligence is the ability to change.', source: 'Albert Einstein' },
];

export interface DemoBeat {
  narration: string;
  intent: SceneSpec['intent'];
  kind: SceneSpec['kind'];
  headline: string;
  keywords: string[];
}

export function demoBeats(title: string): DemoBeat[] {
  const clean = title.trim().replace(/[.!?]+$/, '');
  const lower = clean.charAt(0).toLowerCase() + clean.slice(1);
  const seed = seededHash(lower);
  const rnd = mulberry32(seed);
  const kw = extractKeywords(lower, 9).map(titleCase);
  const k = (i: number, fallback: string) => kw[i] ?? fallback;
  const hook = HOOK_TEMPLATES[Math.floor(rnd() * HOOK_TEMPLATES.length)](clean);

  const beats: DemoBeat[] = [
    {
      intent: 'hook',
      kind: 'kinetic-title',
      headline: clean,
      keywords: [k(0, 'THE TRUTH'), k(1, 'NOBODY SAYS')],
      narration: hook,
    },
    {
      intent: 'context',
      kind: 'orbit-map',
      headline: 'The setup',
      keywords: kw.slice(0, 6),
      narration: `To see why, look at the moving parts. ${k(0, 'The core idea')} only makes sense once you connect it to ${k(1, 'what surrounds it')} and ${k(2, 'the forces in play')}.`,
    },
    {
      intent: 'explain',
      kind: 'flow-diagram',
      headline: 'How it actually works',
      keywords: kw.slice(0, 4),
      narration: `Here is the chain. One, notice ${k(0, 'the signal')} in the system. Two, trace how it propagates. Three, find where it breaks — that is where the real story lives.`,
    },
    {
      intent: 'evidence',
      kind: 'stat-bars',
      headline: 'The data agrees',
      keywords: ['SIGNAL', 'EVIDENCE', 'PROOF'],
      narration: `And the evidence is not subtle. The effect climbs steadily as conditions align — weak at first, then unmistakable, and finally the thing you cannot unsee.`,
    },
    {
      intent: 'compare',
      kind: 'comparison',
      headline: 'Assumption vs evidence',
      keywords: ['MYTH', 'REALITY'],
      narration: `The common take is comforting but wrong. The evidence points the other way — and the gap between the two is exactly where almost everyone loses the plot.`,
    },
    {
      intent: 'summary',
      kind: 'quote-card',
      headline: 'The one-liner',
      keywords: ['REMEMBER', 'THIS'],
      narration: `Keep one thing in mind: ${k(0, 'the pattern')} rewards curiosity. The people who ask why are the ones who actually see it coming.`,
    },
    {
      intent: 'cta',
      kind: 'end-card',
      headline: 'Enjoyed this?',
      keywords: ['FOLLOW', 'MORE'],
      narration: `If this rewired something for you, follow for more thirty second deep dives — and tell me in the comments what to break down next.`,
    },
  ];
  return beats;
}

export function demoSceneSpecs(title: string, creative: CreativeDirection): SceneSpec[] {
  const seed = seededHash(title.toLowerCase() + '::scenes');
  const rnd = mulberry32(seed);
  const beats = demoBeats(title);
  const palette = creative.palette;
  const pickTransition = () => TRANSITIONS[Math.floor(rnd() * TRANSITIONS.length)];

  return beats.map((beat, index) => {
    const isCta = beat.intent === 'cta';
    const colors = {
      bg: palette.bg,
      accent: isCta ? DEFAULT_ACCENTS[index % DEFAULT_ACCENTS.length] : palette.accent,
      accent2: palette.accent2,
      text: palette.text,
    };
    const { frames } = framesForNarration(beat.narration);
    const params = normalizeParams(
      beat.kind,
      beat.kind === 'quote-card'
        ? { quote: QUOTES[Math.floor(rnd() * QUOTES.length)].quote, source: QUOTES[Math.floor(rnd() * QUOTES.length)].source }
        : beat.kind === 'end-card'
          ? { cta: 'Follow for more 30-second deep dives', handle: '@remshort', button: 'SUBSCRIBE' }
          : {},
      beat.keywords,
    );
    const sfx =
      beat.intent === 'hook' ? 'boom' : beat.intent === 'evidence' ? 'chime' : beat.intent === 'cta' ? 'success' : 'whoosh';

    return {
      id: `scene-${index + 1}-${Math.floor(rnd() * 1e6).toString(36)}`,
      index,
      kind: beat.kind,
      intent: beat.intent,
      headline: beat.headline,
      narration: beat.narration,
      keywords: beat.keywords,
      durationInFrames: frames,
      colors,
      transition: pickTransition(),
      sfx,
      params,
      codegen: {
        model: 'demo-offline',
        rationale: 'Deterministic offline scene generator (Demo provider). Connect an LLM in Settings for bespoke, title-specific visuals.',
        visualCode: demoVisualCode(beat),
      },
    };
  });
}

function demoVisualCode(beat: DemoBeat): string {
  return `import { interpolate, useCurrentFrame, spring } from 'remotion';
import { Background, ParticleField, CaptionTrack, KineticWords } from '@/remotion';

// Scene · ${beat.kind} — generated by REM//SHORT demo agent
export const Scene = () => {
  const frame = useCurrentFrame();
  return (
    <SceneRoot bg={PALETTE.bg} accent={PALETTE.accent}>
      <Background variant="${beat.kind === 'synthwave-grid' ? 'synthwave' : 'aurora'}" />
      <ParticleField count={90} seed={frame} />
      <KineticWords words={${JSON.stringify(beat.keywords.slice(0, 4))}} frame={frame} />
      <CaptionTrack />      {/* word-by-word karaoke highlight */}
    </SceneRoot>
  );
};`;
}
