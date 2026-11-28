import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { projectDir } from '@/lib/store';
import type { Project } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MIME: Record<string, string> = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
};

/** Streams project assets (voice, music, sfx, preview renders) from disk. */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await ctx.params;
  // Basenames only — no path traversal.
  const safe = path.basename(file);
  if (safe !== file) return NextResponse.json({ error: 'Bad file name' }, { status: 400 });
  let dir: string;
  try {
    dir = projectDir(id);
  } catch {
    return NextResponse.json({ error: 'Invalid project id' }, { status: 400 });
  }
  const candidates = [path.join(dir, 'assets', safe), path.join(dir, safe)];
  const found = candidates.find((c) => fs.existsSync(c));
  if (!found) return NextResponse.json({ error: 'Asset not found' }, { status: 404 });

  const ext = path.extname(safe).toLowerCase();
  const stream = fs.createReadStream(found);
  const stat = fs.statSync(found);
  return new Response(stream as unknown as ReadableStream, {
    headers: {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Content-Length': String(stat.size),
      'Cache-Control': 'no-store',
      // Let the Remotion render browser fetch media cross-origin from the bundle server
      'Access-Control-Allow-Origin': '*',
    },
  });
}

export type { Project };
