import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { ensureFreezeTable } from '@/lib/freeze';
import { activeFreeze } from '@/lib/monitor-rules';

export const dynamic = 'force-dynamic';

// GET /api/freeze/check?environment=QA -> { frozen, reason, ends_at, created_by }. Asked by the deploy workflows before they start.
export async function GET(request: NextRequest) {
  const environment = (request.nextUrl.searchParams.get('environment') ?? '').trim();
  if (!environment) return NextResponse.json({ error: 'environment is required' }, { status: 400 });
  try {
    await ensureFreezeTable();
    const r = await pool.query('SELECT environment, starts_at, ends_at, reason, created_by FROM freeze_windows WHERE cancelled_at IS NULL AND starts_at <= now() AND ends_at > now() ORDER BY ends_at DESC');
    const w = activeFreeze(r.rows, environment, Date.now());
    return NextResponse.json({ environment, frozen: !!w, reason: w?.reason ?? null, ends_at: w?.ends_at ?? null, created_by: w?.created_by ?? null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('freeze check:', e);
    return NextResponse.json({ error: 'Failed to check freeze windows' }, { status: 500 });
  }
}
