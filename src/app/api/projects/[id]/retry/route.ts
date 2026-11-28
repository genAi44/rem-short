import { NextResponse } from 'next/server';
import { readProject, writeProject } from '@/lib/store';
import { runPipeline } from '@/lib/agents/orchestrator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const project = readProject(id);
  if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  if (project.status === 'running' || project.status === 'queued') {
    return NextResponse.json({ error: 'Pipeline is already running' }, { status: 409 });
  }
  project.status = 'queued';
  project.error = null;
  writeProject(project);
  void runPipeline(id).catch(() => {});
  return NextResponse.json({ ok: true });
}
