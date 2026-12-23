import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { isAdminRequest } from '@/lib/auth';
import { expand, looseChange, prKey, toChange, type Change } from '@/lib/changes';
import { DEPLOY_COLUMNS, NOT_SELF, toDeployRef } from '@/lib/deploy-refs';
import { broughtBefore, loadPrs } from '@/lib/pr-cache';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_CHANGES = 200; // per deploy

// GET /api/changes?limit=30&env=QA   or   ?id=<deployment id>
// The features and modules each deploy ships, read from its pull requests. Summaries of the PR descriptions are
// internal text from private repos, so they are only added for a signed-in admin.
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const id = sp.get('id'), env = sp.get('env');
  const limit = Math.min(60, Math.max(1, parseInt(sp.get('limit') || '30', 10) || 30));
  if (id && !/^[0-9a-f-]{1,40}$/i.test(id)) return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  const admin = isAdminRequest(request);
  try {
    const r = id
      ? await pool.query(`SELECT ${DEPLOY_COLUMNS} FROM deployments WHERE id::text = $1`, [id])
      : await pool.query(
        `SELECT ${DEPLOY_COLUMNS} FROM deployments
         WHERE ${NOT_SELF} AND notes ~ '#[0-9]{2,7}' AND status !~* '(cancel|reject)' AND ($2::text IS NULL OR environment = $2)
         ORDER BY started_at DESC, created_at DESC LIMIT $1`, [limit, env || null]);
    const refs = r.rows.map(toDeployRef);
    const { map, pending, error } = await loadPrs(refs.flatMap((d) => d.prs));
    const tops = refs.flatMap((d) => d.prs.map((p) => map.get(prKey(p.repo, p.number)))).filter((p) => p?.bundle).map((p) => p!);
    const before = await broughtBefore(tops);
    const deploys = refs.map((d) => {
      const changes = new Map<string, Change>();
      let missing = 0, truncated = false;
      const via: { number: number; title: string; url: string }[] = [];
      for (const p of d.prs) {
        const x = expand(p.repo, p.number, (k) => map.get(k));
        const top = map.get(prKey(p.repo, p.number));
        if (top?.bundle) via.push({ number: top.number, title: top.title, url: top.url });
        const old = before.get(prKey(p.repo, p.number));
        const fresh = x.prs.filter((pr) => pr.state !== 'MISSING' && !old?.has(pr.number));
        fresh.forEach((pr) => changes.set(prKey(pr.repo, pr.number), toChange(pr, admin)));
        x.loose.forEach((t) => changes.set(`${p.repo}:${t}`, looseChange(p.repo, t)));
        missing += x.missing.length;
        truncated ||= x.truncated;
      }
      const all = [...changes.values()];
      return { id: d.id, env: d.env, state: d.state, at: d.at, url: d.url, repos: d.repos, via, changes: all.slice(0, MAX_CHANGES), total: all.length, missing, truncated: truncated || all.length > MAX_CHANGES };
    });
    return NextResponse.json({ deploys, pending, admin, error: error ? 'GitHub did not answer for some pull requests' : '' }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('changes GET:', e);
    return NextResponse.json({ error: 'Failed to load changes' }, { status: 500 });
  }
}
