import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { writeProject, readSettings, newProjectId } from '@/lib/store';
import { runPipeline } from '@/lib/agents/orchestrator';
import { FPS, VIDEO_WIDTH, VIDEO_HEIGHT } from '@/lib/constants';
import type { Project } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  let body: { title?: string; lengthSec?: number; mood?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const title = (body.title ?? '').trim().replace(/\s+/g, ' ');
  if (title.length < 3) {
    return NextResponse.json({ error: 'Give me a title — at least 3 characters.' }, { status: 400 });
  }
  if (title.length > 220) {
    return NextResponse.json({ error: 'Title is too long (max 220 characters).' }, { status: 400 });
  }

  const settings = readSettings();
  const id = newProjectId();
  const project: Project = {
    id,
    title,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    status: 'queued',
    fps: FPS,
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    lengthSec: body.lengthSec && body.lengthSec > 0 ? Math.min(120, Math.max(15, body.lengthSec)) : settings.defaults.lengthSec,
    mood: body.mood || settings.defaults.mood,
    captionStyle: settings.defaults.captionStyle ?? 'karaoke',
    creative: null,
    scenes: [],
    audio: { musicFile: null, voiceFiles: [], sfxFiles: {}, voiceDurations: [] },
    render: { status: 'idle', progress: 0, file: null, error: null },
    events: [],
    warnings: [],
    error: null,
    revision: 0,
  };
  writeProject(project);

  // Fire the eight-agent pipeline in the background; the studio UI polls.
  void runPipeline(id).catch(() => {
    /* failures are persisted onto the project itself */
  });

  return NextResponse.json({ id }, { status: 201 });
}

export async function GET() {
  const { listProjects } = await import('@/lib/store');
  return NextResponse.json({ projects: listProjects() });
}
