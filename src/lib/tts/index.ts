import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import type { VoiceConfig } from '@/types';
import { writeWavFromS16, writeWavFloat, wavDurationSeconds } from '@/lib/audio/wav';

export interface SynthesisOutput {
  file: string; // absolute path
  durationSec: number;
}

/** ElevenLabs — requests raw 24kHz s16 mono PCM, wrapped as WAV locally. */
async function synthesizeElevenLabs(text: string, voice: VoiceConfig, outPath: string): Promise<SynthesisOutput> {
  if (!voice.apiKey.trim()) throw new Error('ElevenLabs API key is empty — add it in Settings → Voice.');
  if (!voice.voiceId.trim()) throw new Error('ElevenLabs voice id is empty — pick a voice in Settings → Voice.');

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice.voiceId)}?output_format=pcm_24000`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': voice.apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/pcm',
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.text()).slice(0, 300);
    } catch {
      /* ignore */
    }
    throw new Error(`ElevenLabs ${res.status}: ${detail || 'request failed'}`);
  }
  const pcm = Buffer.from(await res.arrayBuffer());
  writeWavFromS16(outPath, pcm, 24000, 1);
  return { file: outPath, durationSec: wavDurationSeconds(outPath) };
}

/** Kokoro — local neural TTS via kokoro-js (model downloads on first run). */
async function synthesizeKokoro(text: string, voice: VoiceConfig, outPath: string): Promise<SynthesisOutput> {
  let KokoroTTS: { from_pretrained: (model: string, opts: Record<string, unknown>) => Promise<{
    generate: (text: string, opts: { voice: string }) => Promise<{ audio: Float32Array; sampling_rate: number }>;
  }> };
  try {
    // Runtime-only import: kokoro-js is an optional dependency, never bundled at build time.
    const mod = await (Function('return import("kokoro-js")')() as Promise<{
      KokoroTTS: typeof KokoroTTS;
    }>);
    KokoroTTS = mod.KokoroTTS;
  } catch {
    throw new Error(
      'kokoro-js is not installed. Run `npm install kokoro-js` in the project root (first run downloads a ~90MB voice model).',
    );
  }
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
    dtype: 'q8',
    device: 'cpu',
  });
  const audio = await tts.generate(text, { voice: voice.kokoroVoice || 'af_heart' });
  writeWavFloat(outPath, [audio.audio], audio.sampling_rate);
  return { file: outPath, durationSec: wavDurationSeconds(outPath) };
}

/** eSpeak NG — fully offline robotic-but-clear speech via the bundled helper. */
async function synthesizeEspeak(text: string, voice: VoiceConfig, outPath: string): Promise<SynthesisOutput> {
  const scriptPath = path.join(process.cwd(), 'scripts', 'espeak_tts.py');
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`eSpeak helper missing at ${scriptPath}`);
  }
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      'python3',
      [
        scriptPath,
        '--out', outPath,
        '--voice', voice.espeakVoice || 'en-us',
        '--wpm', String(voice.espeakWpm || 175),
        '--pitch', String(voice.espeakPitch ?? 52),
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] },
    );
    let stderr = '';
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('error', (err) =>
      reject(new Error(`Failed to launch python3 for eSpeak: ${err.message}`)),
    );
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`eSpeak failed (exit ${code}): ${stderr.trim().slice(0, 400)}`));
    });
    child.stdin.write(text);
    child.stdin.end();
  });
  return { file: outPath, durationSec: wavDurationSeconds(outPath) };
}

export async function synthesizeSpeech(
  text: string,
  voice: VoiceConfig,
  outPath: string,
): Promise<SynthesisOutput> {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  switch (voice.provider) {
    case 'elevenlabs':
      return synthesizeElevenLabs(text, voice, outPath);
    case 'kokoro':
      return synthesizeKokoro(text, voice, outPath);
    case 'espeak':
      return synthesizeEspeak(text, voice, outPath);
    default:
      throw new Error(`Unknown voice provider: ${(voice as VoiceConfig).provider}`);
  }
}

export const KOKORO_VOICES: Array<{ id: string; label: string }> = [
  { id: 'af_heart', label: 'Heart — US, warm female' },
  { id: 'af_bella', label: 'Bella — US, bright female' },
  { id: 'af_nicole', label: 'Nicole — US, calm female' },
  { id: 'af_sarah', label: 'Sarah — US, crisp female' },
  { id: 'am_michael', label: 'Michael — US, steady male' },
  { id: 'am_adam', label: 'Adam — US, deep male' },
  { id: 'bf_emma', label: 'Emma — British, poised female' },
  { id: 'bm_george', label: 'George — British, rich male' },
  { id: 'bf_isabella', label: 'Isabella — British, soft female' },
  { id: 'bm_lewis', label: 'Lewis — British, vivid male' },
];

export const ESPEAK_VOICES: Array<{ id: string; label: string }> = [
  { id: 'en-us', label: 'English — US' },
  { id: 'en-gb', label: 'English — UK (RP)' },
  { id: 'en-029', label: 'English — Caribbean' },
  { id: 'en-gb-scotland', label: 'English — Scottish' },
  { id: 'en-gb-x-gbcwmd', label: 'English — Welsh' },
  { id: 'en', label: 'English — default' },
];
