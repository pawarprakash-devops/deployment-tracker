import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { DEPLOY_COLUMNS, NOT_SELF, toDeployRef } from '@/lib/deploy-refs';
import { alertHealth, alertStuck, recordHealth } from '@/lib/monitor';
import { loadPrs } from '@/lib/pr-cache';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function allowed(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // no default: without a secret nothing can run it
  const given = Buffer.from(request.headers.get('authorization') ?? ''), want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

// POST /api/cron  (Authorization: Bearer CRON_SECRET), called by .github/workflows/monitor.yaml.
// Stores one health check per environment, sends the down / stuck alerts, and reads new pull requests into the cache.
export async function POST(request: Request) {
  if (!allowed(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const started = Date.now();
  const out: Record<string, unknown> = {};
  const failed: string[] = [];
  const step = async (name: string, run: () => Promise<unknown>) => {
    try { out[name] = await run(); } catch (e) { failed.push(name); console.error(`cron ${name}:`, e); }
  };
  await step('checked', async () => (await recordHealth()).length);
  await step('healthAlerts', alertHealth);
  await step('stuckAlerts', alertStuck);
  await step('prsPending', async () => {
    const r = await pool.query(`SELECT ${DEPLOY_COLUMNS} FROM deployments WHERE ${NOT_SELF} AND notes ~ '#[0-9]{2,7}' ORDER BY started_at DESC LIMIT 5000`);
    const { pending, error } = await loadPrs(r.rows.flatMap((row) => toDeployRef(row).prs), { budget: 400, deadline: started + 35_000 });
    if (error) failed.push('github');
    return pending;
  });
  return NextResponse.json({ ...out, failed }, { status: failed.length ? 500 : 200 });
}
