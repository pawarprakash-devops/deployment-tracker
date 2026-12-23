'use client';
// "What is being deployed" (features and modules read from pull requests), "Where is my PR?" and the uptime block.
import { useEffect, useState } from 'react';
import type { Change, Kind, Place } from '@/lib/changes';
import { useShell } from '../ctx';
import { css } from './css';
import { ago, shortVer, toDep, type DeploymentRow, type StatusKey } from './data';

interface DeployChanges {
  id: string; env: string; state: StatusKey; at: number; url: string; repos: ('frontend' | 'backend')[];
  via: { number: number; title: string; url: string }[]; changes: Change[]; total: number; missing: number; truncated: boolean;
}
interface ChangesReply { deploys: DeployChanges[]; pending: number; admin: boolean; error: string }
type Match = Change & { state: string; base: string; mergedAt: string | null; places: Place[]; notIn: string[] };
interface FindReply { q: string; matches: Match[]; total: number; pending: number }

const KIND: Record<Kind, [string, string]> = {
  feature: ['New', 'background: #e3f6ec; color: #1f7a4c'],
  fix: ['Fix', 'background: #fff0e3; color: #a04a12'],
  other: ['Change', 'background: #f1f2f5; color: #3d414c'],
};
const STATE: Partial<Record<StatusKey, [string, string]>> = {
  Running: ['Deploying now', 'background: #e3f0ff; color: #2563c9'],
  Awaiting: ['Waiting for approval', 'background: #fff0e3; color: #a04a12'],
  Queued: ['Queued', 'background: #f1f2f5; color: #3d414c'],
  Success: ['Deployed', 'background: #e3f6ec; color: #1f7a4c'],
  Failed: ['Failed', 'background: #fde8ec; color: #b4233a'],
  RolledBack: ['Rolled back', 'background: #f1f2f5; color: #3d414c'],
};
const TAG = 'height: 22px; padding: 0 8px; border-radius: 11px; font-size: 11px; font-weight: 600; display: inline-flex; align-items: center; white-space: nowrap; flex: none';
const MUTED = 'font-size: 12px; color: #646978';
const OPEN: StatusKey[] = ['Running', 'Awaiting', 'Queued'];
const FIRST = 8;
const DAY_MS = 86_400_000;
const count = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: 'no-store' });
  const j = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!r.ok || !j) throw new Error(j?.error || `HTTP ${r.status}`);
  return j;
}
/** Loads `url` again whenever it, the shell's refresh or the admin session changes. `data` stays while reloading the same url. */
function useJson<T>(url: string | null) {
  const { refreshKey } = useShell();
  const [auth, setAuth] = useState(0);
  const [got, setGot] = useState<{ url: string; data: T | null; error: string } | null>(null);
  useEffect(() => {
    const f = () => setAuth((n) => n + 1);
    window.addEventListener('tracker:auth-changed', f);
    return () => window.removeEventListener('tracker:auth-changed', f);
  }, []);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    getJson<T>(url)
      .then((data) => { if (alive) setGot({ url, data, error: '' }); })
      .catch((e: Error) => { if (alive) setGot((p) => ({ url, data: p?.url === url ? p.data : null, error: e.message })); });
    return () => { alive = false; };
  }, [url, refreshKey, auth]);
  const mine = got && got.url === url ? got : null;
  return { data: mine?.data ?? null, error: mine?.error ?? '', loading: !!url && !mine };
}

const Chevron = () => <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
const PrRef = ({ c }: { c: { number: number | null; url: string } }) => (c.number === null ? null
  : c.url ? <a className="pl-xt" href={c.url} target="_blank" rel="noopener noreferrer">#{c.number}</a> : <>#{c.number}</>);

function ChangeRow({ c }: { c: Change }) {
  const [label, tone] = KIND[c.kind];
  return (
    <li style={css('display: flex; gap: 10px; align-items: flex-start; padding: 8px 0')}>
      <span style={css(`${tone}; ${TAG}`)}>{label}</span>
      <div style={css('min-width: 0; flex: 1')}>
        <div style={css('font-size: 14px; line-height: 1.45; overflow-wrap: anywhere')}>{c.title}</div>
        {!!c.summary?.length && <ul style={css('margin: 4px 0 0; padding-left: 16px; font-size: 13px; line-height: 1.5; color: #3d414c; list-style: disc')}>{c.summary.map((s) => <li key={s}>{s}</li>)}</ul>}
        <div style={css(`${MUTED}; margin-top: 3px`)}>{c.repo === 'frontend' ? 'Frontend' : 'Backend'}{c.number !== null && <> · <PrRef c={c} /></>}{c.author && ` · ${c.author}`}</div>
      </div>
    </li>
  );
}

/** Changes grouped under their module; a change in two modules is listed once, under both names. */
function ChangeList({ changes }: { changes: Change[] }) {
  const [all, setAll] = useState(false);
  const groups = new Map<string, Change[]>();
  for (const c of all ? changes : changes.slice(0, FIRST)) {
    const k = c.modules.join(' + ');
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  return (
    <div>
      {[...groups].map(([m, list]) => (
        <div key={m} style={css('padding-top: 10px')}>
          <div style={css('font-size: 12px; font-weight: 600; color: #5b3fd6')}>{m}</div>
          <ul style={css('margin: 0; padding: 0; list-style: none')}>{list.map((c) => <ChangeRow key={`${c.repo}${c.number ?? c.title}`} c={c} />)}</ul>
        </div>
      ))}
      {changes.length > FIRST && <button type="button" className="pl-btn" style={css('margin-top: 8px')} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${changes.length}`}</button>}
    </div>
  );
}

function Gaps({ d }: { d: DeployChanges }) {
  const notes = [d.missing > 0 && `${count(d.missing, 'pull request')} still being read from GitHub`, d.truncated && 'very large promotion, so only part of it is listed'].filter(Boolean);
  return notes.length ? <p style={css(`${MUTED}; margin: 10px 0 0`)}>Not complete: {notes.join('; ')}.</p> : null;
}

/** Drawer section: what one deploy ships. */
export function DeployContents({ id, admin }: { id: string; admin: boolean }) {
  const { data, error, loading } = useJson<ChangesReply>(`/api/changes?id=${encodeURIComponent(id)}`);
  const d = data?.deploys[0];
  return (
    <div style={css('background: #f6f7f9; border-radius: 18px; padding: 16px')}>
      <div style={css(`${MUTED}; font-weight: 500`)}>What is in this deploy</div>
      {loading && <p style={css('margin: 8px 0 0; font-size: 13px')}>Reading pull requests...</p>}
      {!data && error && <p role="alert" style={css('margin: 8px 0 0; font-size: 13px; color: #b4233a')}>Could not load the changes: {error}</p>}
      {d && !d.changes.length && !d.missing && <p style={css('margin: 8px 0 0; font-size: 13px')}>No pull request was recorded for this deploy.</p>}
      {d && <><ChangeList changes={d.changes} /><Gaps d={d} /></>}
      {d && !admin && d.changes.length > 0 && <p style={css(`${MUTED}; margin: 10px 0 0`)}>Sign in as admin to see the summary of each PR description.</p>}
    </div>
  );
}

function Finder({ now, openDeploy }: { now: number; openDeploy: (id: string) => void }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const { data, error, loading } = useJson<FindReply>(q ? `/api/changes/find?q=${encodeURIComponent(q)}` : null);
  return (
    <div className="pl-card" style={css('padding: 18px 20px; border-radius: 22px')}>
      <form onSubmit={(e) => { e.preventDefault(); setQ(text.trim()); }} style={css('display: flex; gap: 10px; align-items: center; flex-wrap: wrap')}>
        <label htmlFor="pl-find" style={css('font-size: 15px; font-weight: 500')}>Where is my PR?</label>
        <input id="pl-find" value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setQ(''); }} placeholder="PR number, ticket or words from the title" style={css('height: 40px; flex: 1; min-width: 200px; box-sizing: border-box; border-radius: 20px; border: 0; padding: 0 16px; background: #e8eaef; font: 400 14px Inter, system-ui, sans-serif; color: #16181d')} />
        <button type="submit" className="pl-btn pl-dk" disabled={!text.trim()}>Find</button>
      </form>
      <div aria-live="polite">
        {loading && <p style={css('margin: 12px 0 0; font-size: 13px')}>Searching deploys...</p>}
        {error && <p role="alert" style={css('margin: 12px 0 0; font-size: 13px; color: #b4233a')}>{error}</p>}
        {data && !data.matches.length && <p style={css('margin: 12px 0 0; font-size: 13px')}>No deployed pull request matches “{data.q}”.</p>}
        {data?.matches.map((m) => (
          <div key={`${m.repo}${m.number}`} style={css('padding: 14px 0 0; margin-top: 14px; border-top: 1px solid #eef0f3')}>
            <div style={css('font-size: 14px; font-weight: 500; overflow-wrap: anywhere')}>{m.title}</div>
            <div style={css(`${MUTED}; margin-top: 2px`)}>{m.repo === 'frontend' ? 'Frontend' : 'Backend'} · <PrRef c={m} /> · {m.modules.join(', ')} · {m.state === 'MERGED' ? `merged to ${m.base}` : m.state === 'OPEN' ? 'not merged yet' : 'closed without merging'}</div>
            <div style={css('display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px')}>
              {m.places.map((p) => (
                <button key={p.env} type="button" onClick={() => openDeploy(p.deployId)} style={css('border: 0; border-radius: 14px; padding: 8px 12px; background: #e3f6ec; color: #1f7a4c; font: 500 13px Inter, system-ui, sans-serif; text-align: left; cursor: pointer')}>
                  {p.env}<span style={css('display: block; font-size: 12px; font-weight: 400')}>{ago(p.at, now)}{p.via !== null && ` · in promotion #${p.via}`}{p.port !== null && ` · as #${p.port}`}</span>
                </button>
              ))}
              {!m.places.length && <span style={css('font-size: 13px')}>No recorded deploy has carried it yet.</span>}
            </div>
            {m.places.length > 0 && m.notIn.length > 0 && <p style={css(`${MUTED}; margin: 8px 0 0`)}>Not found in: {m.notIn.join(', ')}</p>}
          </div>
        ))}
        {data && data.total > data.matches.length && <p style={css(`${MUTED}; margin: 12px 0 0`)}>Showing the newest {data.matches.length} of {data.total} matches.</p>}
        {data && data.pending > 0 && <p style={css(`${MUTED}; margin: 12px 0 0`)}>{count(data.pending, 'older pull request')} not read from GitHub yet, so some places may be missing.</p>}
      </div>
    </div>
  );
}

export function ChangesScreen({ envs, now, admin, openDeploy }: { envs: string[]; now: number; admin: boolean; openDeploy: (id: string) => void }) {
  const [env, setEnv] = useState('');
  const [mod, setMod] = useState('');
  const [limit, setLimit] = useState(20);
  const { data, error, loading } = useJson<ChangesReply>(`/api/changes?limit=${limit}${env ? `&env=${encodeURIComponent(env)}` : ''}`);
  const modules = [...new Set((data?.deploys ?? []).flatMap((d) => d.changes.flatMap((c) => c.modules)))].sort();
  const has = (c: Change) => !mod || c.modules.includes(mod);
  const live = (d: DeployChanges) => OPEN.includes(d.state) && now - d.at < 2 * DAY_MS; // older open rows never got their final status
  const shown = (data?.deploys ?? []).filter((d) => (mod ? d.changes.some(has) : true)).sort((a, b) => Number(live(b)) - Number(live(a)) || b.at - a.at);
  const sel = 'height: 40px; border-radius: 20px; border: 0; padding: 0 14px; background: #e8eaef; font: 500 13px Inter, system-ui, sans-serif; color: #16181d';
  return (
    <section className="pl-scr pl-ov" style={css('display: flex; flex-direction: column; gap: 18px')}>
      <div><h1 style={css('margin: 0; font-size: 30px; font-weight: 500; letter-spacing: -0.02em')}>Changes</h1><p style={css('margin: 6px 0 0; font-size: 15px; color: #646978')}>The features and modules in each deploy, and where they are going. Read from the pull requests.</p></div>
      <Finder now={now} openDeploy={openDeploy} />
      <div style={css('display: flex; gap: 8px; flex-wrap: wrap')}>
        <span className="pl-selw"><select className="pl-sel" aria-label="Environment" value={env} onChange={(e) => { setEnv(e.target.value); setMod(''); }} style={css(sel)}><option value="">All environments</option>{envs.map((e) => <option key={e}>{e}</option>)}</select><Chevron /></span>
        <span className="pl-selw"><select className="pl-sel" aria-label="Module" value={mod} onChange={(e) => setMod(e.target.value)} style={css(sel)}><option value="">All modules</option>{modules.map((m) => <option key={m}>{m}</option>)}</select><Chevron /></span>
      </div>
      {error && <div role="alert" style={css('background: #fde8ec; color: #b4233a; border-radius: 18px; padding: 10px 16px; font-size: 13px')}>Could not load changes: {error}</div>}
      {data?.error && <div role="status" style={css('background: #fff0e3; color: #a04a12; border-radius: 18px; padding: 10px 16px; font-size: 13px')}>{data.error}, so some changes are missing.</div>}
      {loading && <div className="pl-card" style={css('padding: 40px; text-align: center; color: #646978; font-size: 14px')}>Reading pull requests from GitHub...</div>}
      {data && !shown.length && <div className="pl-card" style={css('padding: 40px; text-align: center; color: #646978; font-size: 14px')}>No deploys with a pull request match.</div>}
      {shown.map((d) => {
        const [label, tone] = (live(d) || !OPEN.includes(d.state) ? STATE[d.state] : null) ?? ['No final status', 'background: #f1f2f5; color: #3d414c'];
        const list = d.changes.filter(has);
        return (
          <article key={d.id} className="pl-card" style={css('padding: 16px 20px; border-radius: 22px')}>
            <div style={css('display: flex; gap: 8px 12px; align-items: center; flex-wrap: wrap')}>
              <button type="button" className="pl-lnk2" style={css('font-size: 16px')} onClick={() => openDeploy(d.id)}>{d.env}</button>
              <span style={css(`${tone}; ${TAG}`)}>{label}</span>
              <span style={css(MUTED)}>{d.repos.length === 2 ? 'Frontend and backend' : d.repos[0] === 'frontend' ? 'Frontend' : 'Backend'} · {ago(d.at, now)} · {count(list.length, 'change')}{mod && ` in ${mod}`}</span>
              {d.url && <a className="pl-xt" style={css('margin-left: auto; font-size: 13px')} href={d.url} target="_blank" rel="noopener noreferrer">Workflow run</a>}
            </div>
            {d.via.map((p) => <div key={p.number} style={css(`${MUTED}; margin-top: 4px`)}>Promotion <PrRef c={p} />: {p.title}</div>)}
            <ChangeList changes={list} />
            <Gaps d={d} />
          </article>
        );
      })}
      {data && data.deploys.length >= limit && limit < 60 && <button type="button" className="pl-btn" style={css('align-self: center')} onClick={() => setLimit(limit + 20)}>Load more</button>}
      {data && !admin && <p style={css(`${MUTED}; margin: 0`)}>Sign in as admin to also see a summary of each PR description.</p>}
    </section>
  );
}

/** Drawer section: how to undo a deploy. The tracker only links to the workflow, so GitHub records who ran it. */
export function RollbackHelp({ b, now }: { b: { id: string; failed: boolean; url: string; cluster: string; part: string }; now: number }) {
  const { data, error, loading } = useJson<{ deployment: DeploymentRow | null }>(`/api/deployments/last-good?id=${encodeURIComponent(b.id)}`);
  const last = data?.deployment ? toDep(data.deployment) : null;
  const ver = last ? shortVer(last.ver) : '';
  return (
<div style={css(`background: ${b.failed ? '#fde8ec' : '#f6f7f9'}; border-radius: 18px; padding: 16px; display: flex; flex-direction: column; gap: 10px; font-size: 13px; line-height: 1.5`)}>
<span style={css("font-size: 14px; font-weight: 500")}>{b.failed ? 'This deploy failed. Need to roll back?' : 'Need to roll back this deploy?'}</span>
{loading ? <span>Looking up the last good deploy...</span> : !data ? <span role="alert">Could not look up the last good deploy: {error}</span> : last ? (
<span>Last good deploy: <b style={css("font-weight: 500")}>{ago(last.at, now)}</b>, {last.branch}{ver && ver !== 'v0.0.0' && ver !== last.branch && ` ${ver}`}{last.prs.map((p) => <span key={p.label}>, {p.url ? <a className="pl-xt" href={p.url} target="_blank" rel="noopener noreferrer">{p.label}</a> : p.label}</span>)}, by {last.by}. {last.url && <a className="pl-xt" href={last.url} target="_blank" rel="noopener noreferrer">Open that run</a>}</span>
) : <span>No earlier successful deploy is recorded for this environment.</span>}
{b.url ? (<>
<span>In the workflow choose <b>Run workflow</b>, then action <code>rollback</code>{b.cluster && <>, cluster <code style={css("overflow-wrap: anywhere")}>{b.cluster}</code></>} and deploy_to <code>{b.part}</code>. A rollback does not undo database migrations.</span>
{b.part !== 'frontend' && b.failed && <span><b>Check what is running first.</b> The backend rollback switches to the newest release that is not running. If this failed release never went live, that is the failed one.</span>}
<a className="pl-btn pl-xb" style={css("align-self: flex-start; background: #fff")} href={b.url} target="_blank" rel="noopener noreferrer">Open rollback workflow</a>
</>) : <span>The LMS workflow has no rollback action. Deploy the last good version again instead.</span>}
</div>
  );
}

// ---- uptime -------------------------------------------------------------------------------------------
export interface Uptime { environment: string; day: number | null; week: number | null; month: number | null; ms: number | null; since: string; days: { date: string; pct: number }[]; deploy: { at: string; before: number; after: number } | null }

const pct = (n: number | null) => (n === null ? '–' : `${n === 100 ? 100 : n.toFixed(n > 99 ? 2 : 1)}%`);

/** Drawer section: stored health checks of one environment. */
export function UptimeBlock({ env }: { env: string }) {
  const { data, error, loading } = useJson<{ environments: Uptime[] }>('/api/uptime');
  const u = data?.environments.find((x) => x.environment === env);
  const slower = u?.deploy && u.deploy.after > u.deploy.before * 1.5 && u.deploy.after - u.deploy.before > 200;
  return (
    <div style={css('background: #f6f7f9; border-radius: 18px; padding: 16px')}>
      <div style={css(`${MUTED}; font-weight: 500`)}>Uptime</div>
      {loading ? <p style={css('margin: 8px 0 0; font-size: 13px')}>Loading...</p> : !data && error ? <p role="alert" style={css('margin: 8px 0 0; font-size: 13px; color: #b4233a')}>Could not load uptime: {error}</p>
        : !u ? <p style={css('margin: 8px 0 0; font-size: 13px')}>No checks stored yet for this environment.</p> : (<>
          <div style={css('display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 8px')}>
            {([['24 hours', pct(u.day)], ['7 days', pct(u.week)], ['30 days', pct(u.month)], ['Response', u.ms === null ? '–' : `${u.ms} ms`]] as const).map(([k, val]) => <div key={k}><div style={css('font-size: 15px; font-weight: 500')}>{val}</div><div style={css(MUTED)}>{k}</div></div>)}
          </div>
          <div style={css('display: flex; gap: 3px; margin-top: 12px')} role="img" aria-label={`Daily uptime: ${u.days.map((d) => `${d.date} ${d.pct}%`).join(', ')}`}>
            {u.days.map((d) => <span key={d.date} title={`${d.date}: ${d.pct}%`} style={css(`flex: 1; max-width: 26px; height: 22px; border-radius: 4px; background: ${d.pct >= 99.5 ? '#45b98a' : d.pct >= 95 ? '#f5a06a' : '#e0405a'}`)}></span>)}
          </div>
          <div style={css(`${MUTED}; margin-top: 6px`)}>Checked since {new Date(u.since).toLocaleDateString('en-GB')}{u.days.length > 1 && ', one bar per day'}</div>
          {u.deploy && <div style={css(`font-size: 13px; margin-top: 8px; color: ${slower ? '#b4233a' : '#3d414c'}`)}>Last deploy: {u.deploy.before} ms before, {u.deploy.after} ms after{slower && '. Slower since the deploy'}</div>}
        </>)}
    </div>
  );
}

