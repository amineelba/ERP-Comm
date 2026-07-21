# Global Comm ERP

Internal ERP for Global Communication Corporate (`erp.globalcomm.ma`). Proprietary,
multi-tenant-capable modular monolith — see `docs/architecture.md` for the full target
architecture (the source of truth for every decision below) and `docs/claude-code-prompt.md`
for the build contract this codebase is developed against.

**Status:** Phase 1 — Foundation (tenancy/RLS, identity, RBAC+ABAC, numbering, audit) in progress.

## Prerequisites

- Node.js 20+ (22 recommended)
- pnpm 10+ (`corepack enable` will pick up the pinned version from `package.json`)
- PostgreSQL 16 reachable locally — either:
  - `docker compose up -d` (starts Postgres 16 via `docker-compose.yml`), or
  - a native local Postgres 16 install/cluster.

## Setup

```bash
pnpm install
cp .env.example .env.local   # then edit the DB URLs if your local Postgres differs
                              # and set ENCRYPTION_KEY/AUTH_SECRET (see comments in the file)
pnpm db:setup                 # runs migrations, then provisions the restricted app role
```

`.env.local` is loaded by Next.js automatically for `pnpm dev`/`build`/`start`, and by the
Drizzle scripts (`drizzle.config.ts`, `src/shared/db/migrate.ts`, `src/shared/db/provision.ts`)
via `dotenv`. It is git-ignored — never commit real secrets; `.env.example` documents every
required variable.

### Two database roles, on purpose

`DATABASE_URL` is the connection the **running app** (and tests) use — a least-privilege,
non-superuser role (`erp_app`) that Row-Level Security actually applies to.
`DATABASE_ADMIN_URL` is a table-owner role with DDL/GRANT privileges, used by
`drizzle-kit`/`db:migrate`/`db:provision`, and by the durable queue adapter (pg-boss manages
its own `pgboss` schema — see docs/adr/0002).

This split exists because PostgreSQL never enforces RLS for a superuser, and
`FORCE ROW LEVEL SECURITY` only changes behavior for a non-superuser table _owner_ — if the
app connected as the same role that ran migrations (and thus owns every table), every RLS
policy in `src/shared/db/migrations/0002_enable_row_level_security.sql` would be silently
inert. `pnpm db:provision` (idempotent, safe to rerun every deploy) creates `erp_app` and
grants it row-level access — nothing more — to every table, including ones added by later
migrations. See `src/shared/kernel/env.ts` and `docs/architecture.md` §5.2.

## Running

```bash
pnpm dev      # http://localhost:3000
pnpm build    # production build
pnpm start    # serve the production build
```

`GET /api/health` returns `{ "status": "ok" }` and is used as the readiness check in tests
and CI.

## Testing

```bash
pnpm typecheck        # tsc --noEmit
pnpm lint              # ESLint, including the tenant-scope rule (eslint-rules/)
pnpm format:check      # Prettier check (pnpm format to fix)
pnpm test              # unit + integration (Vitest) — requires DATABASE_URL
pnpm test:unit         # unit only, no DB required
pnpm test:integration  # integration only (DB-backed)
pnpm test:coverage     # full suite with coverage thresholds enforced
pnpm test:e2e          # Playwright e2e smoke tests (builds+starts the app first)
```

Integration tests and `pnpm db:migrate` need `DATABASE_URL` pointing at a real, disposable
Postgres — see Prerequisites. CI provisions this via a `postgres:16` service container
(`.github/workflows/ci.yml`); the same tests run unchanged locally against
`docker-compose.yml` or a native cluster.

Playwright is configured to use a sandbox-cached Chromium binary when present
(`/opt/pw-browsers/chromium`) and falls back to Playwright's normal managed browser
resolution otherwise — run `pnpm exec playwright install --with-deps chromium` once on a
machine without that cache (CI does this automatically).

## Database

- **ORM:** Drizzle ORM + Drizzle Kit, versioned migrations only — no GUI schema edits
  (ADR-005). Schema root: `src/shared/db/schema.ts`, re-exporting per-entity files under
  `src/shared/db/schema/` (tenants, users, roles, numbering, audit, auth, reference data).
- **Migrations:** `src/shared/db/migrations/`, generated with `pnpm db:generate` (or
  `drizzle-kit generate --custom` for hand-written SQL) and applied with `pnpm db:migrate`
  (uses `DATABASE_ADMIN_URL`).
- **Row-Level Security:** every tenant-scoped table has RLS enabled + forced
  (`0002_enable_row_level_security.sql`) — see "Two database roles, on purpose" above.
- **Inspect:** `pnpm db:studio` opens Drizzle Studio against `DATABASE_ADMIN_URL`.

## Repository layout

```
/app                      # Next.js App Router
/src
  /modules                # bounded contexts land here from Phase 1 on
  /shared
    /kernel                # env schema, cross-cutting types
    /ports                 # StoragePort, EmailPort, QueuePort, PdfPort, Repository
    /adapters               # in-memory fakes (tests) + real adapters (in-memory/, blob/, resend/, queue/, pdf/)
    /db                    # Drizzle client, schema, migrations
    /observability          # structured logger, correlation_id/tenant_id context
/tests
  /unit /integration /e2e /permission /security
/docs                    # architecture, build contract, design system, ADRs
```

See `docs/architecture.md` §7.1 for the full target layout as modules ship.

## Conventions

- TypeScript `strict` + `noUncheckedIndexedAccess`; no `any` in domain code once it lands.
- Domain/application code never imports `drizzle-orm` or `pg` directly — only
  `src/shared/db/`, `src/shared/adapters/`, or a module's `infrastructure/` folder may.
  Enforced by the `tenant-scope/no-raw-drizzle-outside-infrastructure` ESLint rule
  (`eslint-rules/`), the seed of the tenant-scope lint gate required by
  `docs/architecture.md` §5.2.
- Conventional commits.

## CI

`.github/workflows/ci.yml` runs, in order, on every push/PR: typecheck → lint → format
check → unit tests → migration dry-run (disposable DB) → integration tests → coverage
threshold → build → e2e smoke tests. Any red step blocks merge.
