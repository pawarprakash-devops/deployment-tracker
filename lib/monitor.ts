import { alertsOn, post } from '@/lib/alerts';
import pool from '@/lib/db';
import { healthAlert, stuckAfter, type Health } from '@/lib/monitor-rules';
import { probeAll } from '@/lib/probes';

// Uptime history and the alerts that need a schedule. Tables are created on first use, like freeze_windows.

let ready: Promise<void> | null = null;
export function ensureMonitorTables(): Promise<void> {
  ready ??= pool
    .query(`
      CREATE TABLE IF NOT EXISTS health_checks (
        environment TEXT NOT NULL, checked_at TIMESTAMPTZ NOT NULL DEFAULT now(), status TEXT NOT NULL,
        status_code INTEGER, latency_ms INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS health_checks_env_time_idx ON health_checks (environment, checked_at DESC);
      CREATE TABLE IF NOT EXISTS alert_state (key TEXT PRIMARY KEY, sent_at TIMESTAMPTZ NOT NULL DEFAULT now());
    `)
    .then(() => undefined)
    .catch((e) => { ready = null; throw e; });
  return ready;
}

const KEEP_DAYS = 90;

/** Probes every environment and stores the result. */
export async function recordHealth() {
  await ensureMonitorTables();
  const results = await probeAll();
  await pool.query(
    `INSERT INTO health_checks (environment, status, status_code, latency_ms)
     SELECT * FROM unnest($1::text[], $2::text[], $3::int[], $4::int[])`,
    [results.map((r) => r.environment), results.map((r) => r.status), results.map((r) => r.statusCode), results.map((r) => r.latencyMs)]);
  await pool.query(`DELETE FROM health_checks WHERE checked_at < now() - make_interval(days => $1)`, [KEEP_DAYS]);
  return results;
}

const mark = (key: string) => pool.query('INSERT INTO alert_state (key) VALUES ($1) ON CONFLICT (key) DO UPDATE SET sent_at = now()', [key]);

/** Production only: lower environments are stopped on a schedule. An environment that was never up is not "down". */
export async function alertHealth(): Promise<number> {
  if (!alertsOn()) return 0;
  const r = await pool.query<{ environment: string; recent: Health[]; codes: (number | null)[]; ms: number[]; sent_at: string | null }>(`
    SELECT h.environment, array_agg(h.status ORDER BY h.checked_at DESC) AS recent, array_agg(h.status_code ORDER BY h.checked_at DESC) AS codes,
           array_agg(h.latency_ms ORDER BY h.checked_at DESC) AS ms, max(a.sent_at) AS sent_at
    FROM (SELECT *, row_number() OVER (PARTITION BY environment ORDER BY checked_at DESC) AS n FROM health_checks WHERE checked_at > now() - interval '3 hours') h
    JOIN environments e ON e.name = h.environment AND e.is_production
    LEFT JOIN alert_state a ON a.key = 'down:' || h.environment
    WHERE h.n <= 2 AND EXISTS (SELECT 1 FROM health_checks up WHERE up.environment = h.environment AND up.status = 'HEALTHY')
    GROUP BY h.environment`);
  let sent = 0;
  for (const x of r.rows) {
    const what = healthAlert(x.recent, !!x.sent_at);
    if (what === 'down') {
      const why = x.recent[0] === 'OFFLINE' ? 'is not responding' : (x.codes[0] ?? 0) >= 400 ? `is returning errors (HTTP ${x.codes[0]})` : `is responding slowly (${x.ms[0]} ms)`;
      if (await post(`🔴 *${x.environment}* ${why}. Two checks in a row failed.`)) { await mark(`down:${x.environment}`); sent++; }
    } else if (what === 'recovered') {
      const mins = Math.round((Date.now() - new Date(x.sent_at!).getTime()) / 60_000);
      if (await post(`🟢 *${x.environment}* is healthy again (${x.ms[0]} ms), about ${mins} min after the alert.`)) { await pool.query('DELETE FROM alert_state WHERE key = $1', [`down:${x.environment}`]); sent++; }
    }
  }
  return sent;
}

/** One message per deploy that has been open too long, any environment. */
export async function alertStuck(): Promise<number> {
  if (!alertsOn()) return 0;
  const r = await pool.query<{ id: string; environment: string; status: string; minutes: number; ticket_link: string | null; requested_by: string | null; notes: string | null }>(`
    SELECT d.id, d.environment, d.status, d.ticket_link, d.requested_by, d.notes,
           (EXTRACT(EPOCH FROM now() - CASE WHEN d.status ~* 'progress' THEN COALESCE(d.approved_at, d.started_at) ELSE d.started_at END) / 60)::int AS minutes
    FROM deployments d
    WHERE d.status ~* '(in progress|queued|awaiting approval)$' AND d.started_at > now() - interval '7 days'
      AND NOT EXISTS (SELECT 1 FROM alert_state a WHERE a.key = 'stuck:' || d.id::text || ':' || d.status)`);
  let sent = 0;
  for (const d of r.rows) {
    if (stuckAfter(d.status, d.minutes) === null) continue;
    const age = d.minutes < 120 ? `${d.minutes} min` : `${Math.round(d.minutes / 60)} h`;
    const part = /Component:\s*(\w+)/i.exec(d.notes ?? '')?.[1]?.replace(/_/g, ' ') ?? 'deploy';
    const what = /await/i.test(d.status) ? `has been waiting for approval for ${age}` : /queued/i.test(d.status) ? `has been queued for ${age}` : `has been "In Progress" for ${age} and may be stuck`;
    const link = /^https:\/\//.test(d.ticket_link ?? '') ? `\n<${d.ticket_link}|Open workflow run>` : '';
    if (await post(`⏳ *${d.environment}*: a ${part} deploy ${what}. By: ${d.requested_by || 'unknown'}${link}`)) { await mark(`stuck:${d.id}:${d.status}`); sent++; }
  }
  await pool.query(`DELETE FROM alert_state WHERE key LIKE 'stuck:%' AND sent_at < now() - interval '30 days'`);
  return sent;
}
