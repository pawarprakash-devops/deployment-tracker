export const TABS = [
  { id: 'deployments', label: 'Deployments' },
  { id: 'insights', label: 'Insights' },
] as const;

export type TabId = (typeof TABS)[number]['id'];

export const isTab = (v: string | null | undefined): v is TabId => TABS.some((t) => t.id === v);

// Used by the admin tools shell (/manage). Insights is a screen of the main dashboard (/?tab=insights).
export const tabHref = (id: TabId) => (id === 'deployments' ? '/manage' : `/?tab=${id}`);
