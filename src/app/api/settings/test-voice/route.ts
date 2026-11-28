import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { readSettings } from '@/lib/store';
import { synthesizeSpeech } from '@/lib/tts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SAMPLE_TEXT = 'This is how your voice will sound on every Short we render.';

/** Synthesizes a sample line with the stored voice config; the file is
    streamed back through /api/voice-test. */
export async function POST(req: Request) {
  let body: { voice?: Partial<ReturnType<typeof readSettings>['voice']>; text?: string } = {};
  try {
    body = await req.json().catch(() => ({}));
  } catch {
    body = {};
  }
  const current = readSettings();
  const voice = { ...current.voice, ...(body.voice ?? {}) };
  if (body.voice && !body.voice.apiKey) voice.apiKey = current.voice.apiKey;

  const dataDir = path.join(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const outPath = path.join(dataDir, 'voice-test.wav');
  try {
    const result = await synthesizeSpeech((body.text ?? SAMPLE_TEXT).slice(0, 280), voice, outPath);
    return NextResponse.json({ ok: true, durationSec: result.durationSec, url: `/api/voice-test?t=${Date.now()}` });
  } catch (err) {
    return NextResponse.json({ ok: false, message: err instanceof Error ? err.message : String(err) }, { status: 422 });
  }
}
