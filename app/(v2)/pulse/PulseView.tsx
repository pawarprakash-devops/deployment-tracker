'use client';
// Markup of the approved "VidAI Delivery redesign" artifact (Moodboard 2, Pulse style). Layout, copy and inline
// styles are the design's own; only its sample values were swapped for fields of the live view model (usePulse.ts).
import { Fragment } from 'react';
import InsightsTab from '../InsightsTab';
import { ChangesScreen, DeployContents, RollbackHelp, UptimeBlock } from './Changes';
import { css } from './css';
import type { PrLink } from './data';
import type { PulseVM } from './usePulse';

function Icon({ size, w, stroke = 'currentColor', cls, children }: { size: number; w: number; stroke?: string; cls?: string; children: React.ReactNode }) {
  return (
    <svg className={cls} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Opens in a new tab. Without a URL it is a button, so the click can still say why nothing opens. */
function ExtLink({ url, cls = '', style, onClick, children }: { url: string; cls?: string; style?: React.CSSProperties; onClick?: () => void; children: React.ReactNode }) {
  return url
    ? <a href={url} target="_blank" rel="noopener noreferrer" className={`pl-xb ${cls}`} style={style} onClick={onClick}>{children}</a>
    : <button type="button" className={cls} style={style} onClick={onClick}>{children}</button>;
}
function PrLinks({ prs, none = 'No PR' }: { prs: PrLink[]; none?: string }) {
  if (!prs.length) return <>{none}</>;
  return <>{prs.map((p, i) => <Fragment key={p.label}>{i > 0 && ', '}{p.url ? <a className="pl-xt" href={p.url} target="_blank" rel="noopener noreferrer">{p.label}</a> : p.label}</Fragment>)}</>;
}
/** A click anywhere on a table row opens it, except on the links and buttons inside. */
const rowOpen = (open: () => void) => (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest('a, button')) open(); };

function LoadError({ text }: { text: string }) {
  return <div role="alert" style={css('background: #fde8ec; color: #b4233a; border-radius: 18px; padding: 10px 16px; font-size: 13px; font-weight: 500; margin-bottom: 12px')}>{text}</div>;
}
function Rail({ v }: { v: PulseVM }) {
  return (
<nav className="pl-rail" aria-label="Main menu" style={css("display: flex; flex-direction: column; gap: 10px; align-items: center; flex: none")}>
<span style={css("width: 48px; height: 48px; border-radius: 24px; background: #fff; border: 1px solid #eceef2; display: flex; align-items: center; justify-content: center; flex: none")}><Icon size={20} w={1.8} stroke="#121214"><path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2"></path><path d="M9 15l-3-3c1-4 5-8 13-9-1 8-5 12-9 13z"></path><circle cx="14.5" cy="9.5" r="1.5"></circle></Icon></span>
<span className="pl-sp" style={css("height: 20px; flex: none")}></span>
<button type="button" className={v.rOverview} onClick={v.goOverview} aria-label="Overview"><Icon size={18} w={1.8}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"></path></Icon>{v.hasAtt && (<><span style={css("position: absolute; top: 2px; right: 2px; width: 10px; height: 10px; border-radius: 5px; background: #ef4d6c; border: 2px solid #fff")}></span></>)}</button>
<button type="button" className={v.rChanges} onClick={v.goChanges} aria-label="Changes"><Icon size={18} w={1.8}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"></path><path d="M4 7.5l8 4.5 8-4.5M12 12v9"></path></Icon></button>
<button type="button" className={v.rHistory} onClick={v.goHistory} aria-label="History"><Icon size={18} w={1.8}><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></Icon></button>
<button type="button" className={v.rEnvironments} onClick={v.goEnvironments} aria-label="Environments"><Icon size={18} w={1.8}><rect x="3" y="4" width="18" height="7" rx="2"></rect><rect x="3" y="13" width="18" height="7" rx="2"></rect><path d="M7 7.5h.01M7 16.5h.01"></path></Icon></button>
<button type="button" className={v.rPromotions} onClick={v.goPromotions} aria-label="Promotions"><Icon size={18} w={1.8}><circle cx="6" cy="6" r="2"></circle><circle cx="6" cy="18" r="2"></circle><circle cx="18" cy="12" r="2"></circle><path d="M6 8v8M8 6h4a4 4 0 0 1 4 4"></path></Icon></button>
<button type="button" className={v.rInsights} onClick={v.goInsights} aria-label="Insights (admin)"><Icon size={18} w={1.8}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></Icon></button>
<span className="pl-sp" style={css("flex: 1")}></span>
<button type="button" className={v.adminRail} onClick={v.adminBtn} aria-label={v.adminLabel}><Icon size={18} w={1.8}><circle cx="12" cy="8" r="4"></circle><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"></path></Icon></button>
</nav>
  );
}

function TopBar({ v }: { v: PulseVM }) {
  return (
<div style={css("display: flex; align-items: center; gap: 12px; flex-wrap: wrap; flex: none")}>
<div style={css("position: relative; width: 340px; max-width: 100%")}>
<label style={css("display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 10px 0 18px; border-radius: 24px; background: rgba(255,255,255,.55); border: 1px solid rgba(255,255,255,.9); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); width: 100%; box-sizing: border-box; color: #5d616d")}><Icon size={17} w={1.8}><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></Icon><input aria-label="Search environments and deploys" placeholder="Search env, branch, PR, person" value={v.topQ} onChange={v.onTopQ} onKeyDown={v.onTopKey} style={css("flex: 1; min-width: 0; border: 0; background: transparent; outline: none; font: 400 14px Inter, sans-serif; color: #121214")} />{v.hasTopQ && (<><button type="button" onClick={v.clearTopQ} aria-label="Clear search" style={css("border: 0; background: #f1f2f5; width: 28px; height: 28px; border-radius: 14px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #3d414c; padding: 0; flex: none")}><Icon size={12} w={2.2}><path d="M6 6l12 12M18 6L6 18"></path></Icon></button></>)}</label>
{v.hasTopQ && (<><div aria-label="Search results" style={css("position: absolute; top: 56px; left: 0; width: 440px; max-width: calc(100vw - 48px); background: rgba(255,255,255,.78); border: 1px solid rgba(255,255,255,.95); -webkit-backdrop-filter: blur(28px) saturate(1.5); backdrop-filter: blur(28px) saturate(1.5); border-radius: 22px; box-shadow: 0 28px 56px -22px rgba(20,22,30,.35); padding: 10px; box-sizing: border-box; z-index: 15; display: flex; flex-direction: column; gap: 2px")}>
{v.hasEnvHits && (<><div style={css("font: 500 11px 'JetBrains Mono', monospace; color: #6b6f7b; padding: 6px 10px 4px; letter-spacing: .05em")}>ENVIRONMENTS</div>{v.envHits.map((h, i) => (<Fragment key={i}><button type="button" className="pl-hit" onClick={h.open}><span style={css(`${h.dot}; width: 8px; height: 8px; border-radius: 4px; flex: none`)}></span><span style={css("flex: 1; min-width: 0; font-weight: 500")}>{h.name}</span><span style={css("font: 400 11px 'JetBrains Mono', monospace; color: #6b6f7b")}>{h.region}</span></button></Fragment>))}</>)}
{v.hasDepHits && (<><div style={css("font: 500 11px 'JetBrains Mono', monospace; color: #6b6f7b; padding: 8px 10px 4px; letter-spacing: .05em")}>DEPLOYS</div>{v.depHits.map((h, i) => (<Fragment key={i}><button type="button" className="pl-hit" onClick={h.open}><span style={css(`${h.partStyle}; height: 22px; min-width: 26px; border-radius: 6px; font: 600 10px 'JetBrains Mono', monospace; display: inline-flex; align-items: center; justify-content: center; flex: none`)}>{h.part}</span><span style={css("flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis")}><b style={css("font-weight: 500")}>{h.env}</b> · {h.branch} {h.short} · {h.by}</span><span style={css(`${h.stStyle}; height: 22px; padding: 0 8px; border-radius: 11px; font-size: 11px; font-weight: 500; display: inline-flex; align-items: center; white-space: nowrap; flex: none`)}>{h.stLabel}</span></button></Fragment>))}</>)}
{v.noHits && (<><div style={css("padding: 14px 10px; font-size: 13px; color: #6b6f7b")}>No matches for “{v.topQ}”.</div></>)}
<button type="button" className="pl-hit" onClick={v.searchAll} style={css("border-top: 1px solid #f1f2f5; margin-top: 4px; border-radius: 0 0 12px 12px; font-weight: 500; justify-content: space-between")}>Search all deploys in History<span style={css("font: 400 11px 'JetBrains Mono', monospace; color: #6b6f7b")}>Enter ↵</span></button>
</div></>)}
</div>
<div style={css("display: flex; align-items: center; gap: 6px; font-size: 13px; color: #6b6f7b")} className="pl-hide-s"><span>VidAI Delivery</span><Icon size={14} w={1.8}><path d="M5 12h14M13 6l6 6-6 6"></path></Icon><span style={css("color: #121214; font-weight: 500")}>{v.crumb}</span></div>
<div style={css("margin-left: auto; display: flex; align-items: center; gap: 8px")}>
<div className="pl-hide-s" style={css("display: flex; align-items: center; padding-right: 6px")}>{v.topAv.map((p, i) => (<Fragment key={i}><span title={p.n} style={css(`${p.style}; width: 36px; height: 36px; border-radius: 18px; border: 2px solid #fff; margin-left: -8px; display: flex; align-items: center; justify-content: center; font: 600 12px Inter, sans-serif`)}>{p.ini}</span></Fragment>))}{v.hasMorePeople && (<><span title="Others who deployed today" style={css("width: 36px; height: 36px; border-radius: 18px; border: 2px solid #fff; margin-left: -8px; background: #121214; color: #fff; display: flex; align-items: center; justify-content: center; font: 600 12px Inter, sans-serif")}>{v.peopleMore}</span></>)}</div>
<button type="button" className="pl-arr" onClick={v.refresh} aria-label="Refresh" style={css("width: 44px; height: 44px; border-radius: 22px")}><Icon size={16} w={1.8}><path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path><path d="M21 3v5h-5"></path></Icon></button>
<button type="button" onClick={v.exportJson} style={css("height: 44px; padding: 0 20px; border-radius: 22px; border: 0; background: #121214; color: #fff; font: 500 14px Inter, sans-serif; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; white-space: nowrap")}><Icon size={16} w={1.8}><path d="M12 5v14M5 12h14"></path></Icon>Export JSON</button>
</div>
</div>
  );
}

function Overview({ v }: { v: PulseVM }) {
  return (
<section className="pl-scr pl-ov" style={css("display: flex; flex-direction: column")}>
{v.loadError && <LoadError text={v.loadError} />}
<div className="pl-hero" style={css("display: flex; align-items: center; gap: 16px 32px; padding: 0 0 0 4px; margin-bottom: 20px")}>
<h1 className="pl-hh2" style={css("margin: 0; font-weight: 500; line-height: 1.15; letter-spacing: -0.035em; flex: none")}><span style={css("color: #5d616d")}>{v.greet}</span><br />Here’s today’s pulse.</h1>
<div className="pl-pbar pl-glass" role="group" aria-label="Today’s summary" style={css("background: linear-gradient(160deg, rgba(255,255,255,.72) 0%, rgba(255,255,255,.2) 48%), rgba(255,255,255,.38); border: 1px solid rgba(255,255,255,.85); border-radius: 24px; padding: 6px; box-sizing: border-box; flex: 1; min-width: 0")}>
<button type="button" className="pl-ptile" onClick={v.goEnvironments}>
<span style={css("display: flex; align-items: baseline; gap: 6px; font-size: 12px; color: #565a66; white-space: nowrap")}><b style={css("font-size: 15px; font-weight: 500; color: #121214")}>{v.healthyN} of {v.envN}</b>environments healthy<Icon size={14} w={1.8} cls="pl-tar"><path d="M7 17L17 7M8 7h9v9"></path></Icon></span>
<span aria-hidden="true" style={css("display: flex; align-items: flex-end; gap: 3px; width: 100%; height: 20px")}>{v.fleet.map((f, i) => (<Fragment key={i}><span title={f.tip} style={css(`${f.style}; flex: 1 1 0; max-width: 14px; border-radius: 3px`)}></span></Fragment>))}</span>
</button>
<button type="button" className="pl-ptile" onClick={v.openDown}>
<span style={css("display: flex; align-items: center; gap: 7px; font-size: 12px; color: #565a66; white-space: nowrap")}><span style={css("width: 8px; height: 8px; border-radius: 4px; background: #e0405a; flex: none")}></span>Not responding<Icon size={14} w={1.8} cls="pl-tar"><path d="M7 17L17 7M8 7h9v9"></path></Icon></span>
<span className="pl-ell" style={css("display: block; width: 100%; font-size: 15px; font-weight: 500; letter-spacing: -0.01em")}>{v.downTxt}</span>
</button>
<button type="button" className="pl-ptile" onClick={v.goAwait}>
<span style={css("display: flex; align-items: center; gap: 7px; font-size: 12px; color: #565a66; white-space: nowrap")}><span style={css("width: 8px; height: 8px; border-radius: 4px; background: #e39a0b; flex: none")}></span>Waiting for approval<Icon size={14} w={1.8} cls="pl-tar"><path d="M7 17L17 7M8 7h9v9"></path></Icon></span>
<span className="pl-ell" style={css("display: block; width: 100%; font-size: 15px; font-weight: 500; letter-spacing: -0.01em")}>{v.awaitTxt}</span>
</button>
<button type="button" className="pl-ptile" onClick={v.goPromotions}>
<span style={css("display: flex; align-items: center; gap: 7px; font-size: 12px; color: #565a66; white-space: nowrap")}><span style={css("width: 8px; height: 8px; border-radius: 4px; background: #6d4fd8; flex: none")}></span>Can’t be promoted<Icon size={14} w={1.8} cls="pl-tar"><path d="M7 17L17 7M8 7h9v9"></path></Icon></span>
<span className="pl-ell" style={css("display: block; width: 100%; font-size: 15px; font-weight: 500; letter-spacing: -0.01em")}>{v.brokenTxt}</span>
</button>
</div>
</div>

<div className="pl-bento">

<div className="pl-s8 pl-hpan pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.72) 0%, rgba(255,255,255,.2) 48%), rgba(255,255,255,.38); border: 1px solid rgba(255,255,255,.85); border-radius: 26px; padding: 18px 10px 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; min-width: 0")}>
<div style={css("display: flex; justify-content: space-between; align-items: center; gap: 10px 16px; flex-wrap: wrap; flex: none; padding: 0 12px")}>
<div><h2 style={css("margin: 0; font: 500 20px Inter, sans-serif; letter-spacing: -0.02em")}>History</h2><div style={css("font-size: 12px; color: #5d616d; margin-top: 3px")}>Latest deploys, newest first</div></div>
<button type="button" className="pl-btn pl-dk" onClick={v.ohAll}>Open full history<Icon size={14} w={1.8}><path d="M5 12h14M13 6l6 6-6 6"></path></Icon></button>
</div>
<div role="group" aria-label="Filter history by status" style={css("display: flex; flex-wrap: wrap; gap: 8px; flex: none; padding: 0 12px")}>{v.ohChips.map((f, i) => (<Fragment key={i}><button type="button" className={f.cls} onClick={f.pick}>{f.label} <span style={css("opacity: .7")}>{f.n}</span></button></Fragment>))}</div>
<div className="pl-hrow pl-hhead" aria-hidden="true"><span>Status</span><span>Environment</span><span>Change</span><span className="pl-hc-by">By</span><span className="pl-hc-dur">Took</span><span style={css("text-align: right")}>When</span></div>
<div className="pl-hscroll" role="region" aria-label="Deploy history">
{v.ohRows.map((d, i) => (<Fragment key={i}><button type="button" className="pl-hrow pl-hitem" onClick={d.open}>
<span><span style={css(`${d.stStyle}; height: 24px; padding: 0 10px; border-radius: 12px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center; white-space: nowrap`)}>{d.stLabel}</span></span>
<span className="pl-ell" style={css("font-weight: 500")}>{d.env}</span>
<span style={css("display: flex; align-items: center; gap: 8px; min-width: 0")}><span style={css(`${d.partStyle}; height: 22px; min-width: 26px; border-radius: 6px; font: 600 11px 'JetBrains Mono', monospace; display: inline-flex; align-items: center; justify-content: center; flex: none`)}>{d.part}</span><span className="pl-ell" style={css("font: 500 12px 'JetBrains Mono', monospace")}>{d.branch} <span style={css("color: #5d616d; font-weight: 400")}>{d.short}</span></span></span>
<span className="pl-ell pl-hc-by" style={css("color: #3d414c")}>{d.by}</span>
<span className="pl-hc-dur" style={css("color: #3d414c; white-space: nowrap")}>{d.dur}</span>
<span style={css("color: #3d414c; white-space: nowrap; text-align: right")}>{d.when}</span>
</button></Fragment>))}
{v.ohNone && (<><div style={css("padding: 40px 12px; text-align: center; color: #5d616d; font-size: 14px")}>No deploys with this status.</div></>)}
<div style={css("padding: 14px 12px 22px; font-size: 12px; color: #5d616d")}>Showing {v.ohShown} of {v.depTotal} deploys. <button type="button" className="pl-lnk2" onClick={v.ohAll} style={css("font-size: 12px; text-decoration: underline")}>Open full history</button></div>
</div>
</div>

<div className="pl-s4 pl-hside" style={css("display: flex; flex-direction: column; gap: 14px; min-width: 0")}>
<div className="pl-lv pl-glass" style={css("position: relative; overflow: hidden; border-radius: 26px; padding: 18px 20px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; min-height: 190px; flex: none; background: radial-gradient(40% 60% at 80% 28%, rgba(167,139,250,.75) 0%, rgba(167,139,250,0) 70%), radial-gradient(34% 52% at 96% 82%, rgba(110,231,183,.6) 0%, rgba(110,231,183,0) 70%), radial-gradient(32% 46% at 58% 96%, rgba(196,181,253,.7) 0%, rgba(196,181,253,0) 70%), linear-gradient(135deg, rgba(255,255,255,.62), rgba(255,255,255,.28)); border: 1px solid rgba(255,255,255,.85)")}>
{v.hasRun && (<><div style={css("display: flex; flex-direction: column; gap: 8px; position: relative")}>
<span style={css("align-self: flex-start; display: inline-flex; align-items: center; gap: 8px; height: 28px; padding: 0 12px; border-radius: 14px; background: rgba(255,255,255,.82); font-size: 12px; font-weight: 600; color: #4b32b8")}><span style={css("width: 8px; height: 8px; border-radius: 4px; background: #6d4fd8")}></span>Deploying · {v.runWhen}</span>
<div className="pl-hn" style={css("font-weight: 500; line-height: 1.15; letter-spacing: -0.02em")}>{v.runPart} {v.runBranch} → {v.runEnv}</div>
<div className="pl-opt" style={css("font-size: 12px; color: #3d414c")}>{v.runMeta}{v.runPrs.length > 0 && (<> · <PrLinks prs={v.runPrs} /></>)}</div>
<div className="pl-opt" style={css("display: flex; flex-direction: column; gap: 5px; max-width: 300px")}><div style={css("height: 6px; border-radius: 3px; background: rgba(255,255,255,.75); overflow: hidden")}><div style={css(`${v.runBar}; height: 6px; border-radius: 3px; background: #6d4fd8`)}></div></div><span style={css("font-size: 11px; color: #3d414c")}>{v.runProgress}</span></div>
</div></>)}
{v.noRun && (<><div style={css("font: 500 22px Inter, sans-serif; position: relative")}>Nothing deploying right now.</div></>)}
{v.hasRun && (<><ExtLink url={v.runUrl} cls="pl-lvb" onClick={v.runOpen} style={css("position: relative; align-self: flex-start; display: inline-flex; align-items: center; gap: 12px; height: 40px; padding: 0 6px 0 16px; border-radius: 20px; border: 1px solid rgba(255,255,255,.9); background: rgba(255,255,255,.74); font: 500 13px Inter, sans-serif; color: #121214; cursor: pointer")}>Live now · open run<span style={css("width: 28px; height: 28px; border-radius: 14px; background: #fff; display: flex; align-items: center; justify-content: center")}><Icon size={13} w={2}><path d="M7 17L17 7M9 7h8v8"></path></Icon></span></ExtLink></>)}
</div>

<div className="pl-eyes pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.72) 0%, rgba(255,255,255,.2) 48%), rgba(255,255,255,.38); border: 1px solid rgba(255,255,255,.85); border-radius: 26px; padding: 18px 22px 8px; box-sizing: border-box; display: flex; flex-direction: column; min-width: 0")}>
<div style={css("display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; border-bottom: 1px solid #eef0f3; flex: none; flex-wrap: wrap")}>
<h2 style={css("margin: 0 0 12px; font: 500 20px Inter, sans-serif; letter-spacing: -0.02em")}>Needs your eyes</h2>
<div role="tablist" style={css("display: flex; gap: 24px")}>
<button type="button" role="tab" className={v.tAtt} onClick={v.setAtt}>Attention <span style={css("font-size: 12px")}>{v.attCount}</span></button>
<button type="button" role="tab" className={v.tAppr} onClick={v.setAppr}>Approvals <span style={css("font-size: 12px")}>{v.apprCount}</span></button>
</div>
</div>
<div className="pl-fill">
{v.isAttTab && (<><div style={css("display: flex; flex-direction: column")}>
{v.att.map((a, i) => (<Fragment key={i}><div style={css("display: flex; align-items: center; gap: 14px; padding: 10px 0; border-bottom: 1px dashed #e4e6eb")}>
<span style={css(`${a.glow}; width: 40px; height: 40px; border-radius: 20px; flex: none; display: flex; align-items: center; justify-content: center`)}>{a.isDown && (<><Icon size={17} w={2}><path d="M12 8v5M12 16.5h.01"></path><circle cx="12" cy="12" r="9"></circle></Icon></>)}{a.isWait && (<><Icon size={17} w={2}><circle cx="12" cy="12" r="9" strokeDasharray="2 3"></circle><path d="M12 7v5l3 2"></path></Icon></>)}{a.isBranch && (<><Icon size={17} w={2}><circle cx="6" cy="6" r="2"></circle><circle cx="6" cy="18" r="2"></circle><circle cx="18" cy="8" r="2"></circle><path d="M6 8v8M18 10c0 4-6 3-10 6"></path></Icon></>)}</span>
<span style={css("flex: 1; min-width: 0")}><span style={css("display: block; font-size: 14px; font-weight: 500; line-height: 1.3")}>{a.title}</span><span style={css("display: block; font-size: 12px; color: #6b6f7b; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis")}>{a.sub}</span></span>
<span className="pl-sev" style={css(`${a.sevStyle}; height: 22px; padding: 0 9px; border-radius: 11px; font-size: 11px; font-weight: 600; display: inline-flex; align-items: center; flex: none`)}>{a.sev}</span><button type="button" className="pl-arr pl-ghost" onClick={a.snooze} aria-label="Snooze for today" title="Snooze for today"><Icon size={15} w={1.8}><path d="M13.7 21a2 2 0 0 1-3.4 0M18 8a6 6 0 0 0-9.3-5M6.3 6.3A6 6 0 0 0 6 8c0 7-3 9-3 9h14M3 3l18 18"></path></Icon></button><button type="button" className="pl-arr" onClick={a.act} aria-label={a.btn}><Icon size={13} w={2}><path d="M7 17L17 7M9 7h8v8"></path></Icon></button>
</div></Fragment>))}
{v.noAtt && (<><div style={css("padding: 20px 0; font-size: 14px; color: #1f7a4c")}>All clear. Nothing needs attention.</div></>)}
{v.hasSnoozed && (<><button type="button" className="pl-lnk2" onClick={v.restoreSnz} style={css("font-size: 12px; padding: 10px 0; color: #5d616d; align-self: flex-start")}>{v.snzTxt} · Restore</button></>)}
</div></>)}
{v.isApprTab && (<><div style={css("display: flex; flex-direction: column")}>
{v.appr.map((d, i) => (<Fragment key={i}><div style={css("display: flex; align-items: center; gap: 14px; padding: 10px 0; border-bottom: 1px dashed #e4e6eb")}>
<span style={css("background: radial-gradient(circle at 50% 40%, #ffffff 0%, #ddd3ff 65%); box-shadow: 0 8px 18px -6px rgba(124,58,237,.45), inset 0 0 0 1px rgba(255,255,255,.9); color: #5b3fd0; width: 40px; height: 40px; border-radius: 20px; flex: none; display: flex; align-items: center; justify-content: center; font: 600 11px 'JetBrains Mono', monospace")}>{d.part}</span>
<span style={css("flex: 1; min-width: 0")}><span style={css("display: block; font-size: 14px; font-weight: 500")}>{d.env}{d.prs.length > 0 && (<> · <PrLinks prs={d.prs} /></>)}</span><span style={css("display: block; font-size: 12px; color: #6b6f7b; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis")}>{d.by} · {d.short} · {d.when}</span></span>
<ExtLink url={d.runUrl} onClick={d.approve} style={css("display: inline-flex; align-items: center; height: 32px; padding: 0 14px; border-radius: 16px; border: 0; background: #121214; color: #fff; font: 500 12px Inter, sans-serif; cursor: pointer; flex: none")}>Approve</ExtLink><button type="button" className="pl-arr" onClick={d.open} aria-label="Review details"><Icon size={13} w={2}><path d="M7 17L17 7M9 7h8v8"></path></Icon></button>
</div></Fragment>))}
<button type="button" className="pl-lnk2" onClick={v.goAwait} style={css("font-size: 13px; padding: 12px 0; align-self: flex-start")}>See all {v.awaitN} in history</button>
</div></>)}
</div>
</div>
</div>

<div className="pl-mc pl-s3 pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.6) 0%, rgba(255,255,255,0) 50%), rgba(200,232,214,.55); border: 1px solid rgba(255,255,255,.8)")}>
<div style={css("display: flex; justify-content: space-between; align-items: center; gap: 8px")}><span style={css("font-size: 15px; font-weight: 500")}>Success rate</span><span style={css("height: 24px; padding: 0 10px; border-radius: 12px; background: #c6e1d2; color: #1f5b40; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center")}>All time</span></div>
<div style={css("display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap")}><span className="pl-big">{v.rateInt}<span style={css("color: #6f8a7c")}>{v.rateDec}</span></span><span style={css("font-size: 12px; color: #1f5b40; font-weight: 500")}>{v.rate14} last 14 days</span></div>
<svg viewBox="0 0 260 70" width="100%" preserveAspectRatio="none" aria-hidden="true" style={css("flex: 1; min-height: 24px; display: block")}><path d={v.sparkFill} fill="rgba(95,159,128,.14)"></path><path d={v.spark} fill="none" stroke="#4f9271" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"></path></svg>
<button type="button" onClick={v.goFailed} style={css("display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 36px; padding: 0 14px; border-radius: 18px; border: 0; background: #cfe6d9; color: #1f5b40; font: 500 12px Inter, sans-serif; cursor: pointer; flex: none")}>{v.okN} succeeded · {v.failN} failed<Icon size={14} w={2}><path d="M9 6l6 6-6 6"></path></Icon></button>
</div>

<div className="pl-mc pl-s3 pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.72) 0%, rgba(255,255,255,.2) 48%), rgba(255,255,255,.38); border: 1px solid rgba(255,255,255,.85)")}>
<div style={css("display: flex; justify-content: space-between; align-items: center; gap: 8px")}><span style={css("font-size: 15px; font-weight: 500")}>Deploys today <span style={css("font-size: 12px; color: #6b6f7b; font-weight: 400")}>· {v.week7} in 7d</span></span><button type="button" className="pl-arr" onClick={v.goHistory} aria-label="See today's deploys"><Icon size={13} w={2}><path d="M7 17L17 7M9 7h8v8"></path></Icon></button></div>
<div style={css("display: flex; align-items: center; gap: 10px; flex-wrap: wrap")}><span className="pl-big">{v.todayN}</span><span style={css(`display: inline-flex; align-items: center; gap: 6px; ${v.deltaColor}; font-size: 12px; font-weight: 500`)}><span style={css(`${v.deltaDot}; width: 20px; height: 20px; border-radius: 10px; color: #fff; display: flex; align-items: center; justify-content: center`)}><Icon size={11} w={2.4}><path d="M7 17L17 7M9 7h8v8"></path></Icon></span>{v.dayDelta} vs yesterday</span></div>
<div style={css("display: flex; align-items: flex-end; gap: 7px; flex: 1; min-height: 40px")}>{v.week.map((w, i) => (<Fragment key={i}><div style={css("flex: 1 1 0; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 5px")}><div style={css(`${w.h}; width: 100%; max-width: 28px; border-radius: 8px`)}></div><span style={css(`${w.lStyle}; font-size: 11px`)}>{w.lbl}</span></div></Fragment>))}</div>
</div>

<div className="pl-mc pl-s3 pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.6) 0%, rgba(255,255,255,0) 50%), rgba(208,202,252,.55); border: 1px solid rgba(255,255,255,.8)")}>
<div style={css("display: flex; justify-content: space-between; align-items: center; gap: 8px")}><span style={css("font-size: 15px; font-weight: 500")}>Approvals</span><span style={css("height: 24px; padding: 0 10px; border-radius: 12px; background: #c9c3f6; color: #3a2a9c; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center")}>Action</span></div>
<div style={css("display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap")}><span className="pl-big">{v.awaitN}</span><span style={css("font-size: 12px; color: #3d414c")}>{v.oldestTxt}</span><span style={css("margin-left: auto; display: flex; padding-left: 8px")}>{v.apprPeople.map((p, i) => (<Fragment key={i}><span title={p.n} style={css(`${p.style}; width: 28px; height: 28px; border-radius: 14px; border: 2px solid #e3e1fb; margin-left: -8px; display: flex; align-items: center; justify-content: center; font: 600 10px Inter, sans-serif`)}>{p.ini}</span></Fragment>))}</span></div>
<div style={css("display: flex; flex-direction: column; gap: 7px; margin-top: auto")}>
<button type="button" className="pl-opt" onClick={v.setAppr} style={css("display: flex; align-items: center; justify-content: space-between; height: 36px; padding: 0 14px; border-radius: 18px; border: 0; background: #d1ccf8; color: #2e2280; font: 500 12px Inter, sans-serif; cursor: pointer")}>{v.apprLatest}<Icon size={14} w={2}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"></path></Icon></button>
<button type="button" onClick={v.goAwait} style={css("display: flex; align-items: center; justify-content: space-between; height: 36px; padding: 0 14px; border-radius: 18px; border: 0; background: #121214; color: #fff; font: 500 12px Inter, sans-serif; cursor: pointer")}>Review approvals<Icon size={14} w={2}><path d="M7 17L17 7M9 7h8v8"></path></Icon></button>
</div>
</div>

<div className="pl-mc pl-s3 pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.72) 0%, rgba(255,255,255,.2) 48%), rgba(255,255,255,.38); border: 1px solid rgba(255,255,255,.85)")}>
<div style={css("display: flex; justify-content: space-between; align-items: center; gap: 8px")}><span style={css("font-size: 15px; font-weight: 500")}>Releases</span><span style={css("height: 24px; padding: 0 10px; border-radius: 12px; background: #f1f2f5; color: #3d414c; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center")}>All time</span></div>
<div style={css("display: flex; align-items: center; gap: 14px; flex: 1; min-height: 0")}>
<div className="pl-ring" style={css("position: relative; flex: none; aspect-ratio: 1 / 1")}><svg width="100%" height="100%" viewBox="0 0 100 100" aria-hidden="true" style={css("display: block")}><circle cx="50" cy="50" r="42" fill="none" stroke="#f1f2f5" strokeWidth="9"></circle><circle cx="50" cy="50" r="42" fill="none" stroke="#6d4fd8" strokeWidth="9" strokeDasharray={v.ringOk} transform="rotate(-90 50 50)"></circle><circle cx="50" cy="50" r="42" fill="none" stroke="#f06a8a" strokeWidth="9" strokeDasharray={v.ringFail} strokeDashoffset={v.ringFailOff} transform="rotate(-90 50 50)"></circle><circle cx="50" cy="50" r="42" fill="none" stroke="#c9cbd3" strokeWidth="9" strokeDasharray={v.ringOther} strokeDashoffset={v.ringOtherOff} transform="rotate(-90 50 50)"></circle></svg><div style={css("position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center")}><span style={css("font: 500 16px Inter, sans-serif; letter-spacing: -0.02em")}>{v.totalN}</span><span style={css("font-size: 10px; color: #6b6f7b")}>releases</span></div></div>
<div style={css("display: flex; flex-direction: column; gap: 7px; font-size: 12px; color: #3d414c; min-width: 0")}><span style={css("display: flex; align-items: center; gap: 6px; white-space: nowrap")}><span style={css("width: 8px; height: 8px; border-radius: 4px; background: #6d4fd8; flex: none")}></span>{v.okN} ok</span><span style={css("display: flex; align-items: center; gap: 6px; white-space: nowrap")}><span style={css("width: 8px; height: 8px; border-radius: 4px; background: #f06a8a; flex: none")}></span>{v.failN} failed</span><span style={css("display: flex; align-items: center; gap: 6px; white-space: nowrap")}><span style={css("width: 8px; height: 8px; border-radius: 4px; background: #c9cbd3; flex: none")}></span>{v.otherN} other</span></div>
</div>
<div className="pl-opt" style={css("font-size: 12px; color: #6b6f7b; padding-top: 8px; border-top: 1px solid #f1f2f5; flex: none")}>{v.rollN} rollbacks recorded</div>
</div>

<div className="pl-s5 pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.72) 0%, rgba(255,255,255,.2) 48%), rgba(255,255,255,.38); border: 1px solid rgba(255,255,255,.85); border-radius: 26px; padding: 18px 20px; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; min-width: 0")}>
<div style={css("display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex: none")}><div><h2 style={css("margin: 0; font: 500 16px Inter, sans-serif")}>Activity</h2><div className="pl-opt" style={css("font-size: 12px; color: #6b6f7b; margin-top: 2px")}>Deploys per day · tap a bar</div></div><div style={css("display: flex; gap: 6px; align-items: center")}><div className="pl-seg2" role="group" aria-label="Range"><button type="button" className={v.r7} onClick={v.set7}>7D</button><button type="button" className={v.r14} onClick={v.set14}>14D</button></div><button type="button" className="pl-arr" onClick={v.prevDay} aria-label="Previous day"><Icon size={14} w={2}><path d="M15 6l-6 6 6 6"></path></Icon></button><button type="button" className="pl-arr" onClick={v.nextDay} aria-label="Next day"><Icon size={14} w={2}><path d="M9 6l6 6-6 6"></path></Icon></button></div></div>
<div style={css("display: flex; align-items: baseline; gap: 8px; flex: none; flex-wrap: wrap")}><span className="pl-big">{v.selTot}</span><span style={css("font-size: 12px; color: #6b6f7b")}>deploys on {v.selDay} · {v.selRate} ok · {v.selFail} failed</span></div>
<div style={css("display: flex; align-items: flex-end; gap: 4px; flex: 1; min-height: 40px")}>
{v.act.map((p, i) => (<Fragment key={i}><button type="button" onClick={p.pick} aria-label={p.aria} style={css("flex: 1 1 0; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 5px; border: 0; background: transparent; padding: 0; cursor: pointer; font: inherit")}>
{p.isSel && (<><span style={css("height: 20px; padding: 0 6px; border-radius: 10px; background: #e4f56a; font-size: 10px; font-weight: 600; color: #121214; display: flex; align-items: center; white-space: nowrap; flex: none")}>{p.tot}</span></>)}
<span style={css(`${p.h}; width: 100%; max-width: 24px; border-radius: 8px; display: block`)}></span>
<span style={css(`${p.lStyle}; font-size: 10px; flex: none`)}>{p.d}</span>
</button></Fragment>))}
</div>
</div>

<div className="pl-mc pl-s4 pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.72) 0%, rgba(255,255,255,.2) 48%), rgba(255,255,255,.38); border: 1px solid rgba(255,255,255,.85)")}>
<div style={css("display: flex; justify-content: space-between; align-items: center; gap: 8px")}><div><div style={css("font-size: 15px; font-weight: 500")}>Promotions</div><div className="pl-opt" style={css("font-size: 12px; color: #6b6f7b; margin-top: 2px")}>Most behind · backend</div></div><button type="button" className="pl-arr" onClick={v.goPromotions} aria-label="Open promotions"><Icon size={13} w={2}><path d="M7 17L17 7M9 7h8v8"></path></Icon></button></div>
<div style={css("display: flex; flex-direction: column; gap: 9px; flex: 1; min-height: 0; justify-content: center")}>
{v.hasPromoMsg && (<><div style={css("font-size: 12px; color: #6b6f7b")}>{v.promoMsg}</div></>)}{v.topPromo.map((p, i) => (<Fragment key={i}><div style={css("display: flex; flex-direction: column; gap: 5px")}><span style={css("display: flex; justify-content: space-between; gap: 8px; font-size: 12px")}><span style={css("min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap")}>{p.txt}</span><b style={css("font-weight: 600; flex: none")}>{p.n}</b></span><span style={css("display: block; height: 6px; border-radius: 3px; background: #f1f0fb; overflow: hidden")}><span style={css(`${p.bar}; display: block; height: 6px; border-radius: 3px; background: #8b74e8`)}></span></span></div></Fragment>))}
</div>
<div className="pl-opt" style={css("display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding-top: 10px; border-top: 1px solid #f1f2f5")}>
<div><div style={css("font: 400 20px Inter, sans-serif")}>{v.bSync}</div><div style={css("font-size: 11px; color: #6b6f7b")}>In sync</div></div>
<div style={css("border-left: 1px solid #f1f2f5; padding-left: 12px")}><div style={css("font: 400 20px Inter, sans-serif")}>{v.bBehind}</div><div style={css("font-size: 11px; color: #6b6f7b")}>Behind</div></div>
<div style={css("border-left: 1px solid #f1f2f5; padding-left: 12px")}><div style={css("font: 400 20px Inter, sans-serif; color: #b4233a")}>{v.bBroken}</div><div style={css("font-size: 11px; color: #6b6f7b")}>Broken</div></div>
</div>
</div>

<div className="pl-mc pl-s3 pl-glass" style={css("background: linear-gradient(160deg, rgba(255,255,255,.72) 0%, rgba(255,255,255,.2) 48%), rgba(255,255,255,.38); border: 1px solid rgba(255,255,255,.85)")}>
<div style={css("flex: none")}><div style={css("font-size: 15px; font-weight: 500")}>Regions</div><div className="pl-opt" style={css("font-size: 12px; color: #6b6f7b; margin-top: 2px")}>Share of the {v.envN} environments</div></div>
<div className="pl-fill" style={css("display: flex; flex-direction: column; gap: 12px; justify-content: space-around")}>
{v.regBars.map((r, i) => (<Fragment key={i}><button type="button" onClick={r.open} style={css("display: flex; flex-direction: column; gap: 5px; border: 0; background: transparent; padding: 0; cursor: pointer; text-align: left; font: inherit; color: #121214")}>
<span style={css("display: flex; justify-content: space-between; gap: 8px; width: 100%")}><span style={css("font-size: 13px; font-weight: 500")}>{r.name} <span style={css("font: 400 11px 'JetBrains Mono', monospace; color: #6b6f7b")}>{r.code}</span></span><span style={css(`${r.pctStyle}; font-size: 13px; font-weight: 500`)}>{r.pct}</span></span>
<span style={css("display: block; width: 100%; height: 6px; border-radius: 3px; background: #f1f2f5; overflow: hidden")}><span style={css(`${r.bar}; display: block; height: 6px; border-radius: 3px`)}></span></span>
<span className="pl-opt" style={css("font-size: 11px; color: #6b6f7b")}>{r.sub}</span>
</button></Fragment>))}
</div>
</div>

</div>
</section>
  );
}

function Environments({ v }: { v: PulseVM }) {
  return (
<section className="pl-scr" style={css("display: flex; flex-direction: column; gap: 18px")}>
<div><h1 style={css("margin: 0; font-size: 30px; font-weight: 500; letter-spacing: -0.02em")}>Environments</h1><p style={css("margin: 6px 0 0; font-size: 15px; color: #646978")}>Health, branches and last deploy for every environment. Click one for details.</p></div>
<div style={css("display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between")}>
<div style={css("display: flex; flex-wrap: wrap; gap: 8px")}>{v.tierChips.map((f, i) => (<Fragment key={i}><button type="button" className={f.cls} onClick={f.pick}>{f.label} <span style={css("opacity: .7")}>{f.n}</span></button></Fragment>))}</div>
<div style={css("display: flex; gap: 8px; flex-wrap: wrap; align-items: center")}>
<span className="pl-selw"><select className="pl-sel" aria-label="Region" value={v.envRegion} onChange={v.onRegion} style={css("height: 40px; border-radius: 20px; border: 0; padding: 0 14px; background: #e8eaef; font: 500 13px Inter, system-ui, sans-serif; color: #16181d")}><option value="all">All regions</option>{v.regOpts.map((o, i) => (<Fragment key={i}><option value={o.code}>{o.label}</option></Fragment>))}</select><Icon size={14} w={2}><path d="M6 9l6 6 6-6"></path></Icon></span>
<label style={css("display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 20px; background: #e8eaef; color: #646978; width: 240px; max-width: 100%; box-sizing: border-box")}><Icon size={16} w={1.8}><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></Icon><input aria-label="Search environments" placeholder="Search name or branch" value={v.envQ} onChange={v.onEnvQ} style={css("border: 0; background: transparent; font: 400 13px Inter, system-ui, sans-serif; width: 100%; outline: none; color: #16181d")} /></label>
</div>
</div>
<div className="pl-card pl-fill" style={css("overflow-x: auto; padding: 14px 8px 4px; border-radius: 22px")}>
<table className="pl-t" style={css("min-width: 860px")}>
<thead><tr><th scope="col" style={css("width: 28%")}>Environment</th><th scope="col" style={css("width: 12%")}>Health</th><th scope="col" style={css("width: 20%")}>Frontend</th><th scope="col" style={css("width: 20%")}>Backend</th><th scope="col" style={css("width: 20%")}>Last deploy</th></tr></thead>
<tbody>
{v.envRows.map((e, i) => (<Fragment key={i}><tr className="pl-rowc" onClick={rowOpen(e.open)}>
<td><div style={css("display: flex; flex-direction: column; gap: 3px")}><span style={css("display: flex; align-items: center; gap: 8px")}><button type="button" className="pl-lnk2" onClick={e.open}>{e.name}</button>{e.prod && (<><span style={css("height: 20px; padding: 0 7px; border-radius: 6px; background: #f1ecff; color: #5b3fd6; font-size: 11px; font-weight: 600; display: inline-flex; align-items: center")}>PROD</span></>)}</span><span style={css("font: 400 12px 'JetBrains Mono', monospace; color: #646978")}>{e.region}</span>{e.hasNote && (<><span style={css("font-size: 12px; color: #a04a12")}>{e.note}</span></>)}</div></td>
<td><span style={css(`${e.hStyle}; display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border-radius: 13px; font: 500 12px 'JetBrains Mono', monospace; white-space: nowrap`)}><span style={css(`${e.hDot}; width: 6px; height: 6px; border-radius: 3px`)}></span>{e.ms}</span></td>
<td><div style={css("display: flex; flex-direction: column; gap: 2px")}><span style={css("font: 500 13px 'JetBrains Mono', monospace")}>{e.fe}</span><span style={css("font-size: 12px; color: #646978")}>{e.feAge}</span></div></td>
<td><div style={css("display: flex; flex-direction: column; gap: 2px")}><span style={css("font: 500 13px 'JetBrains Mono', monospace")}>{e.be}</span><span style={css("font-size: 12px; color: #646978")}>{e.beAge}</span></div></td>
<td><div style={css("display: flex; align-items: center; gap: 8px; flex-wrap: wrap")}><span style={css(`${e.lStyle}; height: 26px; padding: 0 10px; border-radius: 13px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center; white-space: nowrap`)}>{e.lLabel}</span><span style={css("font-size: 12px; color: #646978")}>{e.lAge}</span></div></td>
</tr></Fragment>))}
</tbody>
</table>
{v.noEnv && (<><div style={css("padding: 40px; text-align: center; color: #646978; font-size: 14px")}>No environments match. Try another filter.</div></>)}
</div>
</section>
  );
}

function Promotions({ v }: { v: PulseVM }) {
  return (
<section className="pl-scr" style={css("display: flex; flex-direction: column; gap: 18px")}>
<div style={css("display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-end; justify-content: space-between")}>
<div><h1 style={css("margin: 0; font-size: 30px; font-weight: 500; letter-spacing: -0.02em")}>Promotions</h1><p style={css("margin: 6px 0 0; font-size: 15px; color: #646978")}>Commits merged upstream but not yet promoted to the next stage.</p></div>
<span style={css("display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 18px; background: #fff; font-size: 13px; color: #3d414c")}><Icon size={14} w={1.8}><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></Icon>Next QA window <b style={css("font-weight: 600; color: #16181d")}>{v.nextWindow}</b></span>
</div>
<div style={css("display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between")}>
<div style={css("display: flex; gap: 10px; flex-wrap: wrap; align-items: center")}>
<div className="pl-seg" style={css("display: inline-flex; gap: 2px; background: #e8eaef; border-radius: 20px; padding: 3px")}><button type="button" className={v.sBe} onClick={v.setBe}>Backend</button><button type="button" className={v.sFe} onClick={v.setFe}>Frontend</button></div>
<div className="pl-seg" style={css("display: inline-flex; gap: 2px; background: #e8eaef; border-radius: 20px; padding: 3px")}><button type="button" className={v.sPipe} onClick={v.setPipe}>Pipeline order</button><button type="button" className={v.sMost} onClick={v.setMost}>Most behind</button></div>
</div>
<div style={css("display: flex; gap: 16px; font-size: 13px; color: #3d414c; flex-wrap: wrap")}><span><b style={css("font-weight: 600; color: #1f7a4c")}>{v.pSync}</b> in sync</span><span><b style={css("font-weight: 600; color: #a04a12")}>{v.pBehind}</b> behind</span><span><b style={css("font-weight: 600; color: #b4233a")}>{v.pBroken}</b> broken</span></div>
</div>
<div className="pl-card pl-fill" style={css("padding: 8px 20px; border-radius: 22px; display: flex; flex-direction: column")}>
{v.hasPromoMsg && (<><div style={css("padding: 40px; text-align: center; color: #646978; font-size: 14px")}>{v.promoMsg}</div></>)}{v.promoRows.map((p, i) => (<Fragment key={i}><button type="button" className="pl-rowb" onClick={p.open} style={css("padding: 14px 0; border: 0; border-bottom: 1px solid #f1f2f5; background: transparent; font: inherit")}>
<span style={css("min-width: 0")}><span style={css("display: block; font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis")}>{p.from}</span><span style={css("display: block; font: 400 12px 'JetBrains Mono', monospace; color: #646978")}>{p.fromB}</span></span>
<Icon size={16} w={1.8} stroke="#646978"><path d="M5 12h14M13 6l6 6-6 6"></path></Icon>
<span style={css("min-width: 0")}><span style={css("display: block; font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis")}>{p.to}</span><span style={css("display: block; font: 400 12px 'JetBrains Mono', monospace; color: #646978")}>{p.toB}</span></span>
<span className="pl-rb3" style={css("height: 8px; border-radius: 4px; background: #f1f2f5; overflow: hidden; display: block")}><span style={css(`${p.bar}; display: block; height: 8px; border-radius: 4px`)}></span></span>
<span className="pl-rb4" style={css("display: flex; justify-content: flex-end")}><span style={css(`${p.chip}; height: 26px; padding: 0 10px; border-radius: 13px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center; white-space: nowrap`)}>{p.label}</span></span>
</button></Fragment>))}
</div>
</section>
  );
}

function History({ v }: { v: PulseVM }) {
  return (
<section className="pl-scr" style={css("display: flex; flex-direction: column; gap: 18px")}>
<div><h1 style={css("margin: 0; font-size: 30px; font-weight: 500; letter-spacing: -0.02em")}>History</h1><p style={css("margin: 6px 0 0; font-size: 15px; color: #646978")}>Every deploy, approval and run. Click a row for the full commit and links.</p></div>
<div style={css("display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between")}>
<div style={css("display: flex; flex-wrap: wrap; gap: 8px")}>{v.stChips.map((f, i) => (<Fragment key={i}><button type="button" className={f.cls} onClick={f.pick}>{f.label} <span style={css("opacity: .7")}>{f.n}</span></button></Fragment>))}</div>
<div style={css("display: flex; gap: 8px; flex-wrap: wrap; align-items: center")}>
<span className="pl-selw"><select className="pl-sel" aria-label="Environment" value={v.histEnv} onChange={v.onHistEnv} style={css("height: 40px; border-radius: 20px; border: 0; padding: 0 14px; background: #e8eaef; font: 500 13px Inter, system-ui, sans-serif; color: #16181d; max-width: 200px")}><option value="all">All environments</option>{v.envNames.map((o, i) => (<Fragment key={i}><option value={o.name}>{o.name}</option></Fragment>))}</select><Icon size={14} w={2}><path d="M6 9l6 6 6-6"></path></Icon></span>
<div className="pl-seg" style={css("display: inline-flex; gap: 2px; background: #e8eaef; border-radius: 20px; padding: 3px")}>{v.ranges.map((r, i) => (<Fragment key={i}><button type="button" className={r.cls} onClick={r.pick}>{r.label}</button></Fragment>))}</div>
<label style={css("display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 20px; background: #e8eaef; color: #646978; width: 240px; max-width: 100%; box-sizing: border-box")}><Icon size={16} w={1.8}><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></Icon><input aria-label="Search history" placeholder="Branch, PR, person, commit" value={v.histQ} onChange={v.onHistQ} style={css("border: 0; background: transparent; font: 400 13px Inter, system-ui, sans-serif; width: 100%; outline: none; color: #16181d")} /></label>
</div>
</div>
<div className="pl-card pl-fill" style={css("overflow-x: auto; padding: 14px 8px 4px; border-radius: 22px")}>
<table className="pl-t" style={css("min-width: 900px")}>
<thead><tr><th scope="col" style={css("width: 15%")}>Status</th><th scope="col" style={css("width: 14%")}>Environment</th><th scope="col" style={css("width: 22%")}>Change</th><th scope="col" style={css("width: 17%")}>By</th><th scope="col" style={css("width: 14%")}>Run / PR</th><th scope="col" style={css("width: 9%")}>Took</th><th scope="col" style={css("width: 9%")}>When</th></tr></thead>
<tbody>
{v.histRows.map((d, i) => (<Fragment key={i}><tr className="pl-rowc" onClick={rowOpen(d.open)}>
<td><span style={css(`${d.stStyle}; height: 26px; padding: 0 10px; border-radius: 13px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center; white-space: nowrap`)}>{d.stLabel}</span></td>
<td style={css("font-weight: 500")}>{d.env}</td>
<td><div style={css("display: flex; align-items: center; gap: 8px")}><span style={css(`${d.partStyle}; height: 22px; min-width: 26px; border-radius: 6px; font: 600 11px 'JetBrains Mono', monospace; display: inline-flex; align-items: center; justify-content: center`)}>{d.part}</span><button type="button" className="pl-lnk2" onClick={d.open} style={css("font: 500 13px 'JetBrains Mono', monospace")}>{d.branch} <span style={css("color: #646978; font-weight: 400")}>{d.short}</span></button></div></td>
<td style={css("color: #3d414c; font-size: 13px")}>{d.by}</td>
<td><div style={css("display: flex; flex-direction: column; gap: 2px; font: 400 12px 'JetBrains Mono', monospace")}><span>{d.runUrl ? <a className="pl-xt" href={d.runUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open workflow run ${d.runTxt}`}>{d.runTxt}</a> : d.runTxt}</span><span style={css("color: #646978")}><PrLinks prs={d.prs} /></span></div></td>
<td style={css("color: #3d414c; font-size: 13px; white-space: nowrap")}>{d.dur}</td>
<td style={css("color: #3d414c; font-size: 13px; white-space: nowrap")}>{d.when}</td>
</tr></Fragment>))}
</tbody>
</table>
{v.noHist && (<><div style={css("padding: 40px; text-align: center; color: #646978; font-size: 14px")}>No deploys match these filters.</div></>)}
</div>
<div style={css("display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap")}><span style={css("font-size: 13px; color: #646978")}>Showing {v.histShown} of {v.histTotal} deploys</span>{v.hasMoreHist && (<><button type="button" className="pl-btn" onClick={v.loadMore}>Load more</button></>)}</div>
</section>
  );
}

function Drawer({ v }: { v: PulseVM }) {
  return (
<div className="pl-scrim" onClick={v.closeDrawer}><div onClick={v.stopProp} role="dialog" aria-modal="true" aria-label="Details" style={css("width: 460px; max-width: 100%; height: 100%; overflow-y: auto; background: rgba(255,255,255,.8); -webkit-backdrop-filter: blur(30px) saturate(1.5); backdrop-filter: blur(30px) saturate(1.5); border-left: 1px solid rgba(255,255,255,.95); padding: 24px; box-sizing: border-box; border-radius: 28px 0 0 28px; box-shadow: -12px 0 40px rgba(20,22,30,.12)")}>
{v.isEnvDrawer && (<><div style={css("display: flex; flex-direction: column; gap: 18px")}>
<div style={css("display: flex; justify-content: space-between; align-items: center")}><span style={css("font: 400 12px 'JetBrains Mono', monospace; color: #646978")}>{v.dvRegion}</span><button type="button" aria-label="Close" onClick={v.closeDrawer} style={css("width: 36px; height: 36px; border-radius: 18px; border: 0; background: #f1f2f5; display: flex; align-items: center; justify-content: center; cursor: pointer")}><Icon size={16} w={1.8}><path d="M6 6l12 12M18 6L6 18"></path></Icon></button></div>
<h2 style={css("margin: 0; font-size: 22px; font-weight: 500")}>{v.dvName}</h2>
<div style={css("display: flex; gap: 8px; flex-wrap: wrap")}><span style={css(`${v.dvHStyle}; height: 26px; padding: 0 10px; border-radius: 13px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center`)}>{v.dvHealth}</span><span style={css(`${v.dvLStyle}; height: 26px; padding: 0 10px; border-radius: 13px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center`)}>{v.dvLast}</span><span style={css("background: #f1f2f5; color: #3d414c; height: 26px; padding: 0 10px; border-radius: 13px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center")}>{v.dvTier}</span></div>
<div style={css("display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px")}>
<div style={css("background: #f6f7f9; border-radius: 18px; padding: 14px")}><div style={css("font-size: 12px; color: #646978; font-weight: 500")}>Frontend</div><div style={css("font: 500 14px 'JetBrains Mono', monospace; margin-top: 6px")}>{v.dvFe}</div><div style={css("font-size: 12px; color: #646978; margin-top: 2px")}>{v.dvFeAge}</div></div>
<div style={css("background: #f6f7f9; border-radius: 18px; padding: 14px")}><div style={css("font-size: 12px; color: #646978; font-weight: 500")}>Backend</div><div style={css("font: 500 14px 'JetBrains Mono', monospace; margin-top: 6px")}>{v.dvBe}</div><div style={css("font-size: 12px; color: #646978; margin-top: 2px")}>{v.dvBeAge}</div></div>
</div>
{v.dvHasPromo && (<><div style={css("display: flex; flex-direction: column; gap: 6px")}><span style={css("font-size: 12px; color: #646978; font-weight: 500")}>Promotions</span>{v.dvPromos.map((p, i) => (<Fragment key={i}><div style={css("display: flex; justify-content: space-between; gap: 10px; font-size: 13px; padding: 8px 0; border-bottom: 1px solid #f1f2f5")}><span>{p.txt}</span><span style={css(`${p.chip}; height: 24px; padding: 0 10px; border-radius: 12px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center; white-space: nowrap`)}>{p.label}</span></div></Fragment>))}</div></>)}
<UptimeBlock env={v.dvName} />
<div style={css("display: flex; flex-direction: column; gap: 4px")}><span style={css("font-size: 12px; color: #646978; font-weight: 500")}>Recent deploys</span>
{v.dvDeps.map((d, i) => (<Fragment key={i}><button type="button" onClick={d.open} style={css("display: flex; align-items: center; gap: 10px; padding: 10px 0; border: 0; border-bottom: 1px solid #f1f2f5; background: transparent; text-align: left; cursor: pointer; font: inherit; color: #16181d")}><span style={css(`${d.partStyle}; height: 22px; min-width: 26px; border-radius: 6px; font: 600 11px 'JetBrains Mono', monospace; display: inline-flex; align-items: center; justify-content: center`)}>{d.part}</span><span style={css("flex: 1; min-width: 0; font: 400 13px 'JetBrains Mono', monospace")}>{d.branch} {d.short}</span><span style={css(`${d.stStyle}; height: 24px; padding: 0 10px; border-radius: 12px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center; white-space: nowrap`)}>{d.stLabel}</span></button></Fragment>))}
{v.dvNoDeps && (<><span style={css("font-size: 13px; color: #646978; padding: 8px 0")}>No deploys in the loaded history.</span></>)}
</div>
<button type="button" className="pl-btn pl-dk" onClick={v.dvHistory} style={css("align-self: flex-start")}>See all deploys for this environment</button>
</div></>)}
{v.isDepDrawer && (<><div style={css("display: flex; flex-direction: column; gap: 18px")}>
<div style={css("display: flex; justify-content: space-between; align-items: center")}><span style={css("font: 400 12px 'JetBrains Mono', monospace; color: #646978")}>{v.ddRun}</span><button type="button" aria-label="Close" onClick={v.closeDrawer} style={css("width: 36px; height: 36px; border-radius: 18px; border: 0; background: #f1f2f5; display: flex; align-items: center; justify-content: center; cursor: pointer")}><Icon size={16} w={1.8}><path d="M6 6l12 12M18 6L6 18"></path></Icon></button></div>
<h2 style={css("margin: 0; font-size: 22px; font-weight: 500")}>{v.ddPartName} to {v.ddEnv}</h2>
<div style={css("display: flex; gap: 8px; flex-wrap: wrap")}><span style={css(`${v.ddStStyle}; height: 26px; padding: 0 10px; border-radius: 13px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center`)}>{v.ddStLabel}</span><span style={css("background: #f1f2f5; color: #3d414c; height: 26px; padding: 0 10px; border-radius: 13px; font-size: 12px; font-weight: 500; display: inline-flex; align-items: center")}>{v.ddDate}</span></div>
<div style={css("background: #f6f7f9; border-radius: 18px; padding: 16px; display: flex; flex-direction: column; gap: 6px")}><span style={css("font-size: 12px; color: #646978; font-weight: 500")}>Branch and version</span><span style={css("font: 500 14px 'JetBrains Mono', monospace")}>{v.ddBranch}</span><span style={css("font: 400 12px 'JetBrains Mono', monospace; color: #3d414c; word-break: break-all")}>{v.ddVer}</span></div>
<div style={css("display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px")}>
<div style={css("background: #f6f7f9; border-radius: 18px; padding: 14px")}><div style={css("font-size: 12px; color: #646978; font-weight: 500")}>By</div><div style={css("font-size: 13px; font-weight: 500; margin-top: 6px; word-break: break-word")}>{v.ddBy}</div></div>
<div style={css("background: #f6f7f9; border-radius: 18px; padding: 14px")}><div style={css("font-size: 12px; color: #646978; font-weight: 500")}>Pull request</div><div style={css("font-size: 13px; font-weight: 500; margin-top: 6px")}><PrLinks prs={v.ddPrs} none="None" /></div></div>
<div style={css("background: #f6f7f9; border-radius: 18px; padding: 14px")}><div style={css("font-size: 12px; color: #646978; font-weight: 500")}>Took</div><div style={css("font-size: 13px; font-weight: 500; margin-top: 6px")}>{v.ddDur}</div></div>
</div>
{v.ddAwait && (<><div style={css("background: #fff0e3; border-radius: 18px; padding: 16px; display: flex; flex-direction: column; gap: 12px")}><span style={css("font-size: 14px; color: #a04a12; font-weight: 500")}>This deploy is waiting for an admin to approve it.</span><div style={css("display: flex; gap: 8px; flex-wrap: wrap")}><ExtLink url={v.ddUrl} cls="pl-btn pl-dk" onClick={v.ddApprove}>Approve and deploy</ExtLink><ExtLink url={v.ddUrl} cls="pl-btn" onClick={v.ddReject} style={css("background: #fff")}>Reject</ExtLink></div></div></>)}
<DeployContents key={v.ddId} id={v.ddId} admin={v.admin} />
{v.ddBack && <RollbackHelp key={v.ddId} b={v.ddBack} now={v.now} />}
<ExtLink url={v.ddUrl} cls="pl-btn" onClick={v.ddWorkflow} style={css("align-self: flex-start")}><Icon size={14} w={1.8}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></path></Icon>Open workflow run</ExtLink>
</div></>)}
</div></div>
  );
}

function SignIn({ v }: { v: PulseVM }) {
  return (
<div className="pl-scrim pl-center" onClick={v.closeModal}><div onClick={v.stopProp} role="dialog" aria-modal="true" aria-label="Admin sign-in" style={css("width: 420px; max-width: 100%; background: rgba(255,255,255,.82); -webkit-backdrop-filter: blur(30px) saturate(1.5); backdrop-filter: blur(30px) saturate(1.5); border: 1px solid rgba(255,255,255,.95); border-radius: 28px; padding: 24px; box-sizing: border-box; box-shadow: 0 20px 50px rgba(20,22,30,.2); display: flex; flex-direction: column; gap: 16px")}>
<div style={css("display: flex; justify-content: space-between; align-items: center")}><h2 style={css("margin: 0; font-size: 20px; font-weight: 500")}>Admin sign-in</h2><button type="button" aria-label="Close" onClick={v.closeModal} style={css("width: 36px; height: 36px; border-radius: 18px; border: 0; background: #f1f2f5; display: flex; align-items: center; justify-content: center; cursor: pointer")}><Icon size={16} w={1.8}><path d="M6 6l12 12M18 6L6 18"></path></Icon></button></div>
<p style={css("margin: 0; font-size: 14px; color: #646978; line-height: 1.5")}>{v.modalWhy}</p>
<label style={css("display: flex; flex-direction: column; gap: 6px")}><span style={css("font-size: 12px; color: #646978; font-weight: 500")}>Admin password</span><input type="password" autoComplete="current-password" autoFocus onKeyDown={v.onPwKey} value={v.pw} onChange={v.onPw} style={css("height: 44px; border-radius: 22px; border: 0; background: #f1f2f5; padding: 0 18px; font: 400 14px Inter, system-ui, sans-serif; color: #16181d")} /></label>
<div style={css("display: flex; gap: 8px; justify-content: flex-end")}><button type="button" className="pl-btn" onClick={v.closeModal}>Cancel</button><button type="button" className="pl-btn pl-dk" onClick={v.signIn} disabled={v.signingIn}>Sign in</button></div>
</div></div>
  );
}

// Not drawn in the design, which only says it "opens on the live tracker": the existing Insights page, in the new shell.
function Insights() {
  return (
    <section className="pl-scr pl-ov" style={css('display: flex; flex-direction: column; gap: 18px')}>
      <div className="v3" data-theme="light">
        <InsightsTab />
        <p style={css('margin: 20px 0 0; font-size: 13px; color: #646978')}>
          Edit or import deploys, manage environments, set freeze windows or compare branches in <a href="/manage" style={css('text-decoration: underline')}>admin tools</a>.
        </p>
      </div>
    </section>
  );
}

export default function PulseView({ v }: { v: PulseVM }) {
  return (
<div className={v.pageCls} style={css("box-sizing: border-box; padding: 16px; min-height: 100vh; background: radial-gradient(34% 40% at 72% 18%, rgba(178,160,255,.55) 0%, rgba(178,160,255,0) 70%), radial-gradient(30% 36% at 22% 78%, rgba(120,226,180,.42) 0%, rgba(120,226,180,0) 70%), radial-gradient(28% 34% at 96% 62%, rgba(255,184,140,.4) 0%, rgba(255,184,140,0) 70%), radial-gradient(40% 40% at 45% 50%, rgba(255,175,205,.28) 0%, rgba(255,175,205,0) 70%), radial-gradient(55% 45% at 0% 0%, #cfe3f6 0%, rgba(207,227,246,0) 70%), #eceef4")}>
<div className="pl-shell" style={css("max-width: 1600px; margin: 0 auto; box-sizing: border-box; background: rgba(255,255,255,.32); border: 1px solid rgba(255,255,255,.9); border-radius: 32px; -webkit-backdrop-filter: blur(30px) saturate(1.5); backdrop-filter: blur(30px) saturate(1.5); padding: 16px; display: flex; gap: 16px; box-shadow: 0 30px 60px -34px rgba(20,22,30,.22)")}>
<Rail v={v} />
<div className="pl-col" style={css("flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px")}>
<TopBar v={v} />
{v.screen === 'Insights' ? <Insights /> : v.loading ? <div role="status" style={css('padding: 40px 4px; font-size: 15px; color: #5d616d')}>Loading fleet data...</div> : (<>
{v.screen === 'Overview' && <Overview v={v} />}
{v.screen === 'Changes' && <ChangesScreen envs={v.envNames.map((e) => e.name)} now={v.now} admin={v.admin} openDeploy={v.openDeploy} />}
{v.screen === 'Environments' && <Environments v={v} />}
{v.screen === 'Promotions' && <Promotions v={v} />}
{v.screen === 'History' && <History v={v} />}
</>)}
</div>
</div>
{v.hasDrawer && <Drawer v={v} />}
{v.hasModal && <SignIn v={v} />}
{v.hasToast && (<><div className="pl-toast" role="status"><Icon size={16} w={1.8}><path d="M5 12l5 5 9-10"></path></Icon>{v.toast}</div></>)}
</div>
  );
}
