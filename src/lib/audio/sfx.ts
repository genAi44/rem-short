import fs from 'node:fs';
import path from 'node:path';
import { writeWavFloat } from '@/lib/audio/wav';
import { mulberry32, seededHash } from '@/lib/constants';
import type { SfxKind } from '@/lib/constants';

export const SFX_SAMPLE_RATE = 44100;

/**
 * Fully procedural sound effects — synthesized at generation time.
 * No samples, no downloaded assets. Every whoosh is a filtered noise sweep,
 * every chime is inharmonic partials with exponential decay.
 */
export function synthesizeSfx(kind: SfxKind, seed = 7): Float32Array {
  const sr = SFX_SAMPLE_RATE;
  const rnd = mulberry32(seededHash(`sfx:${kind}:${seed}`));

  switch (kind) {
    case 'whoosh': {
      const dur = 0.72;
      const n = Math.floor(dur * sr);
      const out = new Float32Array(n);
      let bp = 0,
        lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        // sweep 240 -> 2600 -> 380 Hz
        const freq = t < 0.5 ? 240 + (2600 - 240) * Math.pow(t * 2, 1.7) : 2600 - (2600 - 380) * Math.pow((t - 0.5) * 2, 1.4);
        const bpA = 1 - Math.exp((-2 * Math.PI * freq) / sr);
        const noise = rnd() * 2 - 1;
        bp += bpA * (noise - bp);
        lp += 0.25 * (bp - lp);
        const env = Math.pow(Math.sin(Math.PI * t), 1.6);
        out[i] = lp * env * 0.9;
      }
      return out;
    }
    case 'pop': {
      const dur = 0.16;
      const n = Math.floor(dur * sr);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const f = 760 * Math.pow(0.28, t / dur) + 210;
        const env = Math.exp(-t * 26);
        const click = (rnd() * 2 - 1) * Math.exp(-t * 260) * 0.25;
        out[i] = (Math.sin(2 * Math.PI * f * t) * 0.8 + click) * env;
      }
      return out;
    }
    case 'chime': {
      const dur = 1.35;
      const n = Math.floor(dur * sr);
      const out = new Float32Array(n);
      const f0 = 659.25; // E5
      const partials = [
        { ratio: 1, gain: 0.55, decay: 5.2 },
        { ratio: 2.01, gain: 0.28, decay: 6.4 },
        { ratio: 2.94, gain: 0.16, decay: 7.6 },
        { ratio: 4.2, gain: 0.08, decay: 9 },
      ];
      for (const p of partials) {
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          out[i] += Math.sin(2 * Math.PI * f0 * p.ratio * t) * p.gain * Math.exp(-t * p.decay);
        }
      }
      return out;
    }
    case 'boom': {
      const dur = 1.5;
      const n = Math.floor(dur * sr);
      const out = new Float32Array(n);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const f = 66 * Math.pow(0.58, t / 0.9) + 34;
        const env = Math.exp(-t * 2.6);
        const sub = Math.sin(2 * Math.PI * f * t) * 0.85;
        const noise = (rnd() * 2 - 1) * Math.exp(-t * 18) * 0.5;
        lp += 0.18 * (noise - lp); // thump layer
        out[i] = (sub * env + lp) * Math.min(1, t * 240);
      }
      return out;
    }
    case 'riser': {
      const dur = 1.05;
      const n = Math.floor(dur * sr);
      const out = new Float32Array(n);
      let bp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const freq = 320 + 3100 * Math.pow(t, 2.1);
        const bpA = 1 - Math.exp((-2 * Math.PI * freq) / sr);
        const noise = rnd() * 2 - 1;
        bp += bpA * (noise - bp);
        const sweep = Math.sin(2 * Math.PI * (180 + 900 * Math.pow(t, 3)) * (i / sr)) * 0.28;
        const env = Math.pow(t, 1.8);
        out[i] = (bp * 0.75 + sweep) * env;
      }
      return out;
    }
    case 'tick': {
      const dur = 0.055;
      const n = Math.floor(dur * sr);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const sq = Math.sign(Math.sin(2 * Math.PI * 1900 * t));
        out[i] = sq * Math.exp(-t * 95) * 0.5;
      }
      return out;
    }
    case 'success': {
      const dur = 1.15;
      const n = Math.floor(dur * sr);
      const out = new Float32Array(n);
      const notes = [
        { f: 659.25, at: 0, decay: 6 }, // E5
        { f: 830.6, at: 0.14, decay: 6 }, // G#5
        { f: 987.77, at: 0.28, decay: 5 }, // B5
        { f: 1318.5, at: 0.42, decay: 4.2 }, // E6
      ];
      for (const note of notes) {
        const start = Math.floor(note.at * sr);
        for (let i = start; i < n; i++) {
          const t = (i - start) / sr;
          out[i] +=
            (Math.sin(2 * Math.PI * note.f * t) * 0.5 +
              Math.sin(2 * Math.PI * note.f * 2.01 * t) * 0.18) *
            Math.exp(-t * note.decay);
        }
      }
      return out;
    }
    default: {
      return new Float32Array(Math.floor(0.5 * sr));
    }
  }
}

/** Synthesize every requested kind once and return the file names written. */
export function generateSfxFiles(
  kinds: SfxKind[],
  assetsDir: string,
  seed = 7,
): Record<string, string> {
  fs.mkdirSync(assetsDir, { recursive: true });
  const out: Record<string, string> = {};
  for (const kind of new Set(kinds)) {
    if (kind === 'none') continue;
    const samples = synthesizeSfx(kind, seed);
    const file = `sfx-${kind}.wav`;
    writeWavFloat(path.join(assetsDir, file), [samples], SFX_SAMPLE_RATE);
    out[kind] = file;
  }
  return out;
}
