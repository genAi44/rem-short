import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const file = path.join(process.cwd(), 'data', 'voice-test.wav');
  if (!fs.existsSync(file)) return NextResponse.json({ error: 'No sample yet' }, { status: 404 });
  const stream = fs.createReadStream(file);
  return new Response(stream as unknown as ReadableStream, {
    headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' },
  });
}
