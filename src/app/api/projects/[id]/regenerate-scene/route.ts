import { NextResponse } from 'next/server';
import { regenerateScene } from '@/lib/agents/orchestrator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: { sceneId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (!body.sceneId) return NextResponse.json({ error: 'sceneId is required' }, { status: 400 });
  const result = await regenerateScene(id, body.sceneId);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
