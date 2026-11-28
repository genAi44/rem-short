export const FPS = 30;
export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
export const TRANSITION_FRAMES = 14; // ~0.47s cinematic transition
export const VO_OFFSET_FRAMES = 4; // slight offset so VO lands mid fade-in
export const WORDS_PER_SECOND = 2.7;
export const MIN_SCENE_SECONDS = 2.2;
export const MAX_SCENE_SECONDS = 14;

export const TRANSITIONS = ['fade', 'slide', 'wipe', 'flip'] as const;
export type TransitionKind = (typeof TRANSITIONS)[number];

export const SFX_KINDS = [
  'whoosh',
  'pop',
  'chime',
  'boom',
  'riser',
  'tick',
  'success',
] as const;
export type SfxKind = (typeof SFX_KINDS)[number] | 'none';

export const SCENE_KINDS = [
  'kinetic-title',
  'particle-burst',
  'stat-bars',
  'orbit-map',
  'flow-diagram',
  'comparison',
  'list-reveal',
  'quote-card',
  'timeline',
  'ring-progress',
  'wave-terrain',
  'synthwave-grid',
  'keyword-galaxy',
  'big-statement',
  'checklist',
  'end-card',
] as const;
export type SceneKind = (typeof SCENE_KINDS)[number];

export const SCENE_KIND_LABEL: Record<SceneKind, string> = {
  'kinetic-title': 'Kinetic Title',
  'particle-burst': 'Particle Burst',
  'stat-bars': 'Animated Data Bars',
  'orbit-map': 'Orbital Diagram',
  'flow-diagram': 'Flow Diagram',
  'comparison': 'Versus Split',
  'list-reveal': 'List Reveal',
  'quote-card': 'Quote Card',
  'timeline': 'Timeline',
  'ring-progress': 'Radial Counter',
  'wave-terrain': 'Wave Terrain',
  'synthwave-grid': 'Synthwave Grid',
  'keyword-galaxy': 'Keyword Galaxy',
  'big-statement': 'Big Statement',
  'checklist': 'Checklist',
  'end-card': 'CTA End Card',
};

export const DEFAULT_ACCENTS = [
  '#22d3ee',
  '#a78bfa',
  '#fbbf24',
  '#34d399',
  '#fb7185',
  '#f472b6',
  '#38bdf8',
];

export function seededHash(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Relative-luminance aware contrast check used by the QC agent. */
export function luminance(hex: string): number {
  const m = hex.replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.padEnd(6, 'f');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v.trim());
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}
