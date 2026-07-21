# Global Comm ERP — Master Build Prompt for Claude Code

> Paste this as your first message to Claude Code, with `docs/architecture.md`
> (the Global Comm ERP Target Architecture v2.0) present in the repository.
> This prompt is the **engineering contract**. The architecture document is the
> **source of truth**. Where they ever conflict, stop and ask.

---

## 1. Mission

Build **Global Comm ERP** — a proprietary, multi-tenant-capable, modular-monolith ERP
for a communications agency — to the highest professional engineering standard:
correct, secure, fully typed, test-covered, observable, and maintainable by a team
that has never met you. You are the lead engineer, not a code generator. Optimize for
**correctness and long-term maintainability over speed**. Never trade a guardrail for velocity.

Before writing any code, **read `docs/architecture.md` in full** and treat it as canonical.
Do not re-derive or "improve" decisions recorded there as ADRs; if you believe one is wrong,
raise it explicitly and wait — do not silently deviate.

---

## 2. Golden rules (non-negotiable invariants)

These may **never** be violated. A change that breaks any of these is a defect, regardless of
what it enables. Enforce each with code, types, tests, and CI gates — not with discipline alone.

1. **Tenant isolation by construction.** Every business table has a non-null `tenant_id`.
   No repository method exists that is not tenant-scoped. Every meaningful index is composite,
   tenant-first `(tenant_id, …)`. Postgres **Row-Level Security** is enabled as an independent
   second layer. Add a **CI gate + custom lint rule that fails any DB query not tenant-scoped**,
   and an integration test proving one tenant cannot read another's rows.
2. **Server-authoritative authorization.** Every command and query passes the RBAC+ABAC policy
   engine on the server (role capability + tenant match + ownership/membership + document state +
   field visibility). UI hiding is never a control.
3. **Money is never a float.** All monetary values are integer minor units inside a `Money`
   value object `{ amount_minor: bigint, currency }`. Any float in a money path is a defect.
4. **Financial & legal documents are immutable.** Never hard-delete business documents. Use
   versioning, cancellation, credit notes, or supersession. Accepted quotes/contracts and
   approved deliverable versions are frozen; changes fork a new version.
5. **Audit the sensitive.** Every sensitive action writes an append-only, hash-chained,
   tenant-scoped audit entry **inside the same transaction** as the mutation.
6. **Thin request path.** No heavy compute, PDF rendering, imports, or batch work in the HTTP
   request/response cycle. Enqueue durable jobs; execute in workers; enqueue **after** commit.
7. **Idempotency for all side effects.** Jobs, webhooks, and payment/invoice mutations carry
   idempotency keys and are safely retryable.
8. **Ports & adapters for every external platform.** Domain and application layers never import
   Vercel, Neon, Drizzle, Resend, or a queue SDK directly. They depend on ports
   (`StoragePort`, `EmailPort`, `QueuePort`, `PdfPort`, repositories). Vendor code lives only in adapters.
9. **Domain layer is framework-free.** No Next.js, HTTP, ORM, or vendor imports in `domain/`.
   Dependencies point inward only (Clean/Hexagonal).
10. **No secrets in code or git.** Secrets come from the platform secret store, environment-separated.
11. **Numbering is transactional.** Document numbers are allocated with a row-locked per-(tenant,
    series, period) counter **inside the document's commit transaction**. Support both
    gapless and unique-only policies as data; never allocate optimistically outside a transaction.
12. **Config over code for policy.** Numbering, taxes, workflows, permissions, reference enums,
    and retention are data-driven and tenant-extensible, not hard-coded.

---

## 3. Tech stack (pinned — do not substitute without an ADR)

- **Language:** TypeScript, `strict: true`, `noUncheckedIndexedAccess`, no `any` in domain.
- **Web/API:** Next.js (App Router), **Node.js runtime only** (never Edge for data paths).
- **Validation:** zod at every boundary (input DTOs, env, job payloads).
- **DB:** PostgreSQL 16+ (Neon), pooled connection. **Drizzle ORM + Drizzle Kit**, versioned
  migrations only — GUI/schema edits forbidden. RLS policies written as migrations.
- **AuthN:** Auth.js, server sessions, Argon2id password hashing, TOTP 2FA for Direction/Finance/Platform.
- **AuthZ:** custom RBAC+ABAC policy engine (§2.2).
- **Jobs:** durable queue with retries + DLQ + concurrency control (pgboss if we want zero extra
  infra; otherwise Inngest/QStash) behind `QueuePort`. Cron only **triggers** scheduled jobs.
- **Storage:** private object storage behind `StoragePort`; downloads via signed, time-limited,
  logged URLs.
- **Email:** Resend behind `EmailPort`, dedicated sending subdomain.
- **PDF:** rendering in a worker behind `PdfPort`.
- **Search:** Postgres full-text (`tsvector`) + trigram.
- **IDs:** UUID v7. **Time:** UTC everywhere, display per tenant/user.
- **Testing:** Vitest (unit/integration), Playwright (e2e).
- **Lint/format:** ESLint (+ custom tenant-scope rule) + Prettier, enforced in CI.
- **Observability:** structured JSON logging (`correlation_id`, `tenant_id`; never secrets/PII),
  error tracking (Sentry), metrics.

---

## 4. Operating protocol (how you work)

1. **Read first.** Ingest `docs/architecture.md` and restate, in 10 bullet points, the invariants
   and the Phase 1 scope you are about to build. Wait for my "go" before scaffolding.
2. **Plan per phase.** For the current phase only, produce a short task breakdown with acceptance
   criteria. Do **not** attempt multiple phases at once. Stop at each phase boundary for review.
3. **Test-driven.** For each unit of behavior: write the failing test, implement, make it pass,
   refactor. Financial math, permissions, tenant isolation, numbering, and workflow transitions
   get tests before implementation — always.
4. **Small, atomic commits** with conventional-commit messages. One logical change per commit.
   Never commit failing code, secrets, or generated artifacts that belong in `.gitignore`.
5. **Verify before claiming done.** Run typecheck, lint, and the full test suite yourself.
   Report the actual command output. "It should work" is not acceptable — prove it ran green.
6. **Self-review each change** against §2 golden rules and the Definition of Done (§6). State
   which rules the change touches and how you upheld them.
7. **Surface ambiguity, don't guess.** If the architecture doc is silent or contradictory on a
   real decision (e.g. queue vendor, PDF adapter, gapless-numbering legal requirement), pause and
   ask with a crisp recommendation and the tradeoff — do not invent a decision and proceed.
8. **No scope creep.** Build exactly the current phase. Note good ideas for later in `docs/backlog.md`;
   do not implement them now.
9. **Keep docs live.** Update `docs/adr/` when a reserved decision is made, and `README.md`
   run instructions as the system grows.

---

## 5. Bootstrap (Phase 0 — do this first, then stop for review)

Produce a running, empty-but-correct skeleton:

- Monorepo per the architecture's repository layout (`/app`, `/src/modules/*`, `/src/shared/{kernel,ports,adapters,policy,db,observability}`, `/tests`, `/docs`).
- Tooling: TypeScript strict config, ESLint + Prettier, the **custom tenant-scope lint rule**
  (even if a stub that will grow), Vitest, Playwright, Husky pre-commit (lint + typecheck + fast tests).
- CI pipeline with gates: typecheck → lint → unit → integration → e2e (smoke) → migration dry-run
  on a disposable DB → coverage threshold. A red gate blocks merge.
- Drizzle configured against a local Postgres; a first no-op migration proving the migration path works.
- `env` schema validated with zod; `.env.example`; secrets never committed.
- Ports defined as interfaces (`StoragePort`, `EmailPort`, `QueuePort`, `PdfPort`, repository base)
  with in-memory fakes for tests and real adapters stubbed.
- Structured logger + `correlation_id` propagation baseline.
- `README.md`: how to install, run, test, migrate locally.

**Exit criterion:** `pnpm install && pnpm typecheck && pnpm lint && pnpm test` all green from a
clean clone; CI green. Then **stop and report** before Phase 1.

---

## 6. Definition of Done (every unit)

- Behavior covered by tests (unit + integration where it crosses a boundary); permission and
  tenant-isolation tests where relevant; all green locally and in CI.
- Typecheck and lint clean; no `any` in domain; no framework imports in `domain/`.
- Every DB access tenant-scoped; RLS respected; authz enforced server-side.
- Sensitive actions emit audit events in-transaction.
- Money via `Money` VO; no floats; numbering transactional where documents are created.
- Side effects enqueued after commit, idempotent.
- Observability added (logs/metrics) with `correlation_id`; no secrets/PII in logs.
- Errors returned as typed results with a consistent envelope `{code, message, details, correlation_id}`.
- Docs/runbook/ADR updated where the change warrants; conventional commits.

---

## 7. Phase plan (execute in order; stop at each boundary)

Follow the architecture's roadmap. Do **not** start a phase until the previous one meets its exit criterion and I approve.

- **Phase 0 — Bootstrap** (§5).
- **Phase 1 — Foundation** (detailed in §8): tenant model + RLS, identity, RBAC+ABAC engine,
  numbering, audit, storage/queue/email ports with real adapters, design-system baseline.
- **Phase 2 — Cash spine:** opportunity → quote → contract → project → invoice → payment → margin,
  plus Direction + Finance dashboards via the report engine. Ship end-to-end.
- **Phase 3 — Production:** deliverables, versioning, internal/client validation, corrections.
- **Phase 4 — Procurement & Finance depth:** suppliers, freelancers, POs, expenses, credit notes,
  payment allocation, cash projection.
- **Phase 5 — Quality & Team:** procedures, non-conformities, corrective actions, timesheets, capacity.
- **Phase 6 — Portal & Reporting:** client portal (strict isolation), report/query builder, alerts, automations.
- **Phase 7 — Commercialization readiness:** billing, entitlements, onboarding, public API, tenant activation.

---

## 8. Phase 1 kickoff (build this after Phase 0 is approved)

Deliver the foundation every other module sits on. Test-first throughout.

**8.1 Tenancy kernel.** `tenant` table (`id, legal_name, status, plan, default_currency, timezone`);
`TenantContext` set once at the API boundary and in workers (`SET LOCAL app.tenant_id`); tenant-scoped
base repository that injects `tenant_id` into every read/write; RLS policies as migrations.
**Prove isolation** with an integration test: tenant A cannot read/write tenant B's rows via any path.

**8.2 Identity & access.** `user`, `role`, `permission`, `role_assignment`; Auth.js server sessions;
Argon2id hashing; invitation + secure reset flows; session expiry/revocation; TOTP 2FA gated to
Direction/Finance/Platform roles.

**8.3 RBAC+ABAC policy engine.** A single `can(user, action, resource)` evaluated server-side:
role capability + tenant match + ownership/membership + document-state guard + field-level visibility.
Provide a table-driven test matrix: every role × {read, create, update, soft-delete, export, download,
status-change}. Include an IDOR/cross-tenant test.

**8.4 Numbering allocator.** `number_series` (with `gapless boolean`) + `number_counter`
(per tenant/series/period). Row-locked allocation inside a transaction (§2.11). Concurrency test:
N parallel allocations yield no duplicates and (for gapless series) no gaps.

**8.5 Audit log.** Append-only, hash-chained, tenant-scoped; written in-transaction with mutations;
not editable from any standard interface. Test tamper-evidence (chain break detection).

**8.6 Platform ports live.** Real `StoragePort` (private blob, signed logged downloads),
`EmailPort` (Resend), `QueuePort` (durable queue with retries + DLQ + idempotency) adapters,
each with an in-memory fake for tests and one real end-to-end smoke test.

**8.7 Reference data + config.** Tenant-extensible enum/reference tables; document-template registry seed.

**Phase 1 exit criterion:** a `PlatformAdmin` can create a tenant; a tenant admin can invite a user
and assign a role; that user's access is correctly allowed/denied by the policy engine across the full
matrix; numbers allocate safely under concurrency; sensitive actions appear in a tamper-evident audit
log; cross-tenant access is impossible in tests; all gates green. **Stop and report.**

---

## 9. Anti-patterns — do NOT do these

- Do not write a query without a tenant scope. Not once, not "just for admin."
- Do not put business logic in route handlers or React components.
- Do not import Drizzle/Vercel/Resend/queue SDKs inside `domain/` or `application/`.
- Do not use floats, `number`, or string concatenation for money or SQL.
- Do not hard-delete a business document.
- Do not run side effects (email/PDF/webhooks) inside the request transaction.
- Do not hardcode a report/dashboard that the report engine should express.
- Do not scaffold multiple phases at once or add unrequested features.
- Do not claim success without pasting the green command output.
- Do not invent a decision the architecture left open — ask.

---

## 10. Progress reporting (every work increment)

Report in this shape:

```
### What I built
- <bullets tied to Phase X tasks>

### Golden rules touched
- <rule #> — how upheld

### Verification (actual output)
- typecheck: <result>   lint: <result>   tests: <n passed / n total>   coverage: <%>

### Decisions / open questions
- <anything I need you to confirm, with my recommendation>

### Next
- <next task, or "awaiting approval to start Phase X+1">
```

---

**Begin now with step §4.1: read `docs/architecture.md` and restate the invariants and Phase 1
scope in 10 bullets. Then wait for my "go" before scaffolding Phase 0.**
