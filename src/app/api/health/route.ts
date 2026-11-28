import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'rem-short',
    fps: 30,
    resolution: '1080x1920',
    codec: 'h264',
    node: process.version,
    time: new Date().toISOString(),
  });
}
