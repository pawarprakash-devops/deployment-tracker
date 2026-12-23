import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { ensureMonitorTables } from '@/lib/monitor';

export const dynamic = 'force-dynamic';

const UP = 'COALESCE(status_code, 599) < 400'; // answered without an error, even if slowly
const PCT = (since: string) => `round(100.0 * count(*) FILTER (WHERE ${UP} AND checked_at > now() - interval '${since}') / NULLIF(count(*) FILTER (WHERE checked_at > now() - interval '${since}'), 0), 2)::float`;

// GET /api/uptime: uptime per environment from the stored checks, 14 daily values, and response time around the last deploy.
export async function GET() {
  try {
    await ensureMonitorTables();
    const [totals, days, impact] = await Promise.all([
      pool.query(`SELECT environment, ${PCT('1 day')} AS day, ${PCT('7 days')} AS week, ${PCT('30 days')} AS month,
          avg(latency_ms) FILTER (WHERE ${UP} AND checked_at > now() - interval '1 day')::int AS ms, min(checked_at) AS since
        FROM health_checks WHERE checked_at > now() - interval '30 days' GROUP BY environment`),
      pool.query(`SELECT environment, to_char((checked_at AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD') AS date,
          round(100.0 * count(*) FILTER (WHERE ${UP}) / count(*), 2)::float AS pct
        FROM health_checks WHERE (checked_at AT TIME ZONE 'UTC')::date > (now() AT TIME ZONE 'UTC')::date - 14 GROUP BY 1, 2 ORDER BY 2`),
      // two hours before the last successful deploy started against two hours after it finished
      pool.query(`SELECT d.environment, d.done AS at,
          avg(h.latency_ms) FILTER (WHERE h.checked_at < d.started_at)::int AS before, count(*) FILTER (WHERE h.checked_at < d.started_at)::int AS n_before,
          avg(h.latency_ms) FILTER (WHERE h.checked_at > d.done)::int AS after, count(*) FILTER (WHERE h.checked_at > d.done)::int AS n_after
        FROM (SELECT DISTINCT ON (environment) environment, started_at, COALESCE(completed_at, started_at) AS done FROM deployments
              WHERE status ~* '(^|\\s)success$' AND started_at > now() - interval '30 days' ORDER BY environment, started_at DESC) d
        JOIN health_checks h ON h.environment = d.environment AND h.checked_at BETWEEN d.started_at - interval '2 hours' AND d.done + interval '2 hours'
        GROUP BY d.environment, d.done`),
    ]);
    const environments = totals.rows.map((t) => {
      const i = impact.rows.find((x) => x.environment === t.environment);
      return {
        ...t,
        days: days.rows.filter((d) => d.environment === t.environment).map(({ date, pct }) => ({ date, pct })),
        deploy: i && i.n_before >= 3 && i.n_after >= 3 ? { at: i.at, before: i.before, after: i.after } : null,
      };
    });
    return NextResponse.json({ environments }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
  } catch (e) {
    console.error('uptime GET:', e);
    return NextResponse.json({ error: 'Failed to load uptime' }, { status: 500 });
  }
}
