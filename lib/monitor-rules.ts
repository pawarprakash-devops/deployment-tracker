// When to alert. Pure (no runtime imports) so `node --test` can load it.

export type Health = 'HEALTHY' | 'DEGRADED' | 'OFFLINE';

/** `recent` = newest first. Two checks in a row are needed either way, so one slow answer never alerts. */
export function healthAlert(recent: Health[], alerted: boolean): 'down' | 'recovered' | null {
  if (recent.length < 2) return null;
  const two = recent.slice(0, 2);
  if (!alerted && two.every((s) => s !== 'HEALTHY')) return 'down';
  if (alerted && two.every((s) => s === 'HEALTHY')) return 'recovered';
  return null;
}

export const STUCK_MINUTES = { 'In Progress': 120, Queued: 120, 'Awaiting approval': 240 } as const;
export const STUCK_GIVE_UP_HOURS = 48; // older open rows are forgotten records, not live deploys

/** The threshold a still-open deploy has passed, in minutes, or null. */
export function stuckAfter(status: string, minutesOpen: number): number | null {
  const s = status.replace(/^Rerun - /i, '').toLowerCase();
  const hit = Object.entries(STUCK_MINUTES).find(([k]) => k.toLowerCase() === s);
  return hit && minutesOpen >= hit[1] && minutesOpen < STUCK_GIVE_UP_HOURS * 60 ? hit[1] : null;
}

/** The freeze window that blocks `environment` now, if any ('*' = every environment). */
export function activeFreeze<T extends { environment: string; starts_at: string | Date; ends_at: string | Date }>(windows: T[], environment: string, now: number): T | null {
  const e = environment.trim().toLowerCase();
  return windows.find((w) => (w.environment === '*' || w.environment.trim().toLowerCase() === e) && +new Date(w.starts_at) <= now && +new Date(w.ends_at) > now) ?? null;
}
