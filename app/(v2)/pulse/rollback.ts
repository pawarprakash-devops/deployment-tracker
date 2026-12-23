// Which GitHub workflow rolls an environment back. The tracker only links to it: whoever runs it is recorded by GitHub.
import type { Dep } from './data';

const WORKFLOWS = 'https://github.com/vidaisolutions/vidai-devops/actions/workflows/';

/** '' = that pipeline has no rollback action (LMS). */
export function rollbackWorkflow(env: string, cluster: string): string {
  if (/lms/i.test(`${cluster} ${env}`)) return '';
  const file = cluster === 'vidai-prod' || (!cluster && env === 'Production (Ankura)') ? 'prod_deployment.yaml'
    : /-production-aps$|^production-(aps|usw)-/.test(cluster) || (!cluster && /^Production \(Neotia|^Production USW/.test(env)) ? 'prod-account-full-deploy.yaml'
    : 'full_deployment_v2(with logs).yaml';
  return WORKFLOWS + encodeURIComponent(file);
}

const done = (d: Dep) => d.st === 'Success' || d.st === 'Failed' || d.st === 'RolledBack';
const sameTarget = (a: Dep, b: Dep) => a.env === b.env && a.part === b.part;

/** Only the newest finished deploy of a part can be rolled back. `deps` is newest first. */
export const canRollBack = (d: Dep, deps: Dep[]) => (d.st === 'Failed' || d.st === 'Success') && deps.find((x) => sameTarget(x, d) && done(x))?.id === d.id;
