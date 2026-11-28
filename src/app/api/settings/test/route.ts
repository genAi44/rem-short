import { NextResponse } from 'next/server';
import { readSettings, writeSettings, mergeSettings } from '@/lib/store';
import { testLlmConnection } from '@/lib/llm/client';
import type { AppSettings } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Test credentials. Uses the *provided* config if sent (so users can test
    before saving), merged over the stored settings. */
export async function POST(req: Request) {
  let body: { llm?: Partial<AppSettings['llm']> } = {};
  try {
    body = await req.json().catch(() => ({}));
  } catch {
    body = {};
  }
  const current = readSettings();
  const llm = { ...current.llm, ...(body.llm ?? {}) };
  // Blank key in the test payload = use the stored key.
  if (body.llm && !body.llm.apiKey) llm.apiKey = current.llm.apiKey;
  const result = await testLlmConnection(llm);
  return NextResponse.json(result);
}
