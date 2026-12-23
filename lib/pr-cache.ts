import pool from '@/lib/db';
import { isBundle, isLooseCommit, modulesOf, NO_MODULE, prKey, REPOS, type PrData, type RepoKey } from '@/lib/changes';

// Pull requests read from GitHub, kept in the database: a merged PR does not change, so each one is fetched once.
// The table is created on first use, like freeze_windows.

let ready: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  ready ??= pool
    .query(`CREATE TABLE IF NOT EXISTS pr_cache (
      repo TEXT NOT NULL, number INTEGER NOT NULL, data JSONB NOT NULL, fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (repo, number)
    )`)
    .then(() => undefined)
    .catch((e) => { ready = null; throw e; });
  return ready;
}

const OPEN_TTL_MS = 10 * 60_000; // an unmerged PR can still change
const BATCH = 20;
const PARALLEL = 4;
const MAX_COMMIT_PAGES = 5;

interface GqlPr {
  number: number; title: string; body: string; baseRefName: string; headRefName: string; state: string; mergedAt: string | null; url: string;
  author: { login: string } | null;
}
interface GqlCommits {
  totalCount: number; pageInfo: { hasNextPage: boolean; endCursor: string | null };
  nodes: { commit: { messageHeadline: string; parents: { totalCount: number }; associatedPullRequests: { nodes: { number: number; title: string; headRefName: string }[] } | null } }[];
}

async function gql<T>(query: string): Promise<T> {
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error('GitHub token not configured');
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }),
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const j = (await r.json()) as { data?: T; errors?: { type?: string; message: string }[] };
  // A number that is an issue or does not exist gives NOT_FOUND for that alias only; the rest of the batch is good.
  const bad = j.errors?.find((e) => e.type !== 'NOT_FOUND');
  if (bad || !j.data) throw new Error(`GitHub: ${bad?.message ?? 'no data'}`);
  return j.data;
}
const repoArg = (repo: RepoKey) => { const [owner, name] = REPOS[repo].split('/'); return `owner: "${owner}", name: "${name}"`; };

async function bundleContents(repo: RepoKey, number: number): Promise<Pick<PrData, 'includes' | 'loose' | 'truncated'>> {
  const includes = new Set<number>(), loose = new Set<string>();
  let cursor: string | null = null, truncated = false;
  for (let page = 0; page < MAX_COMMIT_PAGES; page++) {
    const after: string = cursor ? `, after: "${cursor}"` : '';
    const d: { repository: { pullRequest: { commits: GqlCommits } } } = await gql(`{ repository(${repoArg(repo)}) { pullRequest(number: ${number}) { commits(first: 100${after}) {
      totalCount pageInfo { hasNextPage endCursor }
      nodes { commit { messageHeadline parents { totalCount } associatedPullRequests(first: 8) { nodes { number title headRefName } } } } } } } }`);
    const c = d.repository.pullRequest.commits;
    for (const { commit } of c.nodes) {
      const others = (commit.associatedPullRequests?.nodes ?? []).filter((p) => p.number !== number && p.number < number);
      const own = others.filter((p) => !isBundle({ title: p.title, head: p.headRefName })).map((p) => p.number);
      if (own.length) includes.add(Math.min(...own));
      else if (commit.parents.totalCount < 2 && isLooseCommit(commit.messageHeadline)) loose.add(commit.messageHeadline);
    }
    truncated = c.pageInfo.hasNextPage;
    cursor = c.pageInfo.endCursor;
    if (!truncated) break;
  }
  return { includes: [...includes], loose: [...loose].slice(0, 100), truncated };
}

/** Paths of the changed files, only for PRs whose title does not name a module: GitHub is slow on these for large PRs. */
async function filesOf(repo: RepoKey, numbers: number[]): Promise<Map<number, string[]>> {
  if (!numbers.length) return new Map();
  const d = await gql<{ repository: Record<string, { files: { nodes: { path: string }[] } | null } | null> }>(
    `{ repository(${repoArg(repo)}) { ${numbers.map((n) => `p${n}: pullRequest(number: ${n}) { files(first: 60) { nodes { path } } }`).join(' ')} } }`);
  return new Map(numbers.map((n) => [n, (d.repository[`p${n}`]?.files?.nodes ?? []).map((f) => f.path)]));
}

async function fetchBatch(repo: RepoKey, numbers: number[]): Promise<PrData[]> {
  const fields = 'number title body baseRefName headRefName state mergedAt url author { login }';
  const d = await gql<{ repository: Record<string, GqlPr | null> }>(`{ repository(${repoArg(repo)}) { ${numbers.map((n) => `p${n}: pullRequest(number: ${n}) { ${fields} }`).join(' ')} } }`);
  const vague = numbers.filter((n) => { const p = d.repository[`p${n}`]; return p && !isBundle({ title: p.title, head: p.headRefName }) && modulesOf({ title: p.title })[0] === NO_MODULE; });
  const files = await filesOf(repo, vague);
  return Promise.all(numbers.map(async (n): Promise<PrData> => {
    const p = d.repository[`p${n}`];
    // remembered as an empty entry, so a wrong number is not asked for again on every request
    if (!p) return { repo, number: n, title: `#${n}`, body: '', base: '', head: '', state: 'MISSING', mergedAt: null, author: '', url: '', files: [], bundle: false, includes: [], loose: [], truncated: false };
    const bundle = isBundle({ title: p.title, head: p.headRefName });
    return {
      repo, number: n, title: p.title, body: (p.body ?? '').slice(0, 8000), base: p.baseRefName, head: p.headRefName, state: p.state, mergedAt: p.mergedAt,
      author: p.author?.login ?? '', url: p.url, files: files.get(n) ?? [], bundle,
      ...(bundle ? await bundleContents(repo, n) : { includes: [], loose: [], truncated: false }),
    };
  }));
}

/**
 * PRs that an earlier promotion already took to the same branch, per promotion. After a squash merge GitHub counts all
 * of them again in the next promotion, so they are left out of what that one brings.
 */
export async function broughtBefore(bundles: PrData[]): Promise<Map<string, Set<number>>> {
  const out = new Map<string, Set<number>>();
  if (!bundles.length) return out;
  const r = await pool.query<{ repo: RepoKey; number: number; before: number[] }>(
    `SELECT b.repo, b.number, array_agg(DISTINCT i.n::int) AS before
     FROM unnest($1::text[], $2::int[], $3::text[]) AS b(repo, number, base)
     JOIN pr_cache p ON p.repo = b.repo AND p.number < b.number AND p.data->>'base' = b.base AND p.data->>'state' = 'MERGED' AND (p.data->>'bundle')::boolean
     CROSS JOIN LATERAL jsonb_array_elements_text(p.data->'includes') AS i(n)
     GROUP BY b.repo, b.number`,
    [bundles.map((b) => b.repo), bundles.map((b) => b.number), bundles.map((b) => b.base)]);
  for (const x of r.rows) out.set(prKey(x.repo, x.number), new Set(x.before));
  return out;
}

/** GitHub answers 502 when a batch is too heavy, so a failed batch is tried again in halves. */
async function fetchSplit(repo: RepoKey, numbers: number[]): Promise<{ prs: PrData[]; failed: number; error: string }> {
  try {
    return { prs: await fetchBatch(repo, numbers), failed: 0, error: '' };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (numbers.length < 5 || !/GitHub 5\d\d/.test(error)) return { prs: [], failed: numbers.length, error };
    const half = Math.ceil(numbers.length / 2);
    const [a, b] = [await fetchSplit(repo, numbers.slice(0, half)), await fetchSplit(repo, numbers.slice(half))];
    return { prs: [...a.prs, ...b.prs], failed: a.failed + b.failed, error: a.error || b.error };
  }
}

export type PrMap = Map<string, PrData>;

/** Every cached PR without its long fields (search needs them all: a PR is found through the promotions that carried it). */
export async function cachedPrs(): Promise<PrMap> {
  await ensureTable();
  const r = await pool.query<{ data: PrData }>(`SELECT (data - 'body' - 'files') AS data FROM pr_cache`);
  return new Map(r.rows.map(({ data }) => [prKey(data.repo, data.number), data]));
}

/**
 * Loads the PRs asked for and, for promotions, the PRs inside them. Missing ones are read from GitHub, at most `budget`
 * of them and until `deadline`; what is left is reported in `pending`, so the caller can say so and continue next time.
 */
export async function loadPrs(wanted: { repo: RepoKey; number: number }[], { budget = 200, deadline = Date.now() + 20_000 } = {}) {
  await ensureTable();
  const map: PrMap = new Map();
  const tried = new Set<string>();
  let queue = wanted, pending = 0, error = '', blocked = false; // blocked = no token, no access or rate limited: more calls cannot help
  while (queue.length) {
    const byRepo = new Map<RepoKey, Set<number>>();
    for (const w of queue) if (!map.has(prKey(w.repo, w.number)) && !tried.has(prKey(w.repo, w.number))) byRepo.set(w.repo, (byRepo.get(w.repo) ?? new Set()).add(w.number));
    const jobs: { repo: RepoKey; numbers: number[] }[] = [];
    const found: PrData[] = [];
    for (const [repo, set] of byRepo) {
      const numbers = [...set];
      numbers.forEach((n) => tried.add(prKey(repo, n)));
      const r = await pool.query<{ number: number; data: PrData; fetched_at: string }>('SELECT number, data, fetched_at FROM pr_cache WHERE repo = $1 AND number = ANY($2)', [repo, numbers]);
      const have = new Set<number>();
      for (const row of r.rows) {
        found.push(row.data); // an old copy of an open PR still beats nothing if GitHub does not answer
        if (row.data.state !== 'OPEN' || Date.now() - Date.parse(String(row.fetched_at)) < OPEN_TTL_MS) have.add(row.number);
      }
      const need = numbers.filter((n) => !have.has(n));
      const take = blocked ? [] : need.slice(0, Math.max(0, budget));
      budget -= take.length;
      pending += need.length - take.length;
      for (let i = 0; i < take.length; i += BATCH) jobs.push({ repo, numbers: take.slice(i, i + BATCH) });
    }
    for (let i = 0; i < jobs.length; i += PARALLEL) {
      const part = jobs.slice(i, i + PARALLEL);
      if (Date.now() > deadline || blocked) { pending += part.reduce((a, j) => a + j.numbers.length, 0); continue; }
      for (const d of await Promise.all(part.map((j) => fetchSplit(j.repo, j.numbers)))) {
        if (d.error) { error = d.error; pending += d.failed; blocked ||= !/GitHub 5\d\d|timeout|aborted/i.test(d.error); }
        if (!d.prs.length) continue;
        found.push(...d.prs);
        await pool.query(
          `INSERT INTO pr_cache (repo, number, data) SELECT x->>'repo', (x->>'number')::int, x FROM jsonb_array_elements($1::jsonb) x
           ON CONFLICT (repo, number) DO UPDATE SET data = EXCLUDED.data, fetched_at = now()`, [JSON.stringify(d.prs)]);
      }
    }
    for (const pr of found) map.set(prKey(pr.repo, pr.number), pr);
    queue = found.flatMap((pr) => pr.includes.map((number) => ({ repo: pr.repo, number })));
    queue = queue.filter((w) => !tried.has(prKey(w.repo, w.number)));
  }
  if (error) console.error('pr-cache:', error);
  return { map, pending, error };
}
