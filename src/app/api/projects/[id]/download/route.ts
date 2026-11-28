import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { readProject, projectDir } from '@/lib/store';
import { slugify } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let project;
  try {
    project = readProject(id);
  } catch {
    return NextResponse.json({ error: 'Invalid project id' }, { status: 400 });
  }
  if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  const file = path.join(projectDir(id), project.render.file ?? 'output.mp4');
  if (project.render.status !== 'done' || !fs.existsSync(file)) {
    return NextResponse.json({ error: 'MP4 not rendered yet — hit “Render MP4” first.' }, { status: 404 });
  }
  const stream = fs.createReadStream(file);
  const stat = fs.statSync(file);
  const filename = `${slugify(project.title) || 'rem-short'}-short.mp4`;
  return new Response(stream as unknown as ReadableStream, {
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(stat.size),
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
