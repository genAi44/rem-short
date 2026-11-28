import { NextResponse } from 'next/server';
import { readProject, deleteProject } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    const project = readProject(id);
    if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    return NextResponse.json({ project });
  } catch {
    return NextResponse.json({ error: 'Invalid project id' }, { status: 400 });
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    const ok = deleteProject(id);
    return NextResponse.json({ ok });
  } catch {
    return NextResponse.json({ error: 'Invalid project id' }, { status: 400 });
  }
}
