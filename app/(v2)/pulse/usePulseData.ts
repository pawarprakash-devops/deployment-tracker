'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { EnvMetaRow } from '@/lib/env-meta';
import { useShell } from '../ctx';
import { toDeps, toEnvs, toPromos, type DeploymentRow, type DriftPair, type HealthRow, type Probe, type Summary } from './data';

const PAGE = 1000; // the API's own maximum

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}
const asArray = <T,>(j: unknown): T[] => {
  if (!Array.isArray(j)) throw new Error('unexpected response');
  return j as T[];
};

interface Core { meta: EnvMetaRow[]; health: HealthRow[]; summary: Summary | null; rows: DeploymentRow[] }

/** Everything the Pulse screens show, from the tracker's public GET routes. Reloads with the shell's refresh (60 s or the button). */
export function usePulseData() {
  const { refreshKey } = useShell();
  const [core, setCore] = useState<Core | null>(null);
  const [older, setOlder] = useState<DeploymentRow[]>([]);
  const [noMore, setNoMore] = useState(false);
  const [probes, setProbes] = useState<Map<string, Probe> | null>(null);
  const [probesFailed, setProbesFailed] = useState(false);
  const [drift, setDrift] = useState<{ be: DriftPair[] | null; fe: DriftPair[] | null } | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // environments, last success, totals, latest 1,000 deploys
  useEffect(() => {
    let alive = true;
    void (async () => {
      const [e, h, s, d] = await Promise.allSettled([
        getJson<unknown>('/api/environments').then((j) => asArray<EnvMetaRow>(j)),
        getJson<unknown>('/api/health').then((j) => asArray<HealthRow>(j)),
        getJson<Summary>('/api/summary'),
        getJson<unknown>(`/api/deployments?limit=${PAGE}`).then((j) => asArray<DeploymentRow>(j)),
      ]);
      if (!alive) return;
      // a failed request keeps the last good data and is named on the page
      setCore((prev) => ({
        meta: e.status === 'fulfilled' ? e.value : prev?.meta ?? [],
        health: h.status === 'fulfilled' ? h.value : prev?.health ?? [],
        summary: s.status === 'fulfilled' ? s.value : prev?.summary ?? null,
        rows: d.status === 'fulfilled' ? d.value : prev?.rows ?? [],
      }));
      setFailed(([[e, 'environments'], [h, 'last deploys'], [s, 'totals'], [d, 'deploy history']] as const).filter(([r]) => r.status === 'rejected').map(([, n]) => n));
      setNow(Date.now());
    })();
    return () => { alive = false; };
  }, [refreshKey]);

  // live probes are slower (up to 4.5 s), so they never hold the page back
  useEffect(() => {
    let alive = true;
    getJson<{ clusters?: Probe[]; by_environment?: Record<string, Probe> }>('/api/cluster-health')
      .then((j) => {
        if (!alive) return;
        const m = new Map(Object.entries(j.by_environment ?? {}));
        for (const c of j.clusters ?? []) m.set(c.environment, c);
        setProbes(m);
        setProbesFailed(false);
      })
      .catch(() => { if (alive) setProbesFailed(true); }); // keeps the last good probes
    return () => { alive = false; };
  }, [refreshKey]);

  // commits behind, per repo (GitHub compares; the route caches for 2 minutes)
  useEffect(() => {
    let alive = true;
    const one = (repo: string) => getJson<{ pairs?: DriftPair[] }>(`/api/drift?repo=${repo}`).then((j) => j.pairs ?? null).catch(() => null);
    void Promise.all([one('backend'), one('frontend')]).then(([be, fe]) => {
      if (alive) setDrift((p) => ({ be: be ?? p?.be ?? null, fe: fe ?? p?.fe ?? null }));
    });
    return () => { alive = false; };
  }, [refreshKey]);

  const loadOlder = useCallback(async (offset: number) => {
    const rows = asArray<DeploymentRow>(await getJson<unknown>(`/api/deployments?limit=${PAGE}&offset=${offset}`));
    setOlder((p) => [...p, ...rows]);
    if (rows.length < PAGE) setNoMore(true);
  }, []);

  const deps = useMemo(() => toDeps([...older, ...(core?.rows ?? [])]), [older, core]);
  const envs = useMemo(() => (core ? toEnvs(core.meta, core.health, probes ?? new Map(), core.summary?.latest ?? [], deps) : []), [core, probes, deps]);
  const promos = useMemo(() => toPromos(drift?.be ?? null, drift?.fe ?? null), [drift]);

  return {
    loading: !core, failed, now, deps, envs, promos, summary: core?.summary ?? null, probing: !probes && !probesFailed, noProbes: !probes, probesFailed, drift, loadOlder,
    canLoadOlder: !noMore && (core?.rows.length ?? 0) >= PAGE,
    rawRows: useMemo(() => [...(core?.rows ?? []), ...older], [core, older]),
  };
}
