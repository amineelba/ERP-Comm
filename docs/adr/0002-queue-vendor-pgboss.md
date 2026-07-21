# ADR-0002 — Durable queue vendor: pg-boss

**Status:** Accepted (Phase 1, resolving the open question flagged in the
Phase 0 report)

## Decision

The real `QueuePort` adapter (`src/shared/adapters/queue/durable-queue-adapter.ts`)
uses **pg-boss**, a Postgres-backed job queue.

## Rationale

Architecture ADR-006 left the vendor open ("Inngest or QStash, or a
Postgres-backed queue such as pgboss"), to be decided before Phase 1's real
adapter wiring. We already run Postgres (Neon in production, a real local
instance in dev/CI) for everything else; pg-boss adds zero extra
infrastructure, which is consistent with ADR-007's lock-in-bounding intent —
one fewer vendor to depend on, one fewer set of credentials to provision,
and it's trivially available in every environment (local, CI, Neon) without
a new account or API key. It provides at-least-once delivery,
exponential-backoff retries, and a dead-letter queue out of the box
(architecture.md §10.1).

## Consequence

pg-boss manages its own schema (a dedicated `pgboss` Postgres schema,
created via DDL on first `start()`), so the adapter connects via
`DATABASE_ADMIN_URL`, not the app's restricted `erp_app` role — the same
reasoning that puts migrations on the admin connection (`src/shared/kernel/env.ts`):
pg-boss's tables are infrastructure, unrelated to the tenant/RLS model in
`src/shared/db/migrations`.

Business-level idempotency (golden rule §2.7) is the *handler's*
responsibility using `payload.idempotencyKey` — pg-boss guarantees delivery
semantics, not application-level dedup by an arbitrary business key.

Proven with a real end-to-end smoke test
(`tests/integration/queue/pgboss-adapter.test.ts`): enqueue a job, a real
pg-boss worker fetch loop delivers it, the handler runs — not the in-memory
fake.

## Rejected alternatives

- **Inngest / QStash** — managed, no self-hosted schema to manage, but adds
  an external vendor + credentials that provide no benefit over pg-boss at
  our current scale, and cannot be smoke-tested in an environment without
  live credentials (unlike pg-boss, which needs only the Postgres we already
  have).
