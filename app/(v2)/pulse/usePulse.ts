'use client';
// View model of the Pulse design: the design's own logic (names, colours, maths), fed by live tracker data.
import { useEffect, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, SyntheticEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { useShell } from '../ctx';
import { REGIONS } from '../regions';
import { ago, fmt, initials, nextQaWindow, shortVer, took, type Dep, type Env, type Promo, type StatusKey } from './data';
import { canRollBack, rollbackWorkflow } from './rollback';
import { usePulseData } from './usePulseData';

const SCREENS = ['Overview', 'Changes', 'Environments', 'Promotions', 'History', 'Insights'] as const;
type Screen = (typeof SCREENS)[number];
const screenOf = (tab: string | null): Screen => SCREENS.find((s) => s.toLowerCase() === tab) ?? 'Overview';

// [background, text, label]
const NEUTRAL = ['#f1f2f5', '#3d414c'] as const;
const ST: Record<StatusKey, readonly [string, string, string]> = {
  Success: ['#e3f6ec', '#1f7a4c', 'Success'],
  Running: ['#e3f0ff', '#2563c9', 'Deploying'],
  Awaiting: ['#fff0e3', '#a04a12', 'Needs approval'],
  Failed: ['#fde8ec', '#b4233a', 'Failed'],
  Rejected: [...NEUTRAL, 'Rejected'],
  Cancelled: [...NEUTRAL, 'Cancelled'],
  Queued: [...NEUTRAL, 'Queued'],
  RolledBack: [...NEUTRAL, 'Rolled back'],
  Other: [...NEUTRAL, 'Other'],
  None: [...NEUTRAL, 'Never deployed'],
};
const PART = { FE: 'background: #eaf3fe; color: #2563c9', BE: 'background: #f1ecff; color: #5b3fd6', '': 'background: #f1f2f5; color: #3d414c' };
const TIER = { prod: 'Production', pre: 'Pre-prod & stage', dev: 'Dev & QA' };
const HEALTH: Record<Env['health'], { ok: boolean; label: string; chip: string; dot: string; bar: string }> = {
  ok: { ok: true, label: 'Healthy', chip: 'background: #e3f6ec; color: #1f7a4c', dot: '#34b46e', bar: 'height: 14px; background: #45b98a' },
  slow: { ok: false, label: 'Responding slowly', chip: 'background: #fde8ec; color: #b4233a', dot: '#e0405a', bar: 'height: 20px; background: #e0405a' },
  error: { ok: false, label: 'Returning errors', chip: 'background: #fde8ec; color: #b4233a', dot: '#e0405a', bar: 'height: 20px; background: #e0405a' },
  down: { ok: false, label: 'Not responding', chip: 'background: #fde8ec; color: #b4233a', dot: '#e0405a', bar: 'height: 20px; background: #e0405a' },
  unknown: { ok: true, label: 'No health check', chip: 'background: #f1f2f5; color: #3d414c', dot: '#a9adb8', bar: 'height: 8px; background: #a9adb8' },
};
const SEV = { r: ['Critical', 'background: #fde2e8; color: #9b1c3a'], h: ['High', 'background: #ffe6d1; color: #8a3f00'], y: ['Medium', 'background: #fff0c4; color: #6b4e00'], g: ['Low', 'background: #e3f1dc; color: #2f6320'] } as const;
const GLOW = { r: ['#ffd5dc', 'rgba(240,80,110,.45)', '#c3264b'], y: ['#ffe7a6', 'rgba(234,179,8,.45)', '#8a6100'], p: ['#ddd3ff', 'rgba(124,58,237,.45)', '#5b3fd0'], g: ['#d4ecc9', 'rgba(90,160,70,.45)', '#3a7326'] } as const;
const AV = ['background: #e7e3ff; color: #4b32b8', 'background: #ffe3c4; color: #8a4500', 'background: #d9f0e4; color: #1f6b47', 'background: #ffdbe3; color: #a01d3e'];
const AV2 = ['background: #fff; color: #4b32b8', 'background: #ffe3c4; color: #8a4500', 'background: #d9f0e4; color: #1f6b47'];
const REGION_ORDER = ['ap-south-1', 'us-west-1', 'eu-west-2', 'eu-central-1'];
const REGION_BAR = ['#7c5ce6', '#4aa3e6', '#2fb8a6', '#f2a05a'];
const REGION_TEXT = ['#5b3fd0', '#1f6fb0', '#127a6e', '#a8550c'];
const RING = 263.9;
const HIST_PAGE = 25;
const DAY_MS = 86_400_000;
const SNOOZE_KEY = 'tracker-snoozed';

const chip = (k: StatusKey) => `background: ${ST[k][0]}; color: ${ST[k][1]}`;
const cityOf = (code: string) => REGIONS[code]?.city ?? code;
const pick = (on: boolean, base = '') => `${base}${base && on ? ' ' : ''}${on ? 'pl-on' : ''}`;
const utcDay = (at: number) => new Date(at).toISOString().slice(0, 10); // the API counts days in UTC
const dayLabel = (iso: string) => iso.slice(8, 10);
const dayLong = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const depText = (d: Dep) => `${d.branch} ${d.ver} ${d.by} ${d.prs.map((p) => p.label).join(' ')} ${d.run} ${d.env}`.toLowerCase();

type Drawer = { type: 'env'; name: string } | { type: 'dep'; id: string } | null;
type HistStatus = 'all' | 'Success' | 'Running' | 'Awaiting' | 'Failed';
const ST_OPTS: [HistStatus, string][] = [['all', 'All'], ['Success', 'Success'], ['Running', 'Deploying'], ['Awaiting', 'Needs approval'], ['Failed', 'Failed']];
type EnvTier = 'all' | Env['tier'] | 'issues';
type Range = 'today' | '7d' | '30d' | 'all';
type Attention = { key: string; kind: 'down' | 'wait' | 'branch'; tone: keyof typeof GLOW; sev: keyof typeof SEV; title: string; sub: string; btn: string; act: () => void };

function readSnoozed(): string[] {
  try {
    const j = JSON.parse(localStorage.getItem(SNOOZE_KEY) ?? 'null') as { day?: string; keys?: string[] } | null;
    return j?.day === new Date().toDateString() && Array.isArray(j.keys) ? j.keys : [];
  } catch {
    return [];
  }
}

export function usePulse() {
  const params = useSearchParams();
  const screen = screenOf(params.get('tab'));
  const { refresh: reload } = useShell();
  const data = usePulseData();
  const { deps, envs, promos, summary, now, drift } = data;
  const failed = data.probesFailed ? [...data.failed, 'live health checks'] : data.failed;

  const [tier, setTier] = useState<EnvTier>('all');
  const [envRegion, setEnvRegion] = useState('all');
  const [envQ, setEnvQ] = useState('');
  const [side, setSide] = useState<'be' | 'fe'>('be');
  const [psort, setPsort] = useState<'pipe' | 'most'>('pipe');
  const [hst, setHst] = useState<HistStatus>('all');
  const [ohst, setOhst] = useState<HistStatus>('all');
  const [histEnv, setHistEnv] = useState('all');
  const [range, setRange] = useState<Range>('all');
  const [histQ, setHistQ] = useState('');
  const [histN, setHistN] = useState(HIST_PAGE);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [modal, setModal] = useState('');
  const [pending, setPending] = useState<(() => void) | null>(null); // what to do once signed in
  const [pw, setPw] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [toast, setToast] = useState<{ text: string } | null>(null);
  const [otab, setOtab] = useState<'att' | 'appr'>('att');
  const [day, setDay] = useState(13);
  const [actRange, setActRange] = useState<7 | 14>(14);
  const [topQ, setTopQ] = useState('');
  const [snoozed, setSnoozed] = useState<string[]>(readSnoozed);

  const note = (text: string) => setToast({ text }); // a new object restarts the timer, even for the same text
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const check = () => {
      fetch('/api/auth/session', { cache: 'no-store' }).then((r) => r.json()).then((j) => setAdmin(j?.role === 'admin')).catch(() => setAdmin(false));
    };
    check();
    window.addEventListener('tracker:auth-changed', check);
    return () => window.removeEventListener('tracker:auth-changed', check);
  }, []);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setDrawer(null);
      setModal('');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---- navigation (each screen has its own URL) ----
  const go = (to: Screen) => {
    setDrawer(null);
    if (to !== screen) window.history.pushState(null, '', to === 'Overview' ? '/' : `/?tab=${to.toLowerCase()}`);
  };
  const goHistory = (f: { st?: HistStatus; env?: string; q?: string } = {}) => {
    setHst(f.st ?? 'all');
    setHistEnv(f.env ?? 'all');
    setHistQ(f.q ?? '');
    setRange('all');
    setHistN(HIST_PAGE);
    go('History');
  };
  const goAwait = () => goHistory({ st: 'Awaiting' });
  const openEnv = (name: string) => () => { setDrawer({ type: 'env', name }); setTopQ(''); };
  const openDep = (id: string) => () => { setDrawer({ type: 'dep', id }); setTopQ(''); };
  const needAdmin = (why: string, then: () => void) => {
    if (admin) { then(); return; }
    setPending(() => then);
    setPw('');
    setModal(why);
  };
  // The run opens through a real link in the page (ExtLink); this only says what happened.
  const openRun = (d: Dep, msg: string) => {
    note(d.url ? msg : 'No workflow link was recorded for this deploy');
  };
  // The tracker only records deploys. The approval itself is a GitHub environment review on the run.
  const decide = (d: Dep, ok: boolean) => openRun(d, `${ok ? 'Approve' : 'Reject'} it on GitHub: review run ${d.run ? `#${d.run}` : 'page'} opened`);

  const depItem = (d: Dep) => ({
    env: d.env, part: d.part || '–', partStyle: PART[d.part], branch: d.branch || '—', short: shortVer(d.ver), by: d.by,
    runTxt: d.run ? `#${d.run}` : 'No run link', runUrl: d.url, prs: d.prs,
    dur: d.st === 'Running' || d.st === 'Awaiting' || d.st === 'Queued' ? '—' : took(d.secs), when: ago(d.at, now),
    stStyle: chip(d.st), stLabel: d.st === 'Other' ? d.rawStatus : ST[d.st][2], open: openDep(d.id), approve: () => decide(d, true),
  });

  // ---- environments ----
  const never = (e: Env) => e.last === 'None';
  const unwell = (e: Env) => !HEALTH[e.health].ok || never(e);
  const issue = (e: Env) => unwell(e) || !!e.note;
  const healthy = envs.filter((e) => e.health === 'ok' && !never(e)).length;
  const down = envs.filter((e) => e.health === 'down');
  const msText = (e: Env) => (e.ms === null ? (data.probing ? 'Checking' : data.noProbes ? 'Not available' : 'No check') : `${fmt(e.ms)} ms`);
  const partAge = (branch: string, at: number) => (at ? ago(at, now) : branch ? 'age not recorded' : 'not deployed');
  const envItem = (e: Env) => ({
    name: e.name, prod: e.tier === 'prod', region: `${cityOf(e.region)} · ${e.region}`, note: e.note, hasNote: !!e.note, ms: msText(e),
    hStyle: HEALTH[e.health].chip, hDot: `background: ${HEALTH[e.health].dot}`,
    fe: e.fe || '—', feAge: partAge(e.fe, e.feAt), be: e.be || '—', beAge: partAge(e.be, e.beAt),
    lStyle: chip(e.last), lLabel: ST[e.last][2], lAge: ago(e.lastAt, now), open: openEnv(e.name),
  });
  const eq = envQ.trim().toLowerCase();
  const shownEnvs = envs.filter((e) => (tier === 'all' || (tier === 'issues' ? issue(e) : e.tier === tier)) && (envRegion === 'all' || e.region === envRegion) && (!eq || `${e.name} ${e.fe} ${e.be}`.toLowerCase().includes(eq)));
  const tiers: [EnvTier, string][] = [['all', 'All'], ['prod', 'Production'], ['pre', 'Pre-prod & stage'], ['dev', 'Dev & QA'], ['issues', 'Needs attention']];
  const regionCodes = [...REGION_ORDER, ...envs.map((e) => e.region).filter((r) => !REGION_ORDER.includes(r))].filter((r, i, a) => a.indexOf(r) === i && envs.some((e) => e.region === r));

  // ---- promotions ----
  const val = (p: Promo, s: 'be' | 'fe' = side) => p[s];
  const known = (s: 'be' | 'fe') => promos.filter((p) => p[s] !== null);
  const rows = known(side);
  const maxBehind = Math.max(1, ...rows.map((p) => val(p) ?? 0));
  const promoItem = (p: Promo) => {
    const n = val(p) ?? -2;
    return {
      from: p.from, fromB: p.fromB, to: p.to, toB: p.toB,
      label: n === -1 ? 'Branch missing' : n < 0 ? 'Could not compare' : n === 0 ? 'In sync' : `${plural(n, 'commit')} behind`,
      chip: chip(n < 0 ? 'Failed' : n === 0 ? 'Success' : 'Awaiting'),
      bar: n <= 0 ? 'width: 0' : `width: ${Math.max(2, Math.round((n / maxBehind) * 100))}%; background: #f5a06a`,
      txt: `${p.from} → ${p.to}`, open: openEnv(envs.some((e) => e.name === p.to) ? p.to : p.from),
    };
  };
  const rank = (p: Promo) => ((val(p) ?? -2) < 0 ? 1e9 : val(p)!);
  const promoRows = (psort === 'most' ? rows.slice().sort((a, b) => rank(b) - rank(a)) : rows).map(promoItem);
  const beRows = known('be');
  const behind = beRows.filter((p) => p.be! > 0).sort((a, b) => b.be! - a.be!).slice(0, 3);
  const broken = promos.filter((p) => p.be === -1 || p.fe === -1);
  const sideFailed = (s: 'be' | 'fe') => !!drift && !drift[s];
  const promoFor = screen === 'Promotions' ? side : 'be';
  const promoMsg = !drift ? 'Comparing branches on GitHub...' : sideFailed(promoFor) ? 'Could not load promotions from GitHub.' : known(promoFor).length ? '' : 'No promotion pairs are set up.';

  // ---- deploys ----
  const awaiting = deps.filter((d) => d.st === 'Awaiting');
  const awaitN = summary?.awaiting_approval ?? awaiting.length;
  const appr = awaiting.slice(0, 4);
  const apprEnvs = [...new Set(appr.map((d) => d.env))];
  const oldestWait = awaiting.length ? ago(awaiting[awaiting.length - 1].at, now) : '';
  const run = deps.find((d) => d.st === 'Running' && now - d.at < DAY_MS / 4);
  let runTimes = { runProgress: '', runBar: 'width: 0' };
  if (run) {
    const same = deps.filter((d) => d.st === 'Success' && d.part === run.part && d.env === run.env && d.secs > 0).slice(0, 20);
    const avg = same.length ? same.reduce((a, d) => a + d.secs, 0) / same.length : 0;
    const el = Math.max(0, (now - run.at) / 1000);
    const elapsed = `${Math.round(el / 60)}m`;
    runTimes = avg
      ? { runProgress: `${elapsed} of ~${Math.max(1, Math.round(avg / 60))}m usual for ${run.part} on ${run.env}`, runBar: `width: ${Math.min(95, Math.round((el / avg) * 100))}%` }
      : { runProgress: `${elapsed} so far, no earlier run to compare`, runBar: 'width: 0' };
  }

  // the newest finished deploy of each part of each environment, when that deploy failed
  const seen = new Set<string>();
  const failedNow = deps.filter((d) => {
    const k = `${d.env}|${d.part}`;
    if (seen.has(k) || (d.st !== 'Success' && d.st !== 'Failed')) return false;
    seen.add(k);
    return d.st === 'Failed';
  });

  // ---- needs your eyes ----
  const all: Attention[] = [];
  envs.filter((e) => !HEALTH[e.health].ok).forEach((e) => all.push({
    key: `down:${e.name}`, kind: 'down', tone: 'r', sev: e.health === 'down' ? 'r' : 'h', btn: 'Open', act: openEnv(e.name),
    title: `${e.name} is ${e.health === 'down' ? 'not responding' : e.health === 'slow' ? 'responding slowly' : 'returning errors'}`,
    sub: `${e.health === 'error' ? e.message : `Health check took ${fmt(e.ms ?? 0)} ms`} · ${e.region}${e.lastAt ? ` · last deploy ${ago(e.lastAt, now)}` : ''}`,
  }));
  if (awaitN) all.push({
    key: 'wait', kind: 'wait', tone: 'y', sev: 'y', btn: 'Review', act: goAwait,
    title: `${plural(awaitN, 'deploy')} waiting for approval`, sub: awaiting.length ? `Latest on ${awaiting[0].env} · oldest ${oldestWait}` : 'See history',
  });
  broken.forEach((p) => all.push({
    key: `branch:${p.toB}`, kind: 'branch', tone: 'p', sev: 'h', btn: 'Open', act: () => go('Promotions'), title: `${p.to} can’t be promoted`, sub: `${p.why} · from ${p.from}`,
  }));
  failedNow.forEach((d) => all.push({
    key: `fail:${d.id}`, kind: 'down', tone: 'r', sev: 'h', btn: 'View', act: openDep(d.id), title: `Deploy failed on ${d.env}`, sub: [`${d.part} ${d.branch} ${shortVer(d.ver)}`.trim(), d.by, ago(d.at, now)].join(' · '),
  }));
  envs.filter(never).forEach((e) => all.push({
    key: `never:${e.name}`, kind: 'branch', tone: 'g', sev: 'g', btn: 'Open', act: openEnv(e.name), title: `${e.name} has never been deployed`, sub: `No runs recorded · ${e.region}`,
  }));
  const snooze = (keys: string[]) => {
    setSnoozed(keys);
    try { localStorage.setItem(SNOOZE_KEY, JSON.stringify({ day: new Date().toDateString(), keys })); } catch { /* private mode: snooze lasts until reload */ }
  };
  const att = all.filter((a) => !snoozed.includes(a.key)).map((a) => {
    const g = GLOW[a.tone];
    return {
      title: a.title, sub: a.sub, btn: a.btn, act: a.act, isDown: a.kind === 'down', isWait: a.kind === 'wait', isBranch: a.kind === 'branch', sev: SEV[a.sev][0], sevStyle: SEV[a.sev][1],
      glow: `background: radial-gradient(circle at 50% 40%, #ffffff 0%, ${g[0]} 65%); box-shadow: 0 8px 18px -6px ${g[1]}, inset 0 0 0 1px rgba(255,255,255,.9); color: ${g[2]}`,
      snooze: () => { snooze([...snoozed, a.key]); note('Snoozed for today'); },
    };
  });
  const nSnoozed = all.length - att.length;

  // ---- totals and activity ----
  const days = summary?.days ?? [];
  const maxDay = Math.max(1, ...days.map((d) => d.total));
  const okN = summary?.success ?? 0, failN = summary?.failed ?? 0, totalN = summary?.total ?? 0;
  const otherN = Math.max(0, totalN - okN - failN);
  const rate = okN + failN ? ((okN / (okN + failN)) * 100).toFixed(1).split('.') : null;
  const active = days.filter((d) => d.total > 0);
  const pts = active.map((d, i) => `${Math.round(i * (260 / Math.max(1, active.length - 1)))} ${Math.round(Math.min(66, 66 - ((d.success / d.total - 0.6) / 0.4) * 60))}`);
  const spark = pts.length > 1 ? `M${pts.join(' L')}` : 'M0 66 L260 66';
  const t14 = days.reduce((a, d) => a + d.total, 0), o14 = days.reduce((a, d) => a + d.success, 0);
  const lastDay = Math.max(0, days.length - 1);
  const delta = (days[lastDay]?.total ?? 0) - (days[lastDay - 1]?.total ?? 0);
  const a0 = actRange === 7 ? Math.max(0, days.length - 7) : 0;
  const sel = Math.min(lastDay, Math.max(a0, day));
  const sd = days[sel];
  const count0 = (n: number) => (summary ? fmt(n) : '–'); // a total that failed to load never reads 0
  const arc = (n: number) => (totalN ? (n / totalN) * RING : 0);

  // ---- people ----
  const today = utcDay(now);
  const count = new Map<string, number>();
  deps.filter((d) => d.at && utcDay(d.at) === today).forEach((d) => count.set(d.by, (count.get(d.by) ?? 0) + 1));
  const people = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)!);

  // ---- history ----
  const latest = deps.slice(0, HIST_PAGE);
  const ohRows = latest.filter((d) => ohst === 'all' || d.st === ohst);
  const hq = histQ.trim().toLowerCase();
  const inRange = (d: Dep) => range === 'all' || (range === 'today' ? utcDay(d.at) === today : now - d.at <= (range === '7d' ? 7 : 30) * DAY_MS);
  const hist = screen === 'History' ? deps.filter((d) => (hst === 'all' || d.st === hst) && (histEnv === 'all' || d.env === histEnv) && inRange(d) && (!hq || depText(d).includes(hq))) : [];
  const histRows = hist.slice(0, histN);
  const loadMore = () => {
    setHistN((n) => n + HIST_PAGE);
    if (histN + HIST_PAGE >= hist.length && data.canLoadOlder) data.loadOlder(data.rawRows.length).catch(() => note('Could not load older deploys. Try again.'));
  };
  const setHist = <T,>(set: (v: T) => void) => (v: T) => { set(v); setHistN(HIST_PAGE); };

  // ---- search ----
  const tq = topQ.trim().toLowerCase();
  const eh = tq ? envs.filter((e) => `${e.name} ${e.fe} ${e.be} ${e.region}`.toLowerCase().includes(tq)).slice(0, 3) : [];
  const dh = tq ? deps.filter((d) => depText(d).includes(tq)).slice(0, 4) : [];
  const searchAll = () => { const q = topQ; setTopQ(''); goHistory({ q }); };

  // ---- drawer ----
  const de = drawer?.type === 'env' ? envs.find((e) => e.name === drawer.name) : undefined;
  const dd = drawer?.type === 'dep' ? deps.find((d) => d.id === drawer.id) : undefined;
  const dei = de && envItem(de);
  const ddi = dd && depItem(dd);
  const dePromos = de ? rows.filter((p) => p.to === de.name || p.from === de.name) : [];
  const deDeps = de ? deps.filter((d) => d.env === de.name).slice(0, 5) : [];
  const ddEnvRow = dd && envs.find((e) => e.name === dd.env);
  // offered on the newest finished deploy: always when it failed, and on production also when it succeeded but misbehaves
  const back = !!dd && (dd.st === 'Failed' || ddEnvRow?.tier === 'prod') && canRollBack(dd, deps);
  const partName = { FE: 'Frontend', BE: 'Backend', '': 'Deploy' };

  // ---- admin session ----
  const closeModal = () => { setPending(null); setModal(''); };
  const signIn = async () => {
    if (!pw) { note('Enter the admin password'); return; }
    if (signingIn) return;
    setSigningIn(true);
    try {
      const r = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
      setPw('');
      if (!r.ok) { note(r.status === 429 ? 'Too many attempts. Try again in a minute.' : r.status >= 500 ? 'The server could not check the password. Try again.' : 'Wrong password'); return; }
      const then = pending;
      closeModal();
      setAdmin(true);
      window.dispatchEvent(new CustomEvent('tracker:auth-changed'));
      if (then) then(); else note('Signed in as admin');
    } catch {
      note('Network error. Try again.');
    } finally {
      setSigningIn(false);
    }
  };
  const signOut = async () => {
    try {
      const r = await fetch('/api/auth', { method: 'DELETE' });
      if (!r.ok) throw new Error();
      setAdmin(false);
      window.dispatchEvent(new CustomEvent('tracker:auth-changed'));
      note('Signed out');
    } catch {
      note('Could not sign out. Try again.');
    }
  };
  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data.rawRows, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `vidai-deployments-${today}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    note(`Exported ${plural(data.rawRows.length, 'deploy')} as JSON`);
  };

  const hour = new Date(now).getHours();
  const stats = (s: 'be' | 'fe') => { const l = known(s); return { sync: l.filter((p) => p[s] === 0).length, behind: l.filter((p) => p[s]! > 0).length, broken: l.filter((p) => p[s]! < 0).length }; };
  const ps = stats(side), bs = stats('be');

  return {
    screen, crumb: screen, pageCls: 'pl-page', loading: data.loading,
    loadError: failed.length ? `Could not load ${failed.join(', ')}. Use Refresh to try again.` : '',
    // rail
    rOverview: pick(screen === 'Overview'), rHistory: pick(screen === 'History'), rEnvironments: pick(screen === 'Environments'), rPromotions: pick(screen === 'Promotions'), rInsights: pick(screen === 'Insights'),
    rChanges: pick(screen === 'Changes'), goChanges: () => go('Changes'), admin, now, openDeploy: (id: string) => { if (deps.some((d) => d.id === id)) openDep(id)(); else note('That deploy is older than the loaded history'); },
    goOverview: () => go('Overview'), goHistory: () => goHistory(), goEnvironments: () => go('Environments'), goPromotions: () => go('Promotions'),
    goInsights: () => needAdmin('Insights shows internal data, so it needs an admin sign-in.', () => go('Insights')),
    adminRail: pick(admin), adminLabel: admin ? 'Signed in as admin' : 'Admin sign-in',
    adminBtn: () => { if (admin) void signOut(); else { setPending(null); setPw(''); setModal('Sign in to open Insights and the admin tools.'); } },
    // top bar
    topQ, hasTopQ: !!tq, onTopQ: (e: ChangeEvent<HTMLInputElement>) => setTopQ(e.target.value), clearTopQ: () => setTopQ(''), searchAll,
    onTopKey: (e: KeyboardEvent) => { if (e.key === 'Escape') setTopQ(''); else if (e.key === 'Enter' && tq) searchAll(); },
    envHits: eh.map((e) => ({ name: e.name, region: e.region, dot: `background: ${unwell(e) ? '#ef4d6c' : '#34b46e'}`, open: openEnv(e.name) })), hasEnvHits: eh.length > 0,
    depHits: dh.map(depItem), hasDepHits: dh.length > 0, noHits: !eh.length && !dh.length,
    topAv: people.slice(0, 4).map((n, i) => ({ n, ini: initials(n), style: AV[i] })), hasMorePeople: people.length > 4, peopleMore: `+${people.length - 4}`,
    refresh: () => { reload(); note('Fleet data refreshed'); }, exportJson,
    // summary bar
    greet: hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.',
    healthyN: data.noProbes ? '–' : healthy, envN: envs.length,
    fleet: envs.map((e) => (never(e) ? { tip: `${e.name} · Never deployed`, style: 'height: 8px; background: #a9adb8' } : { tip: `${e.name} · ${HEALTH[e.health].label}`, style: HEALTH[e.health].bar })),
    downTxt: data.probing ? 'Checking' : data.noProbes ? 'Not available' : down.length === 0 ? 'None' : down.length === 1 ? down[0].name : plural(down.length, 'environment'),
    openDown: () => { if (down.length === 1) openEnv(down[0].name)(); else { if (down.length) setTier('issues'); go('Environments'); } },
    goAwait, awaitN: summary ? awaitN : '–', awaitTxt: summary ? plural(awaitN, 'deploy') : 'Not available',
    brokenTxt: !drift ? 'Checking' : !drift.be && !drift.fe ? 'Not available' : broken.length === 0 ? 'None' : broken.length === 1 ? broken[0].to : plural(broken.length, 'environment'),
    // history panel
    ohAll: () => goHistory({ st: ohst }), ohRows: ohRows.map(depItem), ohNone: ohRows.length === 0, ohShown: ohRows.length, depTotal: fmt(Math.max(totalN, deps.length)),
    ohChips: ST_OPTS.map(([k, label]) => ({ label, n: k === 'all' ? latest.length : latest.filter((d) => d.st === k).length, cls: pick(ohst === k, 'pl-pill'), pick: () => setOhst(k) })),
    // live card
    hasRun: !!run, noRun: !run, runWhen: run ? ago(run.at, now) : '', runPart: run?.part ?? '', runBranch: run?.branch ?? '', runEnv: run?.env ?? '',
    runMeta: run ? [run.by, envs.find((e) => e.name === run.env)?.region].filter(Boolean).join(' · ') : '',
    runPrs: run?.prs ?? [], runUrl: run?.url ?? '', runOpen: () => { if (run) openRun(run, `Opened ${run.run ? `run #${run.run}` : 'the workflow run'} on GitHub Actions`); }, ...runTimes,
    // needs your eyes
    tAtt: pick(otab === 'att', 'pl-tab'), tAppr: pick(otab === 'appr', 'pl-tab'), setAtt: () => setOtab('att'), setAppr: () => setOtab('appr'), isAttTab: otab === 'att', isApprTab: otab === 'appr',
    att, attCount: att.length, hasAtt: att.length > 0, noAtt: att.length === 0 && !failed.length && !data.noProbes && !!drift?.be && !!drift.fe, hasSnoozed: nSnoozed > 0, snzTxt: `${nSnoozed} snoozed`, restoreSnz: () => snooze([]),
    appr: appr.map(depItem), apprCount: appr.length,
    // tiles
    rateInt: rate ? rate[0] : '–', rateDec: rate ? `.${rate[1]}%` : '', rate14: t14 ? `${Math.round((o14 / t14) * 100)}%` : '–', spark, sparkFill: `${spark} L260 70 L0 70 Z`,
    goFailed: () => goHistory({ st: 'Failed' }), okN: count0(okN), failN: count0(failN), otherN: count0(otherN), totalN: count0(totalN), rollN: count0(summary?.rollbacks ?? 0),
    todayN: count0(summary?.today ?? 0), week7: count0(days.slice(-7).reduce((a, d) => a + d.total, 0)), dayDelta: summary ? `${delta >= 0 ? '+' : ''}${delta}` : '–',
    deltaColor: `color: ${summary && delta >= 0 ? '#1f7a4c' : '#5d616d'}`, deltaDot: summary && delta >= 0 ? 'background: #22c55e' : 'background: #a9adb8; transform: rotate(90deg)',
    week: days.slice(-7).map((d, i, a) => { const on = i === a.length - 1; return { lbl: dayLabel(d.date), h: `height: calc((100% - 18px) * ${Math.max(0.05, d.total / maxDay).toFixed(3)}); background: ${on ? '#6d4fd8' : '#dcd6fb'}`, lStyle: on ? 'color: #121214; font-weight: 600' : 'color: #6b6f7b' }; }),
    oldestTxt: `${oldestWait ? `oldest ${oldestWait.replace(' ago', '')} · ` : ''}${fmt(summary?.queued ?? 0)} queued`,
    apprPeople: [...new Set(awaiting.map((d) => d.by))].slice(0, 3).map((n, i) => ({ n, ini: initials(n), style: AV2[i] })),
    apprLatest: !appr.length ? 'Nothing waiting' : `Latest ${appr.length}${apprEnvs.length === 1 ? ` on ${apprEnvs[0]}` : ''}`,
    ringOk: `${arc(okN).toFixed(1)} ${RING}`, ringFail: `${arc(failN).toFixed(1)} ${RING}`, ringFailOff: -arc(okN), ringOther: `${arc(otherN).toFixed(1)} ${RING}`, ringOtherOff: -arc(okN + failN),
    // activity
    r7: pick(actRange === 7), r14: pick(actRange === 14), set7: () => { setActRange(7); }, set14: () => setActRange(14),
    prevDay: () => setDay(Math.max(a0, sel - 1)), nextDay: () => setDay(Math.min(lastDay, sel + 1)),
    selTot: sd?.total ?? 0, selDay: sd ? dayLong(sd.date) : '', selFail: sd?.failed ?? 0, selRate: sd?.total ? `${Math.round((sd.success / sd.total) * 100)}%` : '0%',
    act: days.map((d, i) => ({
      d: dayLabel(d.date), isSel: i === sel, aria: `${dayLong(d.date)}, ${plural(d.total, 'deploy')}`, pick: () => setDay(i), tot: d.total,
      h: `height: calc((100% - 44px) * ${(d.total ? Math.max(0.05, d.total / maxDay) : 0.03).toFixed(3)}); background: ${i === sel ? '#e4f56a' : d.total ? '#e9eaee' : '#f4f5f7'}`,
      lStyle: i === sel ? 'color: #121214; font-weight: 600' : 'color: #6b6f7b',
    })).slice(a0),
    // promotions
    topPromo: behind.map((p) => ({ txt: `${p.from} → ${p.to}`, n: fmt(p.be!), bar: `width: ${Math.round((p.be! / behind[0].be!) * 100)}%` })),
    bSync: bs.sync, bBehind: bs.behind, bBroken: bs.broken, pSync: ps.sync, pBehind: ps.behind, pBroken: ps.broken, promoMsg, hasPromoMsg: !!promoMsg, promoRows,
    sBe: pick(side === 'be'), sFe: pick(side === 'fe'), setBe: () => setSide('be'), setFe: () => setSide('fe'),
    sPipe: pick(psort === 'pipe'), sMost: pick(psort === 'most'), setPipe: () => setPsort('pipe'), setMost: () => setPsort('most'), nextWindow: nextQaWindow(now),
    // regions
    regBars: regionCodes.map((code, i) => {
      const es = envs.filter((e) => e.region === code), iss = es.filter(unwell).length, pct = Math.round((es.length / Math.max(1, envs.length)) * 100);
      return {
        name: cityOf(code), code, pct: `${pct}%`, pctStyle: `color: ${REGION_TEXT[i % 4]}`, bar: `width: ${pct}%; background: ${REGION_BAR[i % 4]}`,
        sub: `${plural(es.length, 'env')} · ${es.filter((e) => e.tier === 'prod').length} production${iss ? ` · ${iss} need attention` : ''}`,
        open: () => { setEnvRegion(code); setTier('all'); go('Environments'); },
      };
    }),
    regOpts: regionCodes.map((code) => ({ code, label: `${cityOf(code)} · ${code}` })),
    // environments
    tierChips: tiers.map(([k, label]) => ({ label, n: k === 'all' ? envs.length : k === 'issues' ? envs.filter(issue).length : envs.filter((e) => e.tier === k).length, cls: pick(tier === k, 'pl-pill'), pick: () => setTier(k) })),
    envRegion, onRegion: (e: ChangeEvent<HTMLSelectElement>) => setEnvRegion(e.target.value), envQ, onEnvQ: (e: ChangeEvent<HTMLInputElement>) => setEnvQ(e.target.value),
    envRows: shownEnvs.map(envItem), noEnv: shownEnvs.length === 0,
    // history
    stChips: ST_OPTS.map(([k, label]) => ({ label, n: fmt(k === 'all' ? deps.length : deps.filter((d) => d.st === k).length), cls: pick(hst === k, 'pl-pill'), pick: () => setHist(setHst)(k) })),
    envNames: envs.map((e) => ({ name: e.name })), histEnv, onHistEnv: (e: ChangeEvent<HTMLSelectElement>) => setHist(setHistEnv)(e.target.value),
    ranges: ([['today', 'Today'], ['7d', '7d'], ['30d', '30d'], ['all', 'All']] as [Range, string][]).map(([k, label]) => ({ label, cls: pick(range === k), pick: () => setHist(setRange)(k) })),
    histQ, onHistQ: (e: ChangeEvent<HTMLInputElement>) => setHist(setHistQ)(e.target.value),
    histRows: histRows.map(depItem), noHist: hist.length === 0, histShown: fmt(histRows.length), histTotal: fmt(hist.length), hasMoreHist: hist.length > histN || data.canLoadOlder, loadMore,
    // drawer
    hasDrawer: !!de || !!dd, isEnvDrawer: !!de, isDepDrawer: !!dd, closeDrawer: () => setDrawer(null), stopProp: (e: SyntheticEvent) => e.stopPropagation(),
    dvName: de?.name ?? '', dvRegion: dei?.region ?? '', dvHealth: de && dei ? (de.ms === null ? dei.ms : `${HEALTH[de.health].label} · ${dei.ms}`) : '', dvHStyle: dei?.hStyle ?? '',
    dvLast: dei ? dei.lLabel + (dei.lAge ? ` · ${dei.lAge}` : '') : '', dvLStyle: dei?.lStyle ?? '', dvTier: de ? TIER[de.tier] : '',
    dvFe: dei?.fe ?? '', dvFeAge: dei?.feAge ?? '', dvBe: dei?.be ?? '', dvBeAge: dei?.beAge ?? '', dvPromos: dePromos.map(promoItem), dvHasPromo: dePromos.length > 0,
    dvDeps: deDeps.map(depItem), dvNoDeps: deDeps.length === 0, dvHistory: () => goHistory({ env: de?.name }),
    ddRun: dd ? (dd.run ? `Run #${dd.run}` : 'No run link') : '', ddEnv: dd?.env ?? '', ddPartName: dd ? partName[dd.part] : '', ddStStyle: ddi?.stStyle ?? '', ddStLabel: ddi?.stLabel ?? '',
    ddDate: dd ? `${ago(dd.at, now)} · ${new Date(dd.at).toLocaleDateString('en-GB')}` : '', ddBranch: dd?.branch || '—',
    ddVer: !dd?.ver ? 'no version recorded' : /^[0-9a-f]{7,40}$/i.test(dd.ver) ? `commit ${dd.ver}` : `version ${dd.ver}`, ddBy: dd?.by ?? '', ddPrs: dd?.prs ?? [], ddUrl: dd?.url ?? '', ddDur: ddi?.dur ?? '',
    ddId: dd?.id ?? '',
    ddBack: dd && back ? { failed: dd.st === 'Failed', id: dd.id, url: rollbackWorkflow(dd.env, ddEnvRow?.cluster ?? ''), cluster: ddEnvRow?.cluster ?? '', part: dd.part === 'FE' ? 'frontend' : dd.part === 'BE' ? 'backend' : 'both_frontend_and_backend' } : null,
    ddAwait: dd?.st === 'Awaiting', ddApprove: () => { if (dd) decide(dd, true); }, ddReject: () => { if (dd) decide(dd, false); }, ddWorkflow: () => { if (dd) openRun(dd, `Opened ${dd.run ? `run #${dd.run}` : 'the workflow run'} on GitHub Actions`); },
    // sign-in
    hasModal: !!modal, modalWhy: modal, closeModal, pw, onPw: (e: ChangeEvent<HTMLInputElement>) => setPw(e.target.value), onPwKey: (e: KeyboardEvent) => { if (e.key === 'Enter') void signIn(); }, signIn: () => void signIn(), signingIn,
    toast: toast?.text ?? '', hasToast: !!toast,
  };
}

export type PulseVM = ReturnType<typeof usePulse>;
