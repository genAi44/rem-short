import { NextResponse } from 'next/server';
import { readSettings } from '@/lib/store';
import { KOKORO_VOICES, ESPEAK_VOICES } from '@/lib/tts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Lists voices for the configured provider. ElevenLabs is queried live;
    Kokoro and eSpeak return their known catalogs. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const provider = url.searchParams.get('provider') ?? readSettings().voice.provider;

  if (provider === 'espeak') {
    return NextResponse.json({ voices: ESPEAK_VOICES, source: 'espeak-ng (offline)' });
  }
  if (provider === 'kokoro') {
    return NextResponse.json({ voices: KOKORO_VOICES, source: 'kokoro-js (local model)' });
  }
  // ElevenLabs — query the account's live voice library
  const keyParam = url.searchParams.get('apiKey');
  const apiKey = keyParam || readSettings().voice.apiKey;
  if (!apiKey) {
    return NextResponse.json({ voices: [], error: 'Add your ElevenLabs API key first.' }, { status: 400 });
  }
  try {
    const res = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const text = (await res.text()).slice(0, 200);
      return NextResponse.json({ voices: [], error: `ElevenLabs ${res.status}: ${text}` }, { status: 502 });
    }
    const data = await res.json();
    const voices = (data?.voices ?? []).map((v: { voice_id: string; name: string; labels?: Record<string, string> }) => ({
      id: v.voice_id,
      label: `${v.name}${v.labels?.accent ? ` — ${v.labels.accent}` : ''}${v.labels?.gender ? ` · ${v.labels.gender}` : ''}`,
    }));
    return NextResponse.json({ voices, source: 'elevenlabs (live)' });
  } catch (err) {
    return NextResponse.json({ voices: [], error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
