import { NextResponse } from 'next/server';
import { readSettings, maskSettings, mergeSettings } from '@/lib/store';
import type { AppSettings } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ settings: maskSettings(readSettings()) });
}

export async function PUT(req: Request) {
  let body: Partial<AppSettings>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const merged = mergeSettings(body);
  return NextResponse.json({ settings: maskSettings(merged) });
}
