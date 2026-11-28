import { NextResponse } from 'next/server';
import { mutateProject } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: { sceneId?: string; narration?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const narration = (body.narration ?? '').trim();
  if (!body.sceneId || !narration) {
    return NextResponse.json({ error: 'sceneId and narration are required' }, { status: 400 });
  }
  if (narration.length > 600) {
    return NextResponse.json({ error: 'Narration too long (max 600 chars)' }, { status: 400 });
  }
  const updated = mutateProject(id, (p) => {
    const scene = p.scenes.find((s) => s.id === body.sceneId);
    if (scene) scene.narration = narration;
    p.revision += 1;
  });
  if (!updated) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  return NextResponse.json({ ok: true, revision: updated.revision });
}
