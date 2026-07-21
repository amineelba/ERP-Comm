# ADR-0001 — The permission catalog is global, not tenant-scoped

**Status:** Accepted (Phase 1)

## Decision

The `permissions` table (the catalog of capability codes like `quote.create`,
`invoice.issue`) has no `tenant_id` column and is not subject to Row-Level
Security. `roles`, `role_permissions`, and `role_assignments` remain fully
tenant-scoped as usual.

## Rationale

Golden rule §2.1 requires every *business* table to carry a non-null
`tenant_id`. The permission catalog is not business data — each code is
wired to an actual server-side authorization check in code (the policy
engine, architecture.md §13.3). A tenant cannot define a new permission code
that the application doesn't already enforce, so there is no per-tenant
variation to isolate and nothing a cross-tenant read of this table could
leak (it's the same fixed list for every tenant, analogous to an
application-version artifact, not a customer record).

This is distinct from `roles`, which genuinely are tenant-extensible
(build contract §2.12): a tenant's set of roles, and which permissions each
role grants, absolutely is tenant-specific configuration and stays
tenant-scoped + RLS-protected via `role_permissions`.

## Rejected alternative

Making `permissions` tenant-scoped (one identical copy of the catalog
duplicated per tenant) was rejected: it adds no isolation value (nothing
tenant-specific is stored), and it would require seeding and keeping an
identical row set in sync across every tenant every time a capability is
added in code — a maintenance cost with no corresponding security benefit.

## Consequence

Any query against `permissions` needs no tenant context. Every join from a
tenant-scoped table (`role_permissions.permission_code`) still enforces
isolation transitively through `role_permissions.tenant_id`.
