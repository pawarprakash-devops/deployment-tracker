import { NextRequest, NextResponse } from 'next/server';
import { toDep, type DeploymentRow } from '@/app/(v2)/pulse/data';
import pool from '@/lib/db';
import { DEPLOY_COLUMNS } from '@/lib/deploy-refs';

export const dynamic = 'force-dynamic';

// GET /api/deployments/last-good?id=<deployment id> -> { deployment: row | null }
// The last successful deploy of the same part of the same environment before this one (the page itself only holds the
// latest 1,000 deploys, and production can go weeks between releases).
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id') ?? '';
  if (!/^[0-9a-f-]{1,40}$/i.test(id)) return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  try {
    const me = (await pool.query<DeploymentRow>(`SELECT ${DEPLOY_COLUMNS} FROM deployments WHERE id::text = $1`, [id])).rows[0];
    if (!me) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const part = toDep(me).part;
    const r = await pool.query<DeploymentRow>(
      `SELECT ${DEPLOY_COLUMNS} FROM deployments WHERE environment = $1 AND started_at < $2 AND status ~* '(^|\\s)success$'
         AND COALESCE(deployment_type, '') <> 'rollback' ORDER BY started_at DESC LIMIT 200`, [me.environment, me.started_at]);
    const last = r.rows.find((x) => { const p = toDep(x).part; return p === part || p === ''; });
    return NextResponse.json({ deployment: last ?? null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('last-good GET:', e);
    return NextResponse.json({ error: 'Failed to look up the last good deploy' }, { status: 500 });
  }
}
