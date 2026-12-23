// Turns pull requests into "what is being deployed": a readable feature title, a kind, the product modules it touches
// and a short summary of its description. Pure (no runtime imports) so `node --test` can load it.

export type RepoKey = 'frontend' | 'backend';
export const REPOS: Record<RepoKey, string> = { frontend: 'vidaisolutions/vidai-react', backend: 'vidaisolutions/vidai-backend' };

export type Kind = 'feature' | 'fix' | 'other';

/** What the cache keeps per pull request (table pr_cache). */
export interface PrData {
  repo: RepoKey;
  number: number;
  title: string;
  body: string;
  base: string;
  head: string;
  state: string; // OPEN | MERGED | CLOSED
  mergedAt: string | null;
  author: string;
  url: string;
  files: string[];
  /** A promotion / sync PR: `includes` are the PRs it carries, `loose` the commits that belong to no PR. */
  bundle: boolean;
  includes: number[];
  loose: string[];
  truncated: boolean;
}

export interface Change {
  repo: RepoKey;
  number: number | null; // null = a commit without a pull request
  title: string;
  kind: Kind;
  modules: string[];
  url: string;
  author: string;
  summary?: string[]; // from the PR description; admins only
}

// ---- titles -------------------------------------------------------------------------------------------
const TAG = /^\s*\[[^\]]{1,40}\]\s*/; // "[qa] ", "[prod_rela] "
const CONVENTIONAL = /^(\w+)\s*(?:\(([^)]*)\))?\s*!?:\s*/;

export function parseTitle(raw: string): { text: string; type: string; scopes: string[] } {
  let t = raw.trim();
  while (TAG.test(t)) t = t.replace(TAG, '');
  t = t.replace(/^(?:fix|feat|feature|bugfix|hotfix)\/(?=\S)/i, (m) => `${m.slice(0, -1)}: `);
  const m = CONVENTIONAL.exec(t);
  const type = m ? m[1].toLowerCase() : '';
  const scopes = m?.[2] ? m[2].split(/[,/]/).map((s) => s.trim()).filter(Boolean) : [];
  const text = (m ? t.slice(m[0].length) : t)
    .replace(/\s*\((?:port|backport|cherry-?pick) of #\d+\)/gi, '')
    .replace(/(?:\s*\(#\d+\))+\s*$/, '')
    .trim();
  return { text: text ? text[0].toUpperCase() + text.slice(1) : raw.trim(), type, scopes };
}

export function kindOf(title: string): Kind {
  const { type } = parseTitle(title);
  if (/^feat/.test(type)) return 'feature';
  if (/^(fix|bugfix|hotfix)$/.test(type)) return 'fix';
  if (type) return 'other';
  if (/\b(fix(e[sd])?|bug|corrected|issue)\b/i.test(title)) return 'fix';
  return /^\s*(add|implement|new|enhance)\w*\b/i.test(title) ? 'feature' : 'other';
}

/** The same change is re-opened per release branch with the same title, so equal keys mean "a port of". '' = too vague to match on. */
export function titleKey(raw: string): string {
  const { text, scopes } = parseTitle(raw);
  const k = text.toLowerCase().replace(/\bto (qa|dev|stage|demo|preprod\w*|prod\w*)$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
  return k.length >= 20 && k.split(' ').length >= 4 ? `${scopes.join(',').toLowerCase()}|${k}` : '';
}

// ---- modules ------------------------------------------------------------------------------------------
// First match wins, so specific names come before general ones.
const MODULES: [string, RegExp][] = [
  ['Casualty', /\b(casualty|triage)\b/],
  ['IPD', /\b(ipd|icu|admission|ward|bed)\b/],
  ['Operation theatre', /\b(ot|surgery|surgeries)\b/],
  ['Cryo storage', /\bcryo/],
  ['Embryology', /\b(embryo\w*|oocyte|fet|pgt|cima)\b/],
  ['Andrology', /\b(andrology|semen|sperm)\b/],
  ['Treatment cycles', /\b(stim\w*|cycle|follicular|treatment|sart|outcome)\b/],
  ['LMS and leads', /\b(lms|leads?)\b/],
  ['Hiring', /\b(hiring|onboarding)\b/],
  ['Calendar and appointments', /\b(calendar|appointments?)\b/],
  ['Pharmacy and inventory', /\b(ims|inventory|pharmacy|grn|stock|purchase|sales return|return|item store|kits?)\b/],
  ['Billing', /\b(billing|bills?|cash counter|concession|advance|refunds?|tariff|credits|wallet|payer|payments?)\b/],
  ['Pathology and lab', /\b(pathology|lab)\b/],
  ['Radiology', /\bradiology\b/],
  ['Blood bank', /\bblood bank\b/],
  ['CSSD', /\bcssd\b/],
  ['Medical records', /\bmrd\b/],
  ['Housekeeping', /\bhousekeeping\b/],
  ['Biomedical waste', /\b(bmw|biomedical)\b/],
  ['Ambulance', /\bambulance\b/],
  ['RFID', /\brfid\b/],
  ['Diet and nutrition', /\bdiet\b/],
  ['ReferaMD', /\b(refera|referrals?)\b/],
  ['AI', /\b(ai|sensuri|voice|conversation intel|market intel)\b/],
  ['Face login', /\bface\b/],
  ['Communication', /\b(communication|notification)\b/],
  ['Dashboards', /\b(dashboards?|command centre)\b/],
  ['Reports', /\b(reports?|mis|kpi|prints?)\b/],
  ['Super speciality', /\bsuper speciality\b/],
  ['Quality control', /\bquality\b/],
  ['Tasks', /\b(tasks?|approval)\b/],
  ['Patient profile', /\b(patients?|registration|examinations?|clinical profile|summary|visit logs|vitals)\b/],
  ['Configuration', /\b(config|configuration|roles|template)\b/],
  ['Integrations', /\bintegrations?\b/],
  ['Languages', /\b(locales?|locali[sz]ation\w*|i18n)\b/],
  ['Build and deploy', /\b(ci|env|docker|github|deploy)\b/],
];

export const NO_MODULE = 'General';
const words = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[^A-Za-z0-9]+/g, ' ').toLowerCase().trim();
const moduleOf = (s: string): string | null => { const w = words(s); return MODULES.find(([, re]) => re.test(w))?.[0] ?? null; };
const uniq = <T,>(a: T[]): T[] => [...new Set(a)];

/** apps/ipd/views.py -> ipd · src/pages/Billing/x.tsx -> Billing · shared code -> null */
function folderOf(path: string): string | null {
  return (/^apps\/([^/]+)\//.exec(path) ?? /^src\/(?:pages|features|components)\/([^/]+)\//.exec(path))?.[1] ?? null;
}

/** Scope in the title first (written by the author), then words in the title, then the folders changed, then the description. */
export function modulesOf(pr: { title: string; files?: string[]; body?: string }): string[] {
  const { text, scopes } = parseTitle(pr.title);
  const scoped = uniq(scopes.map(moduleOf).filter((m) => m !== null));
  if (scoped.length) return scoped;
  const titled = moduleOf(text);
  if (titled) return [titled];
  const count = new Map<string, number>();
  for (const f of pr.files ?? []) {
    const folder = folderOf(f);
    const m = folder && moduleOf(folder);
    if (m) count.set(m, (count.get(m) ?? 0) + 1);
  }
  const total = [...count.values()].reduce((a, b) => a + b, 0);
  const top = [...count].sort((a, b) => b[1] - a[1]).filter(([, n]) => n / total >= 0.2).slice(0, 3).map(([m]) => m);
  if (top.length) return top;
  const described = moduleOf(summaryOf(pr.body ?? '').join(' '));
  return [described ?? NO_MODULE];
}

// ---- description --------------------------------------------------------------------------------------
const WHAT = /^(what( changes| changed|'s changed| it does)?|summary|changes?|description|overview|fix)\b/i;
const clean = (s: string) => s
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/[*`]{1,3}|__/g, '')
  .replace(/\s+/g, ' ')
  .trim();
const clip = (s: string, max = 220) => (s.length <= max ? s : `${s.slice(0, max).replace(/\s+\S*$/, '')}…`);

/** Up to `max` plain sentences from the part of a PR description that says what changed. */
export function summaryOf(body: string, max = 3): string[] {
  const lines = body.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/```[\s\S]*?```/g, '').split('\n');
  const sections: { head: string; lines: string[] }[] = [{ head: '', lines: [] }];
  for (const l of lines) {
    const h = /^\s*#{1,6}\s+(.+)$/.exec(l) ?? /^\s*\*\*([^*]{3,40})\*\*:?\s*$/.exec(l);
    if (h) sections.push({ head: clean(h[1]), lines: [] });
    else sections[sections.length - 1].lines.push(l);
  }
  const items = (ls: string[]): string[] => {
    const out: string[] = [];
    let open = false; // the previous line can still be continued
    for (const l of ls) {
      if (!l.trim() || /^\s*(\||[-*_]{3,}\s*$|>)/.test(l) || /generated with|co-authored-by/i.test(l)) { open = false; continue; }
      const b = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s*)?(.*)$/.exec(l);
      if (b) { out.push(b[1]); open = true; }
      else if (open) out[out.length - 1] += ` ${l.trim()}`;
      else { out.push(l.trim()); open = true; }
    }
    return out.map(clean).filter((s) => s.length > 3);
  };
  const what = sections.filter((s) => WHAT.test(s.head)).map((s) => items(s.lines)).find((x) => x.length);
  const first = what ?? sections.map((s) => items(s.lines)).find((x) => x.length) ?? [];
  return first.slice(0, max).map((s) => clip(s));
}

// ---- bundles and ports --------------------------------------------------------------------------------
const RELEASE_BRANCH = /^(dev|qa|demo|stage|main|ai|preprod(_\w+)?|prod_\w+|release\/.+)$/;
export function isBundle(pr: { title: string; head: string }): boolean {
  if (RELEASE_BRANCH.test(pr.head) || /^(merge|sync|conflicts?|promote|promotion)[-/]/i.test(pr.head)) return true;
  return /^\s*(dev|qa|preprod|pre-prod|stage)\s+(to|into)\s/i.test(pr.title);
}

export function toChange(pr: PrData, withSummary: boolean): Change {
  return {
    repo: pr.repo, number: pr.number, title: parseTitle(pr.title).text, kind: kindOf(pr.title), modules: modulesOf(pr), url: pr.url, author: pr.author,
    ...(withSummary ? { summary: summaryOf(pr.body) } : {}),
  };
}

export const prKey = (repo: RepoKey, n: number) => `${repo}#${n}`;

/** Everything a deployed PR carries: itself, or for a promotion the PRs inside it (promotions inside promotions too). */
export function expand(repo: RepoKey, number: number, get: (key: string) => PrData | undefined): { prs: PrData[]; loose: string[]; missing: number[]; truncated: boolean } {
  const seen = new Set<number>(), prs: PrData[] = [], loose: string[] = [], missing: number[] = [];
  let truncated = false;
  const visit = (n: number) => {
    if (seen.has(n)) return;
    seen.add(n);
    const pr = get(prKey(repo, n));
    if (!pr) { missing.push(n); return; }
    if (!pr.bundle || (!pr.includes.length && !pr.loose.length)) { prs.push(pr); return; }
    truncated ||= pr.truncated;
    loose.push(...pr.loose);
    pr.includes.forEach(visit);
  };
  visit(number);
  return { prs, loose: uniq(loose), missing, truncated };
}

export function looseChange(repo: RepoKey, title: string): Change {
  return { repo, number: null, title: parseTitle(title).text, kind: kindOf(title), modules: modulesOf({ title }), url: '', author: '' };
}

/** Commit subjects worth showing when they belong to no PR. */
export const isLooseCommit = (subject: string) => CONVENTIONAL.test(subject.replace(TAG, '')) && !/^(chore|ci|test|style|docs|build|merge)\b/i.test(subject);

// ---- where is my PR ------------------------------------------------------------------------------------
export interface DeployRef {
  id: string; env: string; repos: RepoKey[]; status: 'ok' | 'rollback' | 'lost'; // lost = failed, cancelled or rejected
  prs: { repo: RepoKey; number: number }[]; at: number; url: string;
}
export interface Landed { repo: RepoKey; number: number; at: number; deployId: string; url: string }

/**
 * Which PR numbers reached each environment (key `env|repo`). A failed or cancelled run's PR is already merged, so it
 * arrives with the next successful deploy of that part; a rollback takes the last successful deploy back out.
 */
export function landedByEnv(deploys: DeployRef[]): Map<string, Landed[]> {
  const steps = new Map<string, Landed[][]>(), waiting = new Map<string, DeployRef['prs']>();
  for (const d of deploys.slice().sort((a, b) => a.at - b.at)) {
    for (const repo of d.repos) {
      const key = `${d.env}|${repo}`;
      const mine = d.prs.filter((p) => p.repo === repo);
      const w = waiting.get(key) ?? [];
      if (d.status === 'rollback') {
        const last = steps.get(key)?.pop();
        if (last) waiting.set(key, [...w, ...last]);
      } else if (d.status === 'lost') waiting.set(key, [...w, ...mine]);
      else {
        steps.set(key, [...(steps.get(key) ?? []), [...w, ...mine].map((p) => ({ repo, number: p.number, at: d.at, deployId: d.id, url: d.url }))]);
        waiting.set(key, []);
      }
    }
  }
  return new Map([...steps].map(([k, v]) => [k, v.flat()]));
}

export interface Place { env: string; at: number; deployId: string; url: string; via: number | null; port: number | null }

/** First deploy that brought `target` (or a port of it with the same title) to each environment, oldest first. */
export function placesOf(target: { repo: RepoKey; number: number; title: string }, landed: Map<string, Landed[]>, get: (key: string) => PrData | undefined): Place[] {
  const key = titleKey(target.title);
  const out: Place[] = [];
  for (const [k, list] of landed) {
    if (!k.endsWith(`|${target.repo}`)) continue;
    for (const l of list) { // oldest first
      const inside = expand(target.repo, l.number, get).prs;
      const direct = l.number === target.number || inside.some((p) => p.number === target.number);
      const port = direct || !key ? null : inside.find((p) => titleKey(p.title) === key)?.number ?? null;
      if (!direct && port === null) continue;
      const via = l.number === target.number || l.number === port ? null : l.number;
      out.push({ env: k.slice(0, k.lastIndexOf('|')), at: l.at, deployId: l.deployId, url: l.url, via, port });
      break;
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
