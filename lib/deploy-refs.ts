import { toDep, type DeploymentRow } from '@/app/(v2)/pulse/data';
import { REPOS, type DeployRef, type RepoKey } from '@/lib/changes';

/** A deployments row as the change and search routes need it: which repos it shipped and which PRs its notes name. */
export function toDeployRef(row: DeploymentRow & { deployment_type?: string | null }): DeployRef & { state: string } {
  const d = toDep(row);
  const prs = d.prs.flatMap((p) => {
    const m = /github\.com\/(.+)\/pull\/(\d+)$/.exec(p.url);
    const repo = m && (Object.keys(REPOS) as RepoKey[]).find((k) => REPOS[k] === m[1]);
    return m && repo ? [{ repo, number: Number(m[2]) }] : [];
  });
  const repos: RepoKey[] = d.part === 'FE' ? ['frontend'] : d.part === 'BE' ? ['backend'] : ['frontend', 'backend'];
  const rolledBack = d.st === 'RolledBack' || (row.deployment_type === 'rollback' && d.st === 'Success');
  return { id: d.id, env: d.env, repos, prs, at: d.at, url: d.url, state: d.st, status: rolledBack ? 'rollback' : d.st === 'Success' ? 'ok' : 'lost' };
}
export const DEPLOY_COLUMNS = `id, environment, status, deployment_type, branch, version, frontend_branch, backend_branch, frontend_version, backend_version,
  requested_by, deployed_by, ticket_link, notes, started_at, created_at, duration_seconds`;
/** Leaves out the tracker's own deploys, as /api/deployments does. */
export const NOT_SELF = `(deployed_by NOT LIKE '%Deployment Tracker%' OR deployed_by IS NULL)`;
