import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { landedByEnv, parseTitle, placesOf, prKey, toChange, type RepoKey } from '@/lib/changes';
import { DEPLOY_COLUMNS, NOT_SELF, toDeployRef } from '@/lib/deploy-refs';
import { cachedPrs, loadPrs } from '@/lib/pr-cache';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_MATCHES = 10;

// GET /api/changes/find?q=4289 | #4289 | ICU-126 | words from the title
// Where a pull request is: the environments whose deploys carried it, directly, inside a promotion, or as a port.
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 100);
  const number = /^(?:pr)?\s*#?\s*(\d{1,7})$/i.exec(q)?.[1];
  if (!number && q.length < 3) return NextResponse.json({ error: 'Enter a PR number, a ticket or at least 3 letters' }, { status: 400 });
  try {
    const r = await pool.query(`SELECT ${DEPLOY_COLUMNS} FROM deployments WHERE ${NOT_SELF} AND (notes ~ '#[0-9]{2,7}' OR deployment_type = 'rollback' OR status ~* 'roll')
      AND status !~* '(await|queued|progress)' ORDER BY started_at DESC LIMIT 5000`);
    const deploys = r.rows.map(toDeployRef);
    // The scheduled check fills the cache; this only tops it up with the newest PRs it has not seen yet.
    let prs = await cachedPrs();
    const unseen = deploys.flatMap((d) => d.prs).filter((p, i, a) => !prs.has(prKey(p.repo, p.number)) && a.findIndex((x) => x.repo === p.repo && x.number === p.number) === i);
    let pending = unseen.length;
    if (unseen.length) {
      const top = unseen.slice(0, 60);
      const got = await loadPrs(top, { budget: 120, deadline: Date.now() + 10_000 });
      pending = unseen.length - top.length + got.pending;
      prs = await cachedPrs();
    }
    const words = q.toLowerCase().split(/\s+/);
    const hits = [...prs.values()].filter((p) => p.state !== 'MISSING' && (number ? p.number === Number(number) : words.every((w) => `${p.title} ${p.head}`.toLowerCase().includes(w))))
      .sort((a, b) => b.number - a.number);
    const shown = hits.slice(0, MAX_MATCHES);
    const full = shown.length ? (await loadPrs(shown.map((p) => ({ repo: p.repo, number: p.number })), { budget: 0 })).map : new Map();
    const landed = landedByEnv(deploys);
    const envsOf = (repo: RepoKey) => [...landed.keys()].filter((k) => k.endsWith(`|${repo}`)).map((k) => k.slice(0, k.lastIndexOf('|')));
    const matches = shown.map((p) => {
      const places = placesOf(p, landed, (k) => prs.get(k));
      const there = new Set(places.map((x) => x.env));
      return { ...toChange(full.get(prKey(p.repo, p.number)) ?? { ...p, body: '', files: [] }, false), title: parseTitle(p.title).text, state: p.state, base: p.base, mergedAt: p.mergedAt, places, notIn: envsOf(p.repo).filter((e) => !there.has(e) && e !== 'Other').sort() };
    });
    return NextResponse.json({ q, matches, total: hits.length, pending }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('changes find:', e);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
