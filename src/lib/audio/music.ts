import { mulberry32 } from '@/lib/constants';
import { writeWavFloat } from '@/lib/audio/wav';

export type MusicMood = 'mysterious' | 'energetic' | 'cinematic' | 'chill' | 'epic';

export const MUSIC_SAMPLE_RATE = 44100;

const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Root midi notes for the 4-bar loop, one entry per bar. */
const PROGRESSIONS: Record<MusicMood, { root: number; chord: number[] }[]> = {
  mysterious: [
    { root: 45, chord: [0, 3, 7, 12] }, // Am
    { root: 41, chord: [0, 4, 7, 12] }, // F
    { root: 48, chord: [0, 4, 7, 11] }, // Cmaj7
    { root: 40, chord: [0, 4, 7, 11] }, // Emaj7 (the pull)
  ],
  energetic: [
    { root: 45, chord: [0, 3, 7, 12] }, // Am
    { root: 41, chord: [0, 4, 7, 12] }, // F
    { root: 36, chord: [0, 4, 7, 12] }, // C
    { root: 43, chord: [0, 4, 7, 12] }, // G
  ],
  cinematic: [
    { root: 45, chord: [0, 3, 7, 14] }, // Am(add9)
    { root: 41, chord: [0, 4, 7, 12] }, // F
    { root: 43, chord: [0, 4, 7, 12] }, // G
    { root: 40, chord: [0, 4, 7, 11] }, // Emaj7
  ],
  chill: [
    { root: 48, chord: [0, 4, 7, 11] }, // Cmaj7
    { root: 45, chord: [0, 3, 7, 14] }, // Am9
    { root: 41, chord: [0, 4, 7, 11] }, // Fmaj7
    { root: 38, chord: [0, 3, 7, 14] }, // Dm9
  ],
  epic: [
    { root: 45, chord: [0, 3, 7, 12] }, // Am
    { root: 41, chord: [0, 4, 7, 12] }, // F
    { root: 48, chord: [0, 4, 7, 12] }, // C
    { root: 43, chord: [0, 4, 7, 12] }, // G
  ],
};

const CUTOFF: Record<MusicMood, number> = {
  mysterious: 950,
  energetic: 2300,
  cinematic: 1600,
  chill: 1150,
  epic: 2600,
};

export interface SynthResult {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
}

export function synthesizeMusic(durationSec: number, mood: MusicMood, seed = 1337): SynthResult {
  const sr = MUSIC_SAMPLE_RATE;
  const dur = Math.max(4, durationSec);
  const n = Math.floor(dur * sr);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rnd = mulberry32(seed);
  const bars = Math.ceil(dur / 4);
  const progression = PROGRESSIONS[mood];
  const cutoff = CUTOFF[mood];
  const lpA = 1 - Math.exp((-2 * Math.PI * cutoff) / sr);

  let padLpL = 0,
    padLpR = 0,
    bassLp = 0;

  const triangle = (phase: number) => 2 * Math.abs(2 * (phase - Math.floor(phase + 0.5))) - 1;

  for (let bar = 0; bar < bars; bar++) {
    const barStart = bar * 4;
    if (barStart >= dur) break;
    const chord = progression[bar % progression.length];
    const chordFreqs = chord.chord.map((o) => midiToFreq(chord.root + o));
    const rootFreq = midiToFreq(chord.root - 12);

    /* ---- Pad: detuned triangle pairs through a one-pole lowpass ---- */
    const padVoices = chordFreqs.slice(0, 4);
    for (let i = 0; i < padVoices.length; i++) {
      const f = padVoices[i];
      const detune = 1 + (i % 2 === 0 ? 0.0035 : -0.0035);
      const amp = 0.085;
      const startS = Math.floor(barStart * sr);
      const endS = Math.min(n, Math.floor((barStart + 4.6) * sr));
      let phaseA = rnd(),
        phaseB = rnd();
      for (let s = startS; s < endS; s++) {
        const t = s / sr - barStart;
        phaseA = (phaseA + (f * detune) / sr) % 1;
        phaseB = (phaseB + (f / detune) / sr) % 1;
        const attack = Math.min(1, t / 0.9);
        const release = Math.min(1, Math.max(0, (barStart + 4.6 - s / sr) / 0.6));
        const env = attack * release;
        const sample = (triangle(phaseA) + triangle(phaseB)) * amp * env;
        padLpL += lpA * (sample - padLpL);
        padLpR += lpA * (sample * 0.94 - padLpR);
        left[s] += padLpL;
        right[s] += padLpR;
      }
    }

    /* ---- Sub bass ---- */
    const subStart = Math.floor(barStart * sr);
    const subEnd = Math.min(n, Math.floor((barStart + 4) * sr));
    let bassPhase = 0;
    const pulse = mood === 'energetic' || mood === 'epic';
    for (let s = subStart; s < subEnd; s++) {
      const t = s / sr - barStart;
      bassPhase = (bassPhase + rootFreq / sr) % 1;
      let env = Math.min(1, t / 0.08) * Math.min(1, (4 - t) / 0.25);
      if (pulse) {
        const eighth = (t * 2) % 1;
        env *= 0.72 + 0.28 * Math.pow(1 - eighth, 2.2);
      }
      bassLp += lpA * (Math.sin(2 * Math.PI * bassPhase) - bassLp);
      left[s] += bassLp * 0.17 * env;
      right[s] += bassLp * 0.17 * env;
    }

    /* ---- Arpeggio: chord tones + high root, one octave up ---- */
    const arpNotes = [...chordFreqs.map((f) => f * 2), midiToFreq(chord.root + 24)];
    const stepsPerBar = mood === 'energetic' ? 16 : 8;
    const stepDur = 4 / stepsPerBar;
    for (let step = 0; step < stepsPerBar; step++) {
      if (rnd() < 0.22) continue; // breath
      const note = arpNotes[Math.floor(rnd() * arpNotes.length)];
      const pan = Math.sin(step * 2.1 + bar) * 0.65;
      const vel = 0.1 + rnd() * 0.14;
      const noteStart = barStart + step * stepDur;
      const startS = Math.floor(noteStart * sr);
      const len = Math.floor(0.42 * sr);
      let phase = 0;
      const panL = 1 - Math.max(0, pan);
      const panR = 1 + Math.min(0, pan);
      for (let s = startS; s < Math.min(n, startS + len); s++) {
        const t = (s - startS) / sr;
        phase = (phase + note / sr) % 1;
        const env = Math.exp(-t * 7.5);
        const body = triangle(phase) * 0.7 + Math.sin(2 * Math.PI * phase * 2) * 0.18;
        const sample = body * vel * env;
        left[s] += sample * panL;
        right[s] += sample * panR;
      }
    }

    /* ---- Kick & hats for driving moods ---- */
    if (mood === 'energetic' || mood === 'epic' || mood === 'cinematic') {
      for (let beatIdx = 0; beatIdx < 4; beatIdx++) {
        const kickStart = Math.floor((barStart + beatIdx) * sr);
        const kickLen = Math.floor(0.24 * sr);
        let kphase = 0;
        for (let s = kickStart; s < Math.min(n, kickStart + kickLen); s++) {
          const t = (s - kickStart) / sr;
          const f = 120 * Math.pow(0.32, t / 0.18) + 42;
          kphase += f / sr;
          const env = Math.exp(-t * 13);
          const click = (rnd() - 0.5) * Math.exp(-t * 160) * 0.18;
          const sample = (Math.sin(2 * Math.PI * kphase) * 0.62 + click) * env;
          left[s] += sample;
          right[s] += sample;
        }
      }
      for (let half = 1; half < 8; half += 2) {
        const hatStart = Math.floor((barStart + half * 0.5) * sr);
        const hatLen = Math.floor(0.035 * sr);
        for (let s = hatStart; s < Math.min(n, hatStart + hatLen); s++) {
          const t = (s - hatStart) / sr;
          const env = Math.exp(-t * 220);
          const sample = (rnd() - 0.5) * env * 0.11;
          left[s] += sample;
          right[s] += sample;
        }
      }
    }
  }

  /* ---- Stereo cross-feedback delay for space (post-process) ---- */
  const delaySamplesL = Math.floor(0.28 * sr);
  const delaySamplesR = Math.floor(0.42 * sr);
  const dl = new Float32Array(delaySamplesL);
  const dr = new Float32Array(delaySamplesR);
  let pl = 0,
    pr = 0;
  const FEEDBACK = 0.33;
  const WET = 0.2;
  for (let s = 0; s < n; s++) {
    const xl = left[s];
    const xr = right[s];
    const dlOut = dl[pl];
    const drOut = dr[pr];
    left[s] = xl + dlOut * WET;
    right[s] = xr + drOut * WET;
    dl[pl] = xl + drOut * FEEDBACK;
    dr[pr] = xr + dlOut * FEEDBACK;
    pl = (pl + 1) % delaySamplesL;
    pr = (pr + 1) % delaySamplesR;
  }

  /* ---- Master: soft clip, fades ---- */
  const fadeIn = Math.min(Math.floor(0.7 * sr), n);
  const fadeOut = Math.min(Math.floor(2.2 * sr), n);
  const drive = 1.35;
  const master = mood === 'chill' ? 0.34 : 0.3;
  for (let s = 0; s < n; s++) {
    let fi = 1;
    if (s < fadeIn) fi = s / fadeIn;
    if (s > n - fadeOut) fi = Math.min(fi, (n - s) / fadeOut);
    left[s] = Math.tanh(left[s] * drive) * master * fi;
    right[s] = Math.tanh(right[s] * drive) * master * fi;
  }

  return { left, right, sampleRate: sr };
}

export function generateMusicFile(
  durationSec: number,
  mood: MusicMood,
  outPath: string,
  seed = 1337,
): void {
  const { left, right, sampleRate } = synthesizeMusic(durationSec, mood, seed);
  writeWavFloat(outPath, [left, right], sampleRate);
}
