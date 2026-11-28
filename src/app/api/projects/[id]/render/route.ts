import { NextResponse } from 'next/server';
import { readProject, writeProject } from '@/lib/store';
import { renderProject } from '@/lib/pipeline/render';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  if (project.status !== 'ready') {
    return NextResponse.json({ error: 'Project is not ready yet — wait for the pipeline.' }, { status: 409 });
  }
  if (project.render.status === 'rendering') {
    return NextResponse.json({ error: 'Render already in progress' }, { status: 409 });
  }
  project.render = { status: 'rendering', progress: 1, file: null, error: null };
  writeProject(project);
  void renderProject(id).catch(() => {
    /* render failures are persisted onto the project */
  });
  return NextResponse.json({ ok: true });
}
