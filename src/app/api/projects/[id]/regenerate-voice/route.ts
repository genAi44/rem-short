import { NextResponse } from 'next/server';
import { regenerateVoice } from '@/lib/agents/orchestrator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: { sceneId?: string } = {};
  try {
    body = await req.json().catch(() => ({}));
  } catch {
    body = {};
  }
  const result = await regenerateVoice(id, body.sceneId);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
