import { NextResponse } from 'next/server';
import { readSettings } from '@/lib/store';
import { listRemoteModels } from '@/lib/llm/client';
import type { AppSettings } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * List the models exposed by an OpenAI-compatible /models endpoint. Uses the
 * *provided* config if sent (so the UI can list models before saving), merged
 * over the stored settings — a blank apiKey in the payload keeps the stored
 * key, mirroring /api/settings/test.
 */
export async function POST(req: Request) {
  let body: { llm?: Partial<AppSettings['llm']> } = {};
  try {
    body = await req.json().catch(() => ({}));
  } catch {
    body = {};
  }
  const current = readSettings();
  const llm = { ...current.llm, ...(body.llm ?? {}) };
  if (body.llm && !body.llm.apiKey) llm.apiKey = current.llm.apiKey;

  if (!llm.apiKey?.trim()) {
    return NextResponse.json({
      ok: false,
      message: 'API key is empty — paste your key first (blank keeps the stored one once saved).',
    });
  }
  try {
    const models = await listRemoteModels(llm);
    if (!models.length) {
      return NextResponse.json({ ok: true, models: [], message: 'Connected, but the router returned no models.' });
    }
    return NextResponse.json({ ok: true, models });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({
      ok: false,
      message: `${message} — is FreeLLMAPI running at ${llm.baseUrl?.trim() || 'http://localhost:3001/v1'}?`,
    });
  }
}
