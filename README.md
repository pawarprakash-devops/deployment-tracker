# VidAI Deployment Tracker

Deployment tracking, release-governance and delivery-metrics dashboard for VidAI. Next.js 16 (App Router) + Neon Postgres + Tailwind 4, deployed to Vercel (`https://vidai-deployments.vercel.app`) by `.github/workflows/deploy.yaml` on every push to `main`.

> Next.js 16 has breaking changes vs. older versions — read `node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).

## Pages

The main dashboard follows the approved "VidAI Delivery redesign" (Pulse style). Code: `app/(v2)/pulse/`.

| Screen | What it is |
|-----|-----------|
| **Overview** (`/`) | Fleet summary bar, latest deploys, the live deploy with its usual duration, "Needs your eyes" (alerts, snooze for today, approvals), success rate, deploys today, releases, 14-day activity, most-behind promotions, regions |
| **Environments** (`/?tab=environments`) | Health, frontend / backend branch and last deploy per environment, with a detail drawer |
| **Promotions** (`/?tab=promotions`) | Commits behind per promotion pair, backend or frontend, and the next QA window |
| **History** (`/?tab=history`) | Every deploy with status, environment, date and text filters, and a detail drawer |
| **Insights** (`/?tab=insights`) | DORA metrics, deploy calendar, distributions, failures and leaderboard (admin sign-in, `GET /api/admin/stats`) |
| **Admin tools** (`/manage`) | The previous dashboard. Holds what the redesign does not draw: edit / import / delete deploys, environment targets, freeze windows, branch compare, release notes, fleet globe, drift radar, dark theme and the `⌘K` palette |

`PulseView.tsx` is the design's markup with its inline styles kept as CSS strings (`css.ts` converts them), `pulse.css` its stylesheet with every class prefixed `pl-`, `usePulse.ts` the view model, `usePulseData.ts` the fetching and `data.ts` the API mapping. **Approve** and **Reject** open the GitHub run: the tracker has no API that can approve a GitHub environment review.

The sections below on 3D motion, release tools and look describe `/manage` and Insights.
Legacy URLs redirect automatically (`next.config.ts`): `/classic`, `/jira`, `/tickets`, `/health`, `/home`, `/pipeline`, `/my-view` → `/`, and `/admin` → `/?tab=insights`.

Sections inside a tab are standalone components that talk through window events: `tracker:data-changed`, `tracker:refresh`, `tracker:compare`, `tracker:edit-deployment`, `tracker:delete-deployment`, `tracker:auth-changed`, `tracker:freeze-changed`. `AdminGate` shows a sign-in card on Tickets and Insights for non-admins.

### Changes, uptime, alerts and rollback help (2026-12-23)

- **Changes** (`/?tab=changes`): the features, fixes and product modules in each deploy, read from its pull requests. A promotion is expanded into the PRs inside it; PRs that an earlier promotion already took to that branch are left out. The module comes from the title scope (`fix(ims): ...`), else words in the title, else the folders changed, else the description (`lib/changes.ts`). Both app repos are private, so **summaries of PR descriptions are only sent to a signed-in admin**; titles, modules and authors are public like the rest of the tracker.
- **Where is my PR?** (same page): the environments a PR reached, directly, inside a promotion, or as a port (same title, other branch). A failed or cancelled run's PR counts from the next successful deploy; a rollback takes the last deploy out again.
- PRs are read from GitHub once and kept in `pr_cache`. The scheduled check fills it in the background; the first full pass takes several runs, and the pages say what is still missing.
- **Scheduled check**: `.github/workflows/monitor.yaml` calls `POST /api/cron` about every 10 minutes (GitHub may delay it). It stores one health check per environment (`health_checks`, 90 days) and sends Google Chat alerts: a **production** environment that fails two checks in a row and its recovery, and any deploy that is In Progress or Queued for 2 h or waiting for approval for 4 h (once each; rows older than 48 h are ignored). Limits: `lib/monitor-rules.ts`.
- **Uptime** is in the environment drawer: 24 h / 7 d / 30 d, one bar per day, and response time before and after the last deploy.
- **Rollback help** is in the drawer of the newest deploy of a part when it failed, and on production also when it succeeded: the last good deploy and a link to the right workflow. The tracker never starts a rollback.
- **Freeze check**: `GET /api/freeze/check?environment=<name>`, asked by the vidai-devops deploy workflows before they start.
- New tables are created on first use; there is no migration to run.

### 3D motion and release tools (2026-11-23)

| Feature | Where | Notes |
|---|---|---|
| **3D tilt + entrances** | Stat cards, environment cards, radar cards | One delegated pointer listener (`useTilt3D` in `app/(v2)/motion.tsx`) sets `--tilt-x/--tilt-y`; CSS does the transform. Stat cards rise in and environment cards flip in one after another. Off on touch devices |
| **Micro-motion** | Stats, Insights bars, status pills | `CountUp` numbers, bars grow in, the success checkmark spins in once |
| **Fleet globe** | Deployments, under the stats | `FleetGlobe.tsx`: rotating CSS 3D globe with a pin per AWS region (`regions.ts`, shared with `ReleaseEnvs`), coloured by the worst latest-deploy status there (failed / deploying / healthy) |
| **3D drift radar** | Top of Promotion Radar | `RadarScope.tsx`: tilted radar with a sweep; one blip per promotion pair, further out = more unpromoted commits (log scale); click a blip to open that pair |
| **Release notes** | 📝 button in an opened radar pair | `ReleaseNotes.tsx`: pulls both repos' `base...head` commits from `/api/drift/commits`, groups them (features / fixes / perf / refactors / chores / other), drops merge noise, links PRs; copy for Slack or download `.md` |
| **Deploy calendar** | Insights | `DeployHeatmap.tsx`: 26-week GitHub-style heatmap of deploys per IST day, red outline on days with a failure; click a day to list its deploys. Pages `/api/deployments` with `offset` to cover the full window |
| **Deploy freeze windows** | Banner at the top of Deployments; ❄️ badge in history | `ReleaseFreeze.tsx` + `/api/freeze`. Admins schedule a freeze for one environment or all (max 14 days, IST times, reason + name); the board shows active (red) and next-7-days (blue) freezes, and history rows deployed inside a freeze get **❄️ in freeze**. Freezes are cancelled, never deleted. Informational only: they don't block the webhook or the workflows |

Every animation is disabled under `prefers-reduced-motion`, and all colours come from `tokens.css`, so both themes work (the light/dark toggle is in the top bar).

### Look and layout (2026-11-23, #39)

- **VidAI terracotta palette** (`tokens.css` v4): warm charcoal dark theme with VidAI's coral `#e17e61`, warm off-white light theme with a deeper `#b8553a` for contrast. Failures use crimson so they never read as the accent. Text on an accent background uses `--on-accent` (≥ 4.5:1 in both themes). Spacing and type tokens (`--space-*`, `--fs-*`, `--lh-*`) feed the shared `ui.tsx` components.
- **Insights** cards, tiles, chips and banners are styled in `shell.css` (they used to render unstyled).
- **Phones:** at ≤ 900 px the top bar wraps and the tabs go full width under it; at ≤ 640 px the search hint, updated stamp and fleet-health text hide, card grids go to one column, and wide charts scroll sideways instead of stretching the page.

## Environments are self-registering

**A new environment = a `tracker` block in that environment's vidai-devops `clusters.json` entry. Nothing changes in this repo.** Its first deploy webhook creates the `environments` row and every view (board column, ordering, compare branch, drift pair, region/cluster chip, live probe) picks it up from there.

The deploy workflows add an optional `tracker` object to the `POST /api/webhook` body (`environment` then equals `tracker.env`):

```json
"tracker": {
  "env": "Pre-Prod Egypt",          // exact environments.name (existing envs keep their current names)
  "production": false,
  "group": "preprod",               // preview | demo | qa | stage | preprod | prod | lms | other
  "column": "preprod-egypt",        // board column id, /^[a-z0-9-]{1,40}$/
  "column_label": "Pre-Prod · Egypt",
  "region": "eu-central-1",
  "api_url": "https://preprod-euc-api.vidaisolutions.com/api/",   // backend health probe; may be null
  "frontend_url": "https://preprod-euc.vidaisolutions.com",      // may be null
  "branch": "preprod_egypt",        // release branch deployed to this env; may be null
  "promotes_from": "preprod",       // drift pair promotes_from -> branch; may be null
  "order": 5,                       // display_order
  "cluster": "preprod-euc-ecs-cluster"
}
```

- **Webhook:** with a valid `tracker.env` the environment is taken verbatim (no guessing); `is_production` = `tracker.production` (else `group == "prod"`, else the name). A missing env is created with `display_order = tracker.order` (else max+1). Every post from the env's owning cluster (below) then updates the row's metadata columns with the non-null values it carries (including `display_order` and `is_production`; `clusters.json` is the source of truth) and sets `meta_updated_at`. Validation lives in `lib/env-meta.ts` (`parseTrackerBlock`): wrong types and over-long strings are dropped, an unknown `group` becomes `other`, a bad `column` id is dropped (the name-based column is used), URLs must be http(s). The status ladder, open-row matching, reruns and alerts are unchanged.
- **One owner per environment.** Several clusters can post the same env (e.g. `Preview` from the 99999 preview cluster, branch `dev`, and from `ai-preview`, branch `ai`). `environments.cluster` (the clusters.json key, `tracker.cluster`) is the owner: only a post with that cluster updates the metadata; a post from any other cluster is still recorded as a deployment of the env, metadata untouched. An unowned env is claimed by the first post from a *primary* cluster: one whose `tracker.branch` is null or equals the env's known release branch (`LEGACY_ENV_BRANCH` in `lib/env-meta.ts`, e.g. Preview → `dev`), so `ai-preview` can never claim Preview even if it deploys first. A post without `tracker.cluster` never writes metadata. To move ownership, set `environments.cluster` by hand (or to NULL so the next primary post re-claims it).
- **Nulls never overwrite.** Every metadata column is updated with `COALESCE`, so a null `branch` / `promotes_from` / URL (LMS, Refera, Stage EUW2/USE1, ai-preview) keeps the stored value, and an env without both `promotes_from` and `branch` produces no drift pair. LMS and Production (Refera) use `column: "other"` / `column_label: "Other"` (rank 1, or 4 when production, as before).
- **Migration (once, after deploying this):** `POST /api/migrate` as admin adds the nullable columns `env_group, column_id, column_label, region, api_url, frontend_url, branch, promotes_from, cluster, meta_updated_at` to `environments` (additive, `ADD COLUMN IF NOT EXISTS`). Note `POST /api/migrate` also runs its older idempotent data fixes. Until it has run, the webhook logs a warning (pg `42703`) and records the deployment exactly as before, and every reader falls back.
- **Fallbacks:** each surface uses the metadata when it is set and its built-in table otherwise, so envs that have not sent a `tracker` block yet look the same as before:

| Surface | From metadata | Fallback |
|---|---|---|
| Environment cards order | `display_order` | `environments` table order |
| Compare branch | `branch` | `ENV_DEFAULT_BRANCH` |
| Drift pairs | every env with `promotes_from` + `branch` (deduped, overrides the same pair) | static `PAIRS` |
| Insights region · cluster chip | `region`, `cluster` | `ENV_CLUSTER` / name regex |
| Live probes + card region | `api_url`, `region` | static `PROBE_TARGETS` for envs without an `api_url` / host regex |

Tests for the validation and column/rank mapping: `npm test` (`node --test`, no extra dependency).

## Environments and ordering

Environments are rows in the `environments` table and are **auto-created by the webhook** on first sight. The UI orders cards by `display_order`:

`Preview (1)` → `Demo-Preview (1.5)` → `QA (2)` → `Stage / Stage EUW2 (3)` → `Pre-Prod (4)` → `Pre-Prod USW (5)` → `Production (Ankura) (6)` → `Production (Neotia/Babyjoy) (7)` → `Production (8)` → `LMS (9)`. `Production USW` is auto-created at the end of this list on its first deploy; set its `display_order` by hand if the cards should sit next to the other productions.

Branch → environment map used for compare: `dev`→Preview, `demo`→Demo-Preview, `qa`→QA, `stage`→Stage, `preprod`→Pre-Prod, `preprod_usw`→Pre-Prod USW, `prod_ank`→Production (Ankura), `prod_neo`→Production (Neotia/Babyjoy), `prod_citmer`→Production USW, `preprod_egypt`→Pre-Prod Egypt, `prod_egypt`→Production Egypt (branch not created yet).

Promotion chain used by the drift (Release Radar) view: `dev` (Preview) → `qa` (QA) → `demo` (Demo-Preview) and → `preprod` (Pre-Prod India) → `stage` (Stage), → `preprod_usw` (Pre-Prod USW) → `prod_citmer` (Production USW); `preprod` → `prod_neo` and → `prod_ank`. A branch that does not exist yet (e.g. a new release branch before go-live) shows as "not created yet" for that pair only.

**Fallback only:** when a post has no valid `tracker` block (older workflows, manual posts), the environment name is guessed by `normalizeEnvironment` in `app/api/webhook/route.ts`. It matches, in order, against the raw environment + notes + branch names. First, the raw environment alone is checked for **Egypt** (eu-central-1): Production Egypt (`production-euc`, `prod_egypt`, "Production EUC"; refuses a preceding `pre`) and Pre-Prod Egypt (`preprod-euc`, `preprod_egypt`, "Pre-Prod EUC" / "Pre-Prod Egypt"). Then Production USW (`production-usw`, `prod-usw`, `prod_usw`, "Production USW", and its release branch `prod_citmer` / `prod-citmer` / `citmer`) and then Pre-Prod USW (`pre-prod-usw`, `preprod_usw`, "Pre-Prod USW"); the Production USW pattern refuses a preceding `pre`, because `preprod_usw` contains `prod_usw` (and `citmer` refuses a preceding `preprod_` / `pre-prod-`). Then on the combined text: `euw2` → Stage EUW2; `use1` → Stage USE1; `demo` / `preview-ecs-cluster` / `demo-preview` → **Demo-Preview** (checked *before* QA so PR titles like "QA to Demo" don't match QA); `preview` → Preview; `qa-aps` / `qa` (raw env only) → QA; Production USW; Pre-Prod USW; pre-prod; `prod-ank`/`ankura`; `prod-neo`/`neotia`/`babyjoy`; `refera`; `prod`; `stage`; `lms`. Unknown names are cleaned (`-ecs-cluster` stripped) and registered as-is; an empty/`Other` environment falls back to **Demo-Preview**.

## Database

Neon Postgres (`DATABASE_URL`, pooled connection, SSL, pool max 20).

**environments** — `id` (UUID), `name` (unique), `is_production`, `display_order`, `created_at`, `updated_at`, plus the nullable self-registration metadata `env_group`, `column_id`, `column_label`, `region`, `api_url`, `frontend_url`, `branch`, `promotes_from`, `cluster`, `meta_updated_at` (see [Environments are self-registering](#environments-are-self-registering)).

**deployments** — `id` (UUID), `environment`, `status`, `deployment_type` (`standard` | `rollback` | `hotfix`), `branch`, `version`, `frontend_branch`, `backend_branch`, `frontend_version`, `backend_version`, `requested_by`, `approved_by`, `tested_by`, `deployed_by`, `ticket_link`, `notes`, `started_at`, `approved_at` (nullable `TIMESTAMPTZ`, set when a gated run leaves `Awaiting approval`), `completed_at`, `duration_seconds`, `created_at`, `updated_at`. All text columns are `TEXT` (widened so multiple PR authors fit); an index exists on `(frontend_branch, backend_branch)`.

`status` values: `Success`, `Awaiting approval`, `Queued`, `In Progress`, `Failed`, `Cancelled`, `Rejected`, `Rolled Back`, plus `Rerun - <status>` (see below). `Awaiting approval`, `Queued` and `In Progress` are the three **open** (non-final) statuses, ranked in that order. `Rejected` (approval declined) is a final status. `approved_at` is added idempotently (`ADD COLUMN IF NOT EXISTS`) by the webhook on first use and by `/api/migrate`, so no manual migration is needed before deploying. Note `lib/db.ts` does not list the `Rerun - …` values in its `Deployment` type.

### Rerun behaviour
When the webhook receives a payload whose `ticket_link` (the GitHub Actions run URL) already exists, it **inserts a new row** with status `Rerun - <status>` and notes prefixed `🔄 Rerun:` — the original failed row is kept in history (earlier versions updated in place). The one-off `GET /api/migrate` cleanup deletes `Failed` rows that have a later `Success` row for the same `ticket_link`.

### Two-phase reporting (In Progress, then final status)
A pipeline can report the same run twice and the tracker updates the **same row**. Always send `ticket_link` = the Actions run URL (`.../actions/runs/<run_id>`) in both posts.

**POST 1 — pipeline start** (`status: "In Progress"`, no `completed_at`):
```bash
curl -X POST "$TRACKER_WEBHOOK_URL" -H "Authorization: Bearer $TRACKER_WEBHOOK_SECRET" -H "Content-Type: application/json" -d '{
  "environment":"qa-aps-ecs-cluster","status":"In Progress","deployment_type":"standard",
  "branch":"qa","version":"v1.2.3","frontend_branch":"qa","backend_branch":"qa",
  "requested_by":"alice","deployed_by":"GitHub Actions",
  "ticket_link":"https://github.com/org/repo/actions/runs/123456789",
  "notes":"Pipeline started","started_at":"2026-10-09T10:00:00Z"}'
```
**POST 2 — pipeline end** (same fields, final `status` = `Success` | `Failed` | `Cancelled` | `Rolled Back`, same `started_at`, plus `completed_at` and final `notes`):
```bash
curl -X POST "$TRACKER_WEBHOOK_URL" -H "Authorization: Bearer $TRACKER_WEBHOOK_SECRET" -H "Content-Type: application/json" -d '{
  "environment":"qa-aps-ecs-cluster","status":"Success","deployment_type":"standard",
  "branch":"qa","version":"v1.2.3","deployed_by":"GitHub Actions",
  "ticket_link":"https://github.com/org/repo/actions/runs/123456789",
  "notes":"Deployed; migrations applied","started_at":"2026-10-09T10:00:00Z","completed_at":"2026-10-09T10:08:30Z"}'
```
Matching rules (inside one transaction, serialised per `ticket_link` + environment):
- A row matches when it has the same `ticket_link`, the same **normalised** environment and an open status (`Awaiting approval`, `Queued`, `In Progress`, or their `Rerun - ` forms; newest first). The environment is normalised from the environment + notes + branches. If a **final** post finds no exact match, it falls back to in-progress rows with the same `ticket_link` in any environment: when exactly one exists it is updated in place and keeps its own environment (a `console.warn` logs both names; alerts use the row's environment); with zero or several, legacy behaviour applies (one run URL may legitimately report several environments). `Queued` / `In Progress` posts never use the fallback (exact match only).
- Final status + matching row: the row is **updated in place** (status, notes, `completed_at`, `duration_seconds` from the row's original `started_at`; branches/versions/people only when non-empty in the payload; `updated_at = NOW()`). A `Rerun - ` status prefix and `🔄 Rerun:` notes prefix are preserved. Response `200 {success, deployment, updated: true}`. Production failure / recovery alerts fire here, once.
- `In Progress` + matching open row: idempotent update of notes (and non-empty fields), `200`, no new row. If the row is `Queued` it is upgraded in place to `In Progress` (or `Rerun - In Progress`); its original `started_at` is kept.
- `Queued` is sent when a deploy run is **waiting behind an earlier deployment in the same FIFO lane** (cluster/component); notes should name the blocking run. It inserts a row like `In Progress` (no `completed_at`/duration, no alert). Transitions are always in place: `Queued` -> `In Progress` -> final, or `Queued` -> final. A `Queued` post for a row that is already `In Progress` never downgrades it (status kept, notes refreshed; e.g. the second lane of a both-component deploy). A duplicate `Queued` post is idempotent (`200`).
- `Awaiting approval` is sent when a run is **paused on a GitHub Environment approval** (before any FIFO lane is held). It inserts an open row (no `completed_at`/duration, no alert). Open statuses form a ladder, `Awaiting approval` < `Queued` < `In Progress`, and a post only moves a row **up** it: `Awaiting approval` -> `Queued` -> `In Progress` -> final, `Awaiting approval` -> `In Progress`, `Awaiting approval` -> final. A lower or equal post never downgrades (a late `Awaiting approval` after `In Progress` or `Queued` keeps the row's status and refreshes notes); duplicates are idempotent (`200`).
- **Duration starts at approval.** The first post that lifts a row out of `Awaiting approval` stamps `approved_at = NOW()`. When the final post arrives, `duration_seconds` is computed from `approved_at` (a `duration_seconds` sent by the workflow is ignored for such rows, since it would include the wait). A row that ends while still `Awaiting approval` as `Rejected` / `Cancelled` / `Failed` (rejected, expired or superseded) never ran and gets no duration (null). `approved_by` in the payload is stored on the transition.
- `Rejected` is a plain final status (`Rejected` -> `Rerun - Rejected` only on the rerun path). It never alerts, is not a failure, and is kept out of the success-rate denominator (like `Queued` / `Awaiting approval`; `Cancelled` and `Failed` stay in).
- Sparse `Queued` / `In Progress` posts (empty branch/version/people fields) never overwrite populated columns of the existing row.
- `Awaiting approval` / `Queued` / `In Progress` + only completed rows for that `ticket_link` (GitHub "re-run all jobs" keeps the run id): inserts a `Rerun - Awaiting approval` / `Rerun - Queued` / `Rerun - In Progress` row (notes `🔄 Rerun: ...`), `201`.
- Final status and no in-progress row: unchanged legacy behaviour (insert, or `Rerun - <status>` insert if the `ticket_link` exists), `201`.
- `Awaiting approval` / `Queued` / `In Progress` never compute a duration (`completed_at` / `duration_seconds` stay null) and **never alerts**. A stale `Queued` / `In Progress` row blocks nothing; it is simply the row the next final post for that run updates.

## Setup

```bash
npm install
# create .env.local (git-ignored) with the variables below
npm run dev                  # http://localhost:3000
```

`next dev` against Neon works only with network access to Neon; set `USE_MOCK_DATA=true` (development only) to enable the mock flag exported by `lib/db.ts`.

### Local preview without Neon

To run the app (including `/home` and `/pipeline`) without access to Neon, point the dev server at a throwaway Postgres. `lib/db.ts` always connects with `ssl: { rejectUnauthorized: false }`, so the local server must have **TLS enabled** (a self-signed certificate is enough; a plain non-TLS Postgres is refused).

1. Start a disposable Postgres with `ssl = on` and a self-signed cert/key (e.g. a container with `openssl req -x509 -nodes -newkey rsa:2048 -subj /CN=localhost` and `-c ssl=on -c ssl_cert_file=… -c ssl_key_file=…`).
2. Create the `environments` and `deployments` tables with the columns listed under [Database](#database) (all text columns `TEXT`; `id` UUID with a default such as `gen_random_uuid()`; `started_at` / `completed_at` timestamps). Insert a few rows, or post some through `POST /api/webhook`.
3. Set `DATABASE_URL` for the dev process only, e.g. `DATABASE_URL=postgres://…@localhost:<port>/<db> npm run dev` — do not put it in a committed file.

Jira stays off in this setup (see Known limits), so tickets appear with keys only.

### Environment variables

| Variable | Used by | Notes |
|----------|---------|-------|
| `DATABASE_URL` | all DB routes | Neon pooled connection string. **Never commit it.** |
| `WEBHOOK_SECRET` | `POST /api/webhook` | Expected as `Authorization: Bearer <secret>`. **If unset, the code falls back to a publicly known default** — always set it. |
| `ADMIN_TOKEN` | `middleware.ts`, `/api/auth` | Admin password. **If unset, falls back to a publicly known default** — always set it. |
| `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` | `/api/jira/*` | Jira Cloud site URL and an Atlassian API token (Basic auth, server-side only). Unset → the Tickets tab shows setup instructions |
| `JIRA_PUBLIC_READ` | `/api/jira/*`, Tickets tab, Jira fields on `/api/pipeline` | Default **true**: Jira data is readable without signing in. Set `false` to require an admin session again (the Tickets tab then shows a sign-in card) |
| `JIRA_DONE_STATUSES` | `/api/jira/stats` | Optional, comma-separated status names to treat as shipped/done (in addition to Jira's Done category and names like Done/Closed/Released/Deployed) |
| `JIRA_PROJECT_KEYS` | `/api/jira/stats`, key detection | Comma-separated project keys (e.g. `CORE,EMR`); required for metrics, and limits which `ABC-123` patterns count as tickets |
| `GCHAT_ALERT_WEBHOOK_URL` | `lib/alerts.ts` | Optional Google Chat webhook: alerts on failed **production** deployments and on production recovery with time-to-restore vs target (lower environments never alert) |
| `MTTR_TARGET_MINUTES` (default `30`) | `lib/alerts.ts` | MTTR target a recovery message is compared with |
| `GH_TOKEN` | `/api/compare`, `/api/drift`, `/api/changes` | GitHub token with read access to the compared repos |
| `CRON_SECRET` | `POST /api/cron` | Long random value, set in Vercel **and** as a GitHub Actions secret of this repo. Unset → the scheduled check answers 401 and nothing is stored |
| `USE_MOCK_DATA` | `lib/db.ts` | Dev-only mock flag |

Rotate the Neon password and admin/webhook secrets if they were ever committed to git history (earlier versions of these docs contained them).

## API

All `GET`s are public except the ones marked admin. `POST/PUT/PATCH/DELETE` need admin auth (see `AUTHENTICATION.md`) except `/api/webhook` (own secret) and `/api/auth*`.

| Endpoint | Description |
|----------|-------------|
| `GET /api/deployments?limit=&offset=` | History, newest first (default 500, max 1000). Rows whose `deployed_by` contains "Deployment Tracker" are excluded. ETag + 30 s edge cache |
| `POST /api/deployments` | Manual create (admin) |
| `PATCH /api/deployments/[id]` | Update any columns present in the body (admin) |
| `DELETE /api/deployments/[id]` | Delete (admin) |
| `GET /api/environments` · `POST` · `DELETE /api/environments/[id]` | Environment list/create/delete (writes need admin). 120 s edge cache |
| `POST /api/webhook` | CI ingestion (Bearer `WEBHOOK_SECRET`). Required: `environment` (or a valid `tracker.env`), `status`. Optional `tracker` block self-registers the environment (see [above](#environments-are-self-registering)). Accepts the deployment columns above; `deployment_type` defaults to `standard`, `started_at` to now, `duration_seconds` is computed from `completed_at`. Returns `201 {success, deployment}` for inserts, or `200 {success, deployment, updated: true}` when an `In Progress` row for the same run is updated (see [Two-phase reporting](#two-phase-reporting-in-progress-then-final-status)). `GET` is a liveness check |
| `GET /api/summary` | Whole-table counts for the Delivery pulse: `total`, `success`, `failed`, `queued`, `awaiting_approval`, `rejected`, `rollbacks`, `today`, 14-day `days`, latest status per environment. `awaiting_approval` (like `queued`) is not running, and with `rejected` it is excluded from the success rate the UI computes. 30 s edge cache |
| `GET /api/health` | Latest `Success` deployment per environment (used by `/health`; 60 s edge cache). It is **not** a live probe |
| `GET /api/cluster-health` | Live probes of every environment's self-registered `api_url`, plus the static fallback list for envs without one: 11 backend API URLs (Preview, Demo-Preview, QA, Stage, Stage EUW2, Pre-Prod India, Pre-Prod USW, Pre-Prod Egypt, Prod Ankura, Prod Neotia, Production USW; the last reports OFFLINE until it goes live) — `HEALTHY` (2xx/3xx ≤ 2000 ms), `DEGRADED` (slow or 4xx/5xx), `OFFLINE` (timeout 4.5 s / network error). 120 s edge cache. Backend only — there is no frontend/CloudFront chunk probe |
| `GET /api/compare?repo=&base=&head=&run_id=` | GitHub compare (ahead/behind, ≤30 commits, ≤50 files) between two refs; with only `head`, last 15 commits; optional Actions run details. **Admin only**, because it returns commit messages and file names of private repos. `repo` must be `vidaisolutions/vidai-react` (default) or `vidaisolutions/vidai-backend`. Needs `GH_TOKEN` |
| `GET /api/drift?repo=frontend\|backend` | Pending-commit counts per promotion pair (anchored on the last merged promotion PR; edge cache 120 s; needs `GH_TOKEN`) |
| `GET /api/drift/commits?repo=&base=&head=` | Every commit in `base...head`, newest first — loaded when a radar chip is opened (newest 300; beyond that the UI links to the GitHub compare view). Has a text filter in the UI |
| `GET /api/jira/filters` · `GET /api/jira/search?<filters>&sort=&limit=` | Option lists for the filter bar (people, types, priorities, statuses, labels, components, fix versions; cached 1 h) and the filtered ticket explorer (total + up to 200 issues). **Filter params** accepted by `search`, `stats` and `insights`: `assignee` (accountIds or `unassigned`), `reporter` (accountIds), `type`, `priority`, `status`, `label`, `component`, `version` (comma separated), `from` / `to` (created date, `YYYY-MM-DD`) and `q` (text). Values are validated and quoted before being put in JQL (admin) |
| `GET /api/jira/quality?days=` | Time to resolve and reopened bugs for the Tickets tab (public unless `JIRA_PUBLIC_READ=false`): bugs resolved per week with median/mean/p90 hours, by priority, distribution and the 10 slowest; reopen events per week, a cohort reopen rate (share of bugs first resolved in the window that were later reopened) and the recently reopened bugs. "Resolved" = reached QA Passed or any later stage; time to resolve = created until the first time that happened. Reads Jira changelogs (up to 800 bugs, `truncated` / `previousComplete` flags when a cap cuts the data); cached 2 min, `?fresh=1` bypasses |
| `GET /api/jira/insights?stuckDays=` · `GET /api/jira/release-notes[?id=]` | Ready-to-ship / stuck / bug trends / lead time; release-notes picker and per-deployment markdown (admin) |
| `GET /api/jira/issues?keys=` · `GET /api/jira/stats?days=` · `GET /api/jira/deployed` | Jira data (**admin session or `Bearer ADMIN_TOKEN` required** — unlike other GETs, because summaries/assignees are internal). `issues` resolves up to 100 keys; `stats` returns exact counts over all issues of `JIRA_PROJECT_KEYS` (Jira's approximate-count API), counts per workflow stage, open bugs, and the active sprint(s) from the Agile API (assignee breakdown samples the 500 most recently updated open issues); `deployed` maps keys → environments from the last 300 successful deployments. Uses Jira's `POST /rest/api/3/search/jql` |
| `GET /api/pipeline?sinceDays=` | Tickets grouped by furthest environment for `/home` and `/pipeline`. `sinceDays` 1–90 (default 30) bounds the non-success rows; successes are always the latest 300 non-tracker deployments. Ticket keys come from notes, branches, versions and ticket link (`JIRA_PROJECT_KEYS` filter). `Rerun - Success` counts as success; cancelled rows are ignored. Response: `generatedAt`, `configured`, `jiraAuthorised`, `jiraError`, `window {deployments, oldest, truncated}`, `columns[]` (id, name, environments, rank, `group` (preview/demo/qa/stage/preprod/prod/lms/other), isProduction, `health`, `activeDeploy`, `ticketCount`), `tickets[]` (max 150, newest first: `key`, `column`, `reached`, per-environment `environments` entries with state/first/last time/versions/deployer/run URL, `ageInStageDays`, `badges` hotfix/rolled_back/failed/stuck, plus Jira fields), `unlinked.deployments`, `notInJira`, `truncated`. **Deployment data is public; Jira fields** (`summary`, `type`, `priority`, `status`, `stage`, `assignee`, `url`) **are filled only for an admin session and only when `JIRA_*` is configured** — otherwise they are `null`. `Cache-Control`: `public, s-maxage=30, stale-while-revalidate=60` for anonymous, `private, max-age=30` for admin |
| `GET /api/admin/stats` | Aggregates + DORA metrics for the Insights tab (admin session required) |
| `GET /api/freeze` · `POST /api/freeze` · `DELETE /api/freeze/[id]` | Deploy freeze windows. GET (public): windows not cancelled that end in the future or ended in the last 90 days, with `active` and the server `now`. POST (admin): `{environment: "*" \| name, starts_at, ends_at (ISO), reason, created_by}`, max 14 days. DELETE (admin) sets `cancelled_at`. The `freeze_windows` table is created on first use (`lib/freeze.ts`); no migrate step |
| `GET/POST /api/migrate` | One-off schema/data maintenance (adds FE/BE columns, widens columns to TEXT, renames `Demo`→`Demo-Preview`, dedupes superseded failed rows). Idempotent; both POST and GET need admin |
| `POST /api/auth`, `DELETE /api/auth`, `GET /api/auth/session` | Admin login / logout / role check |

## CI/CD

- `.github/workflows/deploy.yaml` — build and deploy to Vercel (`vercel pull/build/deploy --prebuilt --prod`) on push to `main` or manual dispatch. Secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
- Feeding the tracker from `vidai-devops` deploys: see `AUTOMATIC_TRACKING.md` and `log-deployment-workflow.yaml`.

## Scripts (`scripts/`)

One-off importers/backfills: `import-history.js` (GH Actions runs, `--since`, `--dry-run`), `import-gh-history-rds.js`, `import-history-md.js` / `import-prod-history.js` (from `DEPLOYMENT-HISTORY-2026-08-24.md`), `fix-imported-actors.js` (actor backfill), `add-deployment-type.sql`.

## Project structure

```
app/
  (v2)/               # the whole UI (route group; one page, tabs via /?tab=)
    layout.tsx        # ShellProvider + AppShell (Suspense), loads tokens.css / shell.css
    page.tsx          # picks the tab from ?tab=
    tabs.ts           # tab ids, labels and hrefs
    AppShell.tsx      # top bar (theme, env health dots, role switch on My view), tab nav
    ctx.tsx ui.tsx    # lens + pipeline state; shared components and usePipeline()
    AdminGate.tsx     # sign-in card for Tickets and Insights
    DeploymentsTab.tsx  # ReleaseAdmin, ReleaseStats, ReleaseEnvs, ReleaseRadar, ReleaseHistory, ReleaseCompare
    PipelineTab.tsx  MyViewTab.tsx (DevLens QaLens RelLens MgmtLens)  TicketDrawer.tsx
    TicketsTab.tsx    # Jira dashboard
    InsightsTab.tsx InsightsLists.tsx   # DORA + telemetry
    HealthTab.tsx     # live probes + freshness
    tokens.css shell.css   # design tokens and shell styles, scoped to .v2
    motion.tsx        # useTilt3D, CountUp, useReducedMotion
    FleetGlobe.tsx RadarScope.tsx ReleaseNotes.tsx DeployHeatmap.tsx ReleaseFreeze.tsx regions.ts
  api/{deployments,environments,webhook,health,cluster-health,compare,drift,freeze,admin/stats,jira,migrate,auth}/
  api/pipeline/route.ts   # GET /api/pipeline
lib/pipeline.ts       # buildPipeline(): deployments -> tickets/columns, optional Jira enrichment
lib/pipeline-types.ts # client-safe response types for /api/pipeline
lib/db.ts             # pg Pool + types
lib/alerts.ts         # Google Chat failure / recovery alerts (called by the webhook)
lib/auth.ts           # isAdminRequest for GET routes with internal data
lib/jira.ts           # Jira Cloud client, key extraction, admin check for /api/jira/*
lib/freeze.ts         # freeze_windows table (created on first use)
middleware.ts         # admin auth for non-GET /api/*
scripts/              # importers
.github/workflows/    # deploy.yaml
```

## Known limits

- No Jira data without `JIRA_BASE_URL` / `JIRA_EMAIL` / `JIRA_API_TOKEN` (and `JIRA_PROJECT_KEYS`) **and** an admin login. Anonymous viewers, and any environment without those variables, see ticket keys and deployment data only (`summary`, assignee, status, stuck badges are empty; `/pipeline` and the lenses show a note). Jira enrichment covers at most 100 tickets per response.
- `/api/drift` (promotion radar, also shown in the Release lens) and `/api/compare` need `GH_TOKEN`; without it the radar does not load.
- `/api/pipeline` looks at the latest 300 successful deployments plus up to 300 non-success rows within `sinceDays`, and returns at most 150 tickets (`window.truncated` / `truncated` flag it). Tickets are only found when a Jira key appears in the deployment notes, branch, version or ticket link.
- The redesign is additive: `/home`, `/pipeline` and `/api/pipeline` are new; existing routes, APIs and the database schema are unchanged. The top-bar search is a placeholder (not implemented yet).
- Design background: `docs/REDESIGN-PROPOSAL-ROLE-BASED-UX.md` and `docs/redesign/`.

## Related docs

`AUTHENTICATION.md` · `AUTOMATIC_TRACKING.md` · `QUICKSTART_AUTO_TRACKING.md` · `docs/ROADMAP.md` · historical setup logs: `SETUP_COMPLETE.md`, `DEPLOY_TO_VERCEL.md`, `DEPLOYMENT_SUCCESS.md`, `INTEGRATION_COMPLETE.md`, `REDESIGN_COMPLETE.md`.
