// Turns the tracker's API responses into the shapes the Pulse design draws. Pure functions, no fetching.
import { LEGACY_ENV_BRANCH, resolveColumn, type EnvMetaRow } from '@/lib/env-meta';
import { regionOf } from '../regions';

// ---- API rows ----------------------------------------------------------------------------------------
export interface DeploymentRow {
  id: string;
  environment: string;
  status: string;
  branch?: string | null;
  version?: string | null;
  frontend_branch?: string | null;
  backend_branch?: string | null;
  frontend_version?: string | null;
  backend_version?: string | null;
  requested_by?: string | null;
  deployed_by?: string | null;
  ticket_link?: string | null;
  notes?: string | null;
  started_at: string;
  created_at?: string | null;
  duration_seconds?: number | null;
}
export interface HealthRow { environment: string; status?: string | null; branch?: string | null; last_deployed_at?: string | null }
export interface Probe { environment: string; status: 'HEALTHY' | 'DEGRADED' | 'OFFLINE'; latencyMs: number; url?: string; region?: string | null; message?: string }
export interface Summary {
  total: number; success: number; failed: number; queued: number; awaiting_approval: number; rollbacks: number; today: number;
  days: { date: string; success: number; failed: number; total: number; other: number }[];
  latest: { environment: string; status: string }[];
}
export interface DriftPair { from: string; to: string; fromEnv: string; toEnv: string; pending?: number; error?: string; missingBranch?: string }

// ---- view shapes -------------------------------------------------------------------------------------
export type StatusKey = 'Success' | 'Running' | 'Awaiting' | 'Queued' | 'Failed' | 'Rejected' | 'Cancelled' | 'RolledBack' | 'Other' | 'None';
export type Part = 'FE' | 'BE' | '';
export type Tier = 'prod' | 'pre' | 'dev';
/** `url` is empty when the notes do not say which repo the number belongs to. */
export interface PrLink { label: string; url: string }
export interface Dep {
  id: string; run: string; url: string; st: StatusKey; rawStatus: string; env: string; part: Part; branch: string; ver: string;
  by: string; prs: PrLink[]; secs: number; at: number;
}
export interface Env {
  name: string; tier: Tier; region: string; health: 'ok' | 'slow' | 'error' | 'down' | 'unknown'; ms: number | null; message: string;
  fe: string; feAt: number; be: string; beAt: number; last: StatusKey; lastAt: number; cluster: string; note: string;
}
/** Commits behind; -1 = a branch is missing, -2 = GitHub could not compare the pair, null = not loaded for this repo. */
export interface Promo { from: string; fromB: string; to: string; toB: string; be: number | null; fe: number | null; why: string }

export function statusKey(raw: string | null | undefined): StatusKey {
  const s = (raw ?? '').trim();
  if (!s) return 'None';
  if (/fail/i.test(s)) return 'Failed';
  if (/awaiting/i.test(s)) return 'Awaiting';
  if (/queued/i.test(s)) return 'Queued';
  if (/reject/i.test(s)) return 'Rejected';
  if (/cancel/i.test(s)) return 'Cancelled';
  if (/roll/i.test(s)) return 'RolledBack';
  if (/progress|running|deploying/i.test(s)) return 'Running';
  if (/(^|\s)success$/i.test(s)) return 'Success';
  return 'Other';
}

const ts = (v: string | null | undefined) => (v ? Date.parse(v) || 0 : 0);

function partOf(r: DeploymentRow): Part {
  const noted = /Component:\s*(frontend|backend)/i.exec(r.notes ?? '');
  if (noted) return noted[1].toLowerCase() === 'frontend' ? 'FE' : 'BE';
  const fe = !!(r.frontend_branch || r.frontend_version), be = !!(r.backend_branch || r.backend_version);
  return fe && !be ? 'FE' : be && !fe ? 'BE' : '';
}

// Notes hold "PR #4275" with a "Component:", or "PR #FE#4174, BE#4106" when one run ships both parts.
function prsOf(notes: string, part: Part): PrLink[] {
  const out = new Map<string, PrLink>();
  for (const m of notes.matchAll(/(?:\b(FE|BE)\s*#\s*|\bPR\s*#?\s*|#\s*)(\d{2,7})\b/gi)) {
    const side = m[1]?.toUpperCase() || part;
    const repo = side === 'FE' ? 'vidai-react' : side === 'BE' ? 'vidai-backend' : '';
    const label = m[1] ? `${side} #${m[2]}` : `PR #${m[2]}`;
    out.set(label, { label, url: repo && `https://github.com/vidaisolutions/${repo}/pull/${m[2]}` });
  }
  return [...out.values()];
}

export function toDep(r: DeploymentRow): Dep {
  const part = partOf(r);
  const url = /^https?:\/\//i.test(r.ticket_link ?? '') ? r.ticket_link! : '';
  return {
    id: String(r.id),
    run: /actions\/runs\/(\d+)/.exec(url)?.[1] ?? '',
    url,
    st: statusKey(r.status),
    rawStatus: r.status,
    env: r.environment,
    part,
    branch: (part === 'FE' ? r.frontend_branch : part === 'BE' ? r.backend_branch : null) || r.branch || r.backend_branch || r.frontend_branch || '',
    ver: (part === 'FE' ? r.frontend_version : part === 'BE' ? r.backend_version : null) || r.version || r.backend_version || r.frontend_version || '',
    by: r.requested_by || r.deployed_by || 'Unknown', // deployed_by is "GitHub Actions" on real runs
    prs: prsOf(r.notes ?? '', part),
    secs: Number(r.duration_seconds) || 0,
    at: ts(r.started_at) || ts(r.created_at),
  };
}

export function toDeps(rows: DeploymentRow[]): Dep[] {
  const byId = new Map(rows.map((r) => [String(r.id), r]));
  return [...byId.values()].map(toDep).sort((a, b) => b.at - a.at);
}

export function toEnvs(meta: EnvMetaRow[], healthRows: HealthRow[], probes: Map<string, Probe>, latest: Summary['latest'], deps: Dep[]): Env[] {
  const health = new Map(healthRows.map((h) => [h.environment, h]));
  const latestSt = new Map(latest.map((l) => [l.environment, l.status]));
  const newest = new Map<string, Dep>();
  const okPart = new Map<string, Dep>();
  for (const d of deps) { // newest first
    if (!newest.has(d.env)) newest.set(d.env, d);
    if (d.st === 'Success' && d.part && !okPart.has(`${d.env}|${d.part}`)) okPart.set(`${d.env}|${d.part}`, d);
  }
  return meta.map((row) => {
    const name = row.name;
    const group = resolveColumn(row).group;
    const p = probes.get(name);
    const h = health.get(name);
    const last = newest.get(name);
    const lastOkAt = ts(h?.last_deployed_at);
    const st = last?.st ?? (latestSt.has(name) ? statusKey(latestSt.get(name)) : lastOkAt ? 'Success' : 'None');
    const branch = st === 'None' ? '' : row.branch || LEGACY_ENV_BRANCH[name] || h?.branch || '';
    const fe = okPart.get(`${name}|FE`), be = okPart.get(`${name}|BE`);
    return {
      name,
      tier: row.is_production || group === 'prod' ? 'prod' : group === 'stage' || group === 'preprod' ? 'pre' : 'dev',
      region: row.region || p?.region || regionOf(name, p?.url),
      health: !p ? 'unknown' : p.status === 'OFFLINE' ? 'down' : p.status === 'HEALTHY' ? 'ok' : p.latencyMs > 2000 ? 'slow' : 'error',
      ms: p ? p.latencyMs : null,
      message: p?.message ?? '',
      fe: fe?.branch || branch, feAt: fe?.at ?? 0,
      be: be?.branch || branch, beAt: be?.at ?? 0,
      last: st,
      lastAt: last?.at ?? (st === 'Success' ? lastOkAt : 0),
      cluster: row.cluster ?? '',
      note: st !== 'None' && !lastOkAt ? 'Health check reports no successful deploy on record' : '',
    } satisfies Env;
  });
}

export function toPromos(be: DriftPair[] | null, fe: DriftPair[] | null): Promo[] {
  const out = new Map<string, Promo>();
  const n = (p: DriftPair) => (p.missingBranch ? -1 : p.error || typeof p.pending !== 'number' ? -2 : p.pending);
  const add = (list: DriftPair[] | null, side: 'be' | 'fe') => {
    for (const p of list ?? []) {
      const key = `${p.from}|${p.to}`;
      const row = out.get(key) ?? { from: p.fromEnv, fromB: p.from, to: p.toEnv, toB: p.to, be: null, fe: null, why: '' };
      row[side] = n(p);
      if (p.missingBranch) row.why = `Branch ${p.missingBranch} not found`;
      out.set(key, row);
    }
  };
  add(be, 'be');
  add(fe, 'fe');
  return [...out.values()];
}

// ---- formatting --------------------------------------------------------------------------------------
export const fmt = (n: number) => n.toLocaleString('en-US');

export function ago(at: number, now: number): string {
  if (!at) return '';
  const m = Math.floor((now - at) / 60_000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

export function took(secs: number): string {
  if (!secs) return '—';
  const s = Math.round(secs);
  if (s < 60) return `${s}s`;
  return s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

/** Commit SHAs are shortened; semantic versions get a leading v; anything else is shown as sent. */
export function shortVer(ver: string): string {
  if (/^[0-9a-f]{9,40}$/i.test(ver)) return ver.slice(0, 7);
  return /^\d+\.\d+/.test(ver) ? `v${ver}` : ver;
}

export function initials(name: string): string {
  const caps = name.match(/[A-Z][a-z]+/g);
  if (caps && caps.length > 1) return (caps[0][0] + caps[1][0]).toUpperCase();
  const parts = name.replace(/\[.*\]/, '').split(/[-_\s.]+/).filter((x) => x && x !== 'dev');
  if (!parts.length) return name.slice(0, 2).toUpperCase();
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].slice(0, 2).toUpperCase();
}

/** QA release windows are 1:30 PM and 4:00 PM IST. */
export function nextQaWindow(now: number): string {
  const ist = new Date(now + 330 * 60_000);
  const mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return mins < 13 * 60 + 30 ? '1:30 PM IST' : mins < 16 * 60 ? '4:00 PM IST' : 'Tomorrow 1:30 PM IST';
}
