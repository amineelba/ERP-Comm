# Global Comm ERP — Target Architecture (Code-Ready)

**Document classification:** Confidential — Internal
**Version:** 2.0 (supersedes 1.0)
**Status:** Approved for build — baseline architecture
**Product owner:** Global Communication Corporate
**Architecture authority:** _[Responsible Technical Architect — to be named]_
**Production domain:** `erp.globalcomm.ma`
**Reference date:** July 2026
**Frameworks applied:** TOGAF (ADM-informed), C4 model (context → container → component), OWASP ASVS L2, ISO/IEC 27001 Annex A controls, Well-Architected principles.

---

## 0. How to read this document

This is the **single source of architectural truth** for Global Comm ERP. It is decision-complete: a competent engineering team should be able to start building from it without further architectural clarification. Where a choice is deliberate, it is captured as an **Architecture Decision Record (ADR, §3)** with rationale and rejected alternatives.

Reading order by role:
- **Product owner / Direction:** §1, §2, §3, §21, §22, §23.
- **Tech lead / architect:** all sections.
- **Backend engineers:** §4–§16, §20, appendices A–D.
- **Security / compliance:** §5, §13, §18, §19.
- **DevOps / SRE:** §16, §17, §18.

Anything not covered here is **out of architectural scope** and must be raised through the change-control process (§22.4) before implementation.

---

## 1. Executive summary & principles

### 1.1 What this system is

Global Comm ERP is a **proprietary, multi-tenant-capable, modular monolith** covering the full agency value cycle — prospect → sale → contract → project → production → validation → invoice → payment → profitability — for Global Communication Corporate, engineered so the same codebase can later be commercialized as a product without re-architecture.

### 1.2 The three decisions that shape everything

1. **Build, not adopt.** Justified by real commercialization intent and IP ownership (ADR-001). The build gives clean licensing freedom (proprietary / dual-license / on-prem sale), zero trademark or upstream-dependency entanglement, and full model + governance ownership.
2. **Tenant boundary designed from day one, activated later.** The system runs single-tenant at launch but every business row, storage key, and audit entry is tenant-scoped by construction, enforced at the data-access layer (ADR-004). Multi-tenancy becomes a configuration flip, not a rewrite.
3. **Serverless posture resolved, not merely mitigated.** Request/response paths stay thin; all heavy or long-running work is offloaded to a real durable job/queue layer (ADR-006). Platform-specific surfaces are abstracted behind ports (ADR-007) to bound vendor lock-in.

### 1.3 Architecture principles (binding)

| # | Principle | Implication |
|---|-----------|-------------|
| P1 | **Single source of truth** | Each fact has exactly one owning module and table. No uncontrolled copies. |
| P2 | **Tenant isolation by construction** | Every business query is tenant-scoped at the repository layer; isolation is not left to per-query discipline. |
| P3 | **Defense in depth, server-authoritative** | Authorization is enforced on the server for every sensitive action. UI hiding is never a control. |
| P4 | **Immutable financial & legal records** | Business documents are never hard-deleted; they are versioned, cancelled, or superseded. |
| P5 | **Everything important is auditable** | All sensitive actions write to an append-only audit log. |
| P6 | **Thin request path, durable work offloaded** | No heavy compute, PDF rendering, or batch work in the HTTP request/response cycle. |
| P7 | **Domain-driven boundaries** | A module mutates another module's data only through a published application service, never directly. |
| P8 | **Idempotency for all side effects** | Jobs, webhooks, and payment/invoice mutations are idempotent and safely retryable. |
| P9 | **Config over code for policy** | Numbering, taxes, workflows, permissions, and retention are data-driven, not hard-coded. |
| P10 | **Portability by ports & adapters** | Vercel/Neon/Blob/Resend sit behind interfaces so any one can be replaced without touching domain logic. |

---

## 2. Context & scope

### 2.1 System context (C4 Level 1)

```mermaid
C4Context
  title System Context — Global Comm ERP
  Person(staff, "Internal Users", "Direction, Sales, PM, Finance, Quality, Delivery")
  Person(freelance, "Freelance / Supplier", "Restricted mission access")
  Person(client, "Client", "Client portal only")
  System(erp, "Global Comm ERP", "CRM → Sales → Projects → Production → Finance → Quality")
  System_Ext(email, "Resend", "Transactional email")
  System_Ext(storage, "Object Storage", "Private document store")
  System_Ext(db, "PostgreSQL (Neon)", "Primary datastore")
  System_Ext(queue, "Durable Job Queue", "Async & scheduled work")
  System_Ext(pay, "Payment / Bank (future)", "Reconciliation feed")

  Rel(staff, erp, "Uses", "HTTPS")
  Rel(freelance, erp, "Uses (scoped)", "HTTPS")
  Rel(client, erp, "Uses portal", "HTTPS")
  Rel(erp, email, "Sends notifications")
  Rel(erp, storage, "Stores/retrieves documents")
  Rel(erp, db, "Reads/writes")
  Rel(erp, queue, "Enqueues/consumes jobs")
  Rel(erp, pay, "Imports statements (future)")
```

### 2.2 In scope (v1 target)

Twelve domains: Core & Administration, Identity & Security, CRM, Sales & Contracts, Projects, Production & Deliverables, Procurement & Suppliers, Operational Finance, Quality & Procedures, Team & Capacity, Client Portal, Reporting & Analytics.

### 2.3 Explicitly out of scope (v1)

Certified statutory accounting, full payroll, physical stock / warehouse, industrial production planning, native mobile app, autonomous AI agents, marketplace, automated bank integration, advanced e-signature. **Tenancy data model is in scope; tenancy activation (billing, self-serve onboarding, plan gating) is out of v1 scope but reserved (§5.6).**

---

## 3. Architecture Decision Records (ADRs)

Each ADR is binding until superseded. Format: decision · rationale · rejected alternatives · consequences.

**ADR-001 — Build proprietary, do not adopt ERPNext.**
Decision: build original codebase. Rationale: real commercialization intent + IP ownership; GPL-3 (ERPNext) blocks proprietary on-prem distribution and entangles trademark/upstream roadmap; clean ownership enables any licensing model. Rejected: fork ERPNext (GPL/trademark risk), build Frappe custom app (upgrade treadmill, Python stack mismatch, GPL on ERPNext dependency). Consequence: we re-implement permission engine, workflow engine, numbering, audit — budget for it as core (§10, §13).

**ADR-002 — Modular monolith, not microservices (v1).**
Rationale: reduces operational and consistency cost; domains are not yet independently scaling. Consequence: strong module boundaries required now (P7) so extraction stays cheap later.

**ADR-003 — Next.js (App Router) + TypeScript, Node.js runtime.**
Rationale: single language full-stack, team-native, SSR + server functions. Edge runtime rejected as primary (no persistent PG connections, library limits). Consequence: all data/domain work runs Node.js server functions or workers.

**ADR-004 — Tenant boundary from day one; single active tenant at launch.**
Rationale: tenancy is the one boundary that cannot be retrofitted cheaply. Consequence: `tenant_id` on every business table, enforced at repository layer (§5).

**ADR-005 — PostgreSQL (Neon) + Drizzle ORM, versioned migrations only.**
Rationale: relational integrity for financial data; Drizzle is serverless-friendly and type-safe. GUI schema edits forbidden. Consequence: migration discipline is a release gate (§17).

**ADR-006 — Durable job/queue layer is a first-class component.**
Rationale: an ERP has retries, batch invoicing, imports, PDF, reminders — Cron alone is insufficient. Decision: adopt a durable queue with retries, DLQ, concurrency control (e.g. Inngest or QStash, or a Postgres-backed queue such as pgboss); Cron only *triggers* scheduled jobs. Consequence: no side-effecting work in request path (P6).

**ADR-007 — Ports & adapters for all external platforms.**
Rationale: bound Vercel/Neon/Blob/Resend lock-in. Consequence: `StoragePort`, `EmailPort`, `QueuePort`, `PdfPort`, `AuthPort` interfaces; vendor code lives only in adapters.

**ADR-008 — RBAC + ABAC hybrid authorization, server-enforced.**
Rationale: role alone cannot express ownership/org/field/state rules. Decision: role grants coarse capability; attribute policy evaluates ownership, tenant, document state, field sensitivity per request (§13.3).

**ADR-009 — Money as integer minor units + explicit currency; double-sided document model.**
Rationale: floating-point money is a defect class; agency finance needs partial payments, credit notes, FX dating. Consequence: dedicated money value object and reconciliation model (§8.5).

**ADR-010 — Gapless-capable, tenant-scoped document numbering via DB-serialized allocator.**
Rationale: invoice numbering may be legally gapless; serverless concurrency risks duplicates/gaps. Decision: numbering allocated inside the same DB transaction as document commit, using a per-(tenant, series, period) counter row with row-lock. Consequence: numbering cannot be generated optimistically outside a transaction (§8.4).

---

## 4. Logical architecture

### 4.1 Container view (C4 Level 2)

```mermaid
C4Container
  title Container View — Global Comm ERP
  Person(user, "User")
  Container_Boundary(app, "Global Comm ERP") {
    Container(web, "Web App", "Next.js App Router / React", "SSR pages + client UI")
    Container(api, "API / Server Actions", "Next.js Route Handlers (Node)", "Command & query endpoints")
    Container(appsvc, "Application Services", "TypeScript", "Use cases, orchestration, authz")
    Container(domain, "Domain Layer", "TypeScript", "Entities, invariants, policies")
    Container(workers, "Workers", "Node consumers", "Jobs: PDF, email, invoicing, imports")
    Container(scheduler, "Scheduler", "Cron", "Triggers periodic jobs")
  }
  ContainerDb(pg, "PostgreSQL", "Neon", "Primary store")
  Container_Ext(queue, "Queue/DLQ", "Durable", "Async work")
  Container_Ext(blob, "Object Storage", "Private", "Documents")
  Container_Ext(mail, "Resend", "Email")

  Rel(user, web, "HTTPS")
  Rel(web, api, "Server actions / fetch")
  Rel(api, appsvc, "Invokes use cases")
  Rel(appsvc, domain, "Uses")
  Rel(appsvc, pg, "Reads/writes via repositories")
  Rel(appsvc, queue, "Enqueues")
  Rel(queue, workers, "Delivers")
  Rel(workers, pg, "Reads/writes")
  Rel(workers, blob, "Stores PDFs/files")
  Rel(workers, mail, "Sends")
  Rel(scheduler, queue, "Enqueues scheduled jobs")
```

### 4.2 Layering (Clean / Hexagonal)

```
Presentation (Next.js pages, React components)
        │  (DTOs only — never entities)
API / Interface (Route Handlers, Server Actions)  ── authn, input validation (zod)
        │
Application Services (use cases)  ── authz (ABAC), transaction boundary, orchestration, enqueue
        │
Domain (entities, value objects, domain services, invariants, workflow rules)
        │  (ports: repositories, StoragePort, EmailPort, QueuePort, PdfPort)
Infrastructure (Drizzle repositories, Neon, Blob adapter, Resend adapter, Queue adapter)
```

Rule: dependencies point **inward only**. Domain knows nothing about Next.js, Vercel, or Drizzle.

### 4.3 Module map

Twelve bounded contexts; each owns its tables, services, policies, events, and jobs. Cross-module writes go through the owning module's application service (P7). Shared kernel = tenant, money, audit, numbering, identity references.

---

## 5. Multi-tenancy architecture *(critical — the retrofit-proof boundary)*

### 5.1 Isolation model

**Shared database, shared schema, row-level tenant discrimination** (pooled model) for v1 — lowest operational cost, adequate isolation when enforced correctly. Reserved escalation path: **schema-per-tenant** or **database-per-tenant** for high-value enterprise clients later, without domain changes (repositories already tenant-parameterized).

### 5.2 The boundary rules (non-negotiable)

- Every business table has a non-null `tenant_id` (FK to `tenant`).
- Every index that matters is **composite, tenant-first**: `(tenant_id, …)`.
- No repository method exists that is not tenant-scoped. The base repository injects `tenant_id` into every read and write; a query without it fails a lint/test gate.
- Object storage keys are prefixed `tenant/{tenant_id}/…`.
- Audit, numbering counters, and workflow state are tenant-scoped.
- **PostgreSQL Row-Level Security (RLS)** enabled as defense-in-depth: even if application code errs, the DB session's `app.tenant_id` GUC constrains rows. Application enforcement + RLS = two independent layers.

### 5.3 Tenant context propagation

The authenticated session resolves `tenant_id`; a request-scoped `TenantContext` is set once at the API boundary and threaded to the repository/session (sets `SET LOCAL app.tenant_id`). Workers receive `tenant_id` in the job payload and set the same context before any DB access.

### 5.4 Cross-tenant operations

Only a `PlatformAdmin` capability (distinct from tenant Super Admin) may operate cross-tenant, through a separate, heavily-audited administrative surface. No normal use case can span tenants.

### 5.5 Data lifecycle per tenant

Export (full tenant data package) and deletion (hard-erase or crypto-shred) are first-class jobs — required for client contracts and DSAR (§19). Designed in v1 as workers even if UI is deferred.

### 5.6 Reserved for commercialization (not built v1)

Billing/subscription, plan & feature entitlements, self-serve onboarding, per-tenant custom domains, tenant-level rate limits. The data model reserves `tenant.plan`, `tenant.status`, `feature_flag(tenant_id, key)` so activation is additive.

---

## 6. Technology stack (definitive)

| Concern | Choice | Rationale |
|---|---|---|
| Language | TypeScript (strict) | Single language, type safety end-to-end |
| Web/API | Next.js App Router, Node runtime | SSR + server functions, team-native |
| Validation | zod | Runtime + static input contracts at boundary |
| DB | PostgreSQL 16+ on Neon | Relational integrity, serverless pooling |
| ORM / migrations | Drizzle ORM + Drizzle Kit | Type-safe, serverless-friendly, versioned migrations |
| Connection mgmt | Neon pooled connection (PgBouncer) | Serverless concurrency safety |
| AuthN | Auth.js (server sessions) + optional 2FA (TOTP) | Sessions, invitations, reset; 2FA for sensitive roles |
| AuthZ | Custom RBAC+ABAC policy engine | Ownership/org/field/state rules (ADR-008) |
| Jobs/queue | Durable queue (Inngest / QStash / pgboss) + Cron trigger | Retries, DLQ, scheduling (ADR-006) |
| Object storage | Private blob (Vercel Blob or S3-compatible) behind `StoragePort` | Portable private document store |
| Email | Resend, dedicated sending subdomain | Transactional email + domain auth |
| PDF | Server-side rendering worker (see §11) | Quotes/contracts/invoices |
| Search | PostgreSQL full-text (tsvector) + trigram | No extra infra for v1 |
| Reporting | In-app query/report builder (§12) | Avoids hardcoded-dashboard treadmill |
| Observability | Platform metrics + structured logs + error tracking (e.g. Sentry) | SLO monitoring (§16) |
| Hosting | Vercel (behind ports) | Managed, preview envs; lock-in bounded by ADR-007 |
| CI/CD | Git + pipeline with gates | Migration & test gates (§17) |

---

## 7. Application architecture (code-ready structure)

### 7.1 Repository layout (monorepo, domain-first)

```
/app                      # Next.js App Router (pages, layouts, route groups per module)
  /(auth) /(dashboard) /(portal)
/src
  /modules
    /crm
      /domain            # entities, value objects, policies, events
      /application       # use cases (commands, queries), authz checks
      /infrastructure    # drizzle repositories, adapters
      /interface         # route handlers / server actions, DTOs, zod schemas
      /jobs              # module-owned async handlers
    /sales /projects /production /procurement /finance
    /quality /team /portal /reporting /core /identity
  /shared
    /kernel              # tenant, money, audit, numbering, ids, result types
    /ports               # StoragePort, EmailPort, QueuePort, PdfPort, AuthPort
    /adapters            # neon, blob, resend, queue, pdf implementations
    /policy              # ABAC policy engine
    /db                  # drizzle schema, migrations, RLS policies
    /observability       # logger, tracing, metrics
/tests                   # unit, integration, e2e, permission, security
/docs                    # this document, ADRs, runbooks
```

### 7.2 Request lifecycle (command)

```mermaid
sequenceDiagram
  participant UI
  participant API as Route Handler
  participant App as Application Service
  participant Pol as Policy Engine
  participant Repo as Repository (tenant-scoped)
  participant DB as PostgreSQL
  participant Q as Queue

  UI->>API: POST command (DTO)
  API->>API: authN (session) + zod validate
  API->>App: execute(useCase, ctx{tenant,user})
  App->>Pol: can(user, action, resource)?
  Pol-->>App: allow/deny (ownership,state,field)
  App->>DB: BEGIN
  App->>Repo: mutate (tenant-scoped, invariants)
  App->>DB: write audit entry (same tx)
  App->>DB: allocate number (same tx, if doc)
  App->>DB: COMMIT
  App->>Q: enqueue side-effects (email/PDF)
  App-->>API: result DTO
  API-->>UI: 200 + DTO
```

Key invariant: **audit write and number allocation share the business transaction**; **side effects are enqueued after commit**, never executed inline.

---

## 8. Data architecture

### 8.1 Conventions

- Primary keys: UUID v7 (time-ordered) — `id`.
- Every business table: `tenant_id`, `created_at`, `updated_at`, `created_by`, `updated_by`, `version` (optimistic lock), soft-state via `status` (never physical delete for business docs — P4).
- Timestamps in UTC; display timezone per tenant/user.
- Foreign keys enforced; `ON DELETE RESTRICT` for business documents.
- Enums as reference tables (config over code — P9), not DB enums, to allow tenant-level extension.

### 8.2 Core / shared entities (ERD extract)

```mermaid
erDiagram
  TENANT ||--o{ USER : has
  TENANT ||--o{ ORGANIZATION : has
  TENANT ||--o{ AUDIT_LOG : has
  TENANT ||--o{ NUMBER_SERIES : has
  USER ||--o{ ROLE_ASSIGNMENT : has
  ROLE ||--o{ ROLE_ASSIGNMENT : grants
  ROLE ||--o{ PERMISSION : contains
  NUMBER_SERIES ||--o{ NUMBER_COUNTER : "per period"
  TENANT {
    uuid id PK
    string legal_name
    string status
    string plan
    string default_currency
    string timezone
  }
  NUMBER_COUNTER {
    uuid id PK
    uuid tenant_id FK
    string series_code
    string period
    bigint last_value
  }
```

### 8.3 Document-continuity chain (the value cycle)

```mermaid
erDiagram
  LEAD ||--o| OPPORTUNITY : converts
  OPPORTUNITY ||--o{ PROPOSAL : produces
  PROPOSAL ||--o| QUOTE : becomes
  QUOTE ||--o| CONTRACT : accepted_into
  CONTRACT ||--o{ PROJECT : launches
  PROJECT ||--o{ DELIVERABLE : contains
  PROJECT ||--o{ TASK : contains
  CONTRACT ||--o{ INVOICE : billed_by
  INVOICE ||--o{ PAYMENT : settled_by
  PROJECT ||--o{ EXPENSE : incurs
```

Each arrow is a controlled state transition (§10.2), not a free FK. A `QUOTE` in `accepted` becomes immutable; edits fork a new version.

### 8.4 Numbering (gapless-capable, concurrency-safe)

Algorithm (inside the document's commit transaction):
```
BEGIN;
  SELECT last_value FROM number_counter
    WHERE tenant_id=$t AND series_code=$s AND period=$p
    FOR UPDATE;               -- row lock serializes concurrent allocations
  UPDATE number_counter SET last_value = last_value + 1 ...;
  -- format e.g. FAC-2026-000123
  INSERT document (..., number) VALUES (...);
COMMIT;
```
Gapless vs. simply-unique is a **per-series policy** (`number_series.gapless boolean`). Confirm invoice gapless requirement with Global Comm's accountant (Moroccan invoicing); the model supports both.

### 8.5 Money & finance model (ADR-009)

- **Money value object:** `{ amount_minor: bigint, currency: char(3) }`. No floats, ever.
- **Documents are line-based** with computed totals persisted and recomputed-verifiable: `net`, `tax`, `gross`, `withholding`.
- **Multi-currency:** transaction currency + tenant functional currency; FX rate captured **at document date** and stored on the document (never re-derived).
- **Invoice lifecycle:** draft → issued → partially_paid → paid → overdue → disputed → cancelled. Cancellation never deletes; a **credit note** is a first-class negative document referencing the original.
- **Payment allocation:** a payment allocates across one or more invoices (`payment_allocation` join), supporting partial and over-payment (credit balance).
- **Reconciliation:** `sum(allocations) = payment.amount`; `invoice.outstanding = gross − Σ allocations`. These are DB-checked invariants, not UI math.
- **Margin engine:** revenue (planned/invoiced/collected) − (supplier + freelance + production + allocated internal-time cost) → gross margin, margin %, planned-vs-actual variance. Internal time cost = timesheet hours × user internal hourly rate (point-in-time).

### 8.6 Indexing baseline

Composite tenant-first indexes on: `(tenant_id, status)`, `(tenant_id, owner_id)`, `(tenant_id, client_id)`, `(tenant_id, project_id)`, `(tenant_id, due_date)`, `(tenant_id, number)`, plus FT (`tsvector`) and trigram indexes for search. Every long list is paginated (keyset pagination, not offset, for large sets).

---

## 9. Domain model per module (refined)

Modules retain the v1.0 functional richness (Core, Identity, CRM, Sales & Contracts, Projects, Production, Procurement, Finance, Quality, Team, Portal, Reporting). Refinements over v1.0:

- **Core:** reference data (enums) as tenant-extensible tables; numbering series config; document-template registry.
- **Identity:** RBAC roles + ABAC attributes; 2FA (TOTP) for Direction/Finance/Platform roles; session revocation; invitation flow.
- **CRM → Sales:** proposal/quote/contract are versioned; accepted documents immutable; launch-gate rules (accepted quote + signed contract + deposit where required) enforced as a domain policy, dispensations require Direction approval + audit.
- **Production:** deliverable versioning with approved-version immutability; internal + client validation states; correction requests carry cost/schedule impact and in-scope/out-of-scope flag.
- **Finance:** as §8.5.
- **Quality:** procedures, non-conformities, corrective actions, audits — lifecycle-managed, linked to source documents.
- **Portal:** strict client attribute policy — never sees margin, supplier cost, internal comments, other clients, HR, technical logs.

Full field lists carry over from spec v1.0 §9–§20 and are the implementation checklist; this section governs the **behavioural** refinements.

---

## 10. Workflow & background-jobs architecture *(closed gap)*

### 10.1 Durable job layer

- **Queue** with: at-least-once delivery, exponential-backoff retries, **dead-letter queue**, concurrency limits per job type, idempotency keys (P8).
- **Worker functions** consume jobs; Cron only **enqueues** scheduled work (overdue reminders, quote expiry, contract renewal checks, weekly reports, session cleanup, logical backup trigger).
- Job payload always includes `tenant_id`, `correlation_id`, `idempotency_key`.
- Every job: idempotent, logged, retryable, monitored; failures after N retries → DLQ + alert (§16).

Job catalogue (initial): `pdf.render`, `email.send`, `invoice.batch_issue`, `data.import`, `data.export_tenant`, `reminder.overdue`, `quote.expire`, `contract.renewal_check`, `report.weekly`, `session.cleanup`, `backup.logical`.

### 10.2 Workflow engine

Config-driven state machine (P9): `workflow(document_type)` defines states, transitions, guard conditions, allowed roles, actions, notifications, escalations. Transitions are **transactional** — a transition that fails a mandatory step commits nothing.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> InternalReview: submit
  InternalReview --> Approved: approve (role: Direction/Sales lead)
  InternalReview --> Draft: request_changes
  Approved --> Sent: send
  Sent --> Accepted: client_accept
  Sent --> Refused: client_refuse
  Accepted --> [*]
  Refused --> [*]
```

---

## 11. Document generation (PDF) *(closed gap)*

- **`PdfPort`** abstracts rendering. Adapter renders HTML templates → PDF in a **worker** (never in request path).
- Strategy: HTML/CSS templating engine + headless rendering service (containerized) **or** a managed HTML-to-PDF API behind the port. Chosen adapter is an implementation detail; the port is fixed.
- Templates are versioned, tenant-brandable, stored in the template registry; generated PDFs are immutable artifacts stored in private blob and linked to the source document with a content hash.
- Applies to: quotes, contracts, invoices, purchase orders, delivery/acceptance records, reports.

---

## 12. Reporting & analytics *(closed gap — no hardcoded treadmill)*

- **Report/query builder:** users define reports (source, filters, columns, grouping, aggregation) over a governed, permission-aware, tenant-scoped read model. Definitions are data, not code.
- **Dashboards** (Direction, Commercial, Project, Finance, Quality) are pre-seeded *configurations* of the same engine — extensible by users without code.
- **Read models / materialized views** for heavy aggregates (pipeline value, cash projection, margin), refreshed by scheduled jobs; expensive exports generated asynchronously.
- All reporting respects field-level authorization (a user never aggregates over fields they can't see).

---

## 13. Security architecture

### 13.1 Standards mapping

Target **OWASP ASVS Level 2**; controls mapped to **ISO/IEC 27001 Annex A**; secure SDLC gates in CI. Threat model maintained (STRIDE) per module handling money or documents.

### 13.2 Authentication

Email+password (Argon2id hashing), secure reset, invitation, session expiry & revocation, **2FA (TOTP) mandatory for Direction, Finance, Platform Admin**. Optional SSO (Google/Microsoft) later. Sessions server-side, rotated on privilege change, invalidated on password change.

### 13.3 Authorization (RBAC + ABAC)

Every sensitive action passes the policy engine:
```
can(user, action, resource) =
    role_grants(user.role, action.capability)
 && resource.tenant_id == user.tenant_id
 && ownership_or_membership(user, resource)
 && state_allows(resource.status, action)
 && field_visibility(user.role, resource.sensitive_fields)
```
Enforced server-side for every command and query (P3). Row-Level Security in PG is the second layer (§5.2).

### 13.4 Data protection

HTTPS everywhere; secrets in platform secret store, never in Git, environment-separated; private blob for all sensitive documents (download only via authorized, time-limited signed URLs, logged); PII minimized; application-level encryption for the most sensitive fields where warranted.

### 13.5 Application security controls

Input validation (zod) at every boundary; parameterized queries (Drizzle) — no string SQL; file upload validation by content type + size + safe naming + out-of-webroot storage + AV scan where available; rate limiting on auth, reset, upload, export; CSRF protection on state-changing actions; security headers (CSP, HSTS, etc.); web application firewall with DDoS protection.

### 13.6 Audit log

Append-only, tamper-evident (hash-chained entries), tenant-scoped, not editable from any standard interface. Captures create/update/validate/reject/soft-delete/download-of-sensitive/amount-change/owner-change/status-change/login/failed-access/export.

---

## 14. Integration architecture

- **Internal API:** typed command/query handlers; DTO contracts; zod-validated; consistent error envelope (`{code, message, details, correlation_id}`).
- **Outbound:** Email (Resend), storage, PDF, future payment/bank — all behind ports.
- **Webhooks (future/product):** signed, idempotent, retried, DLQ'd — same job discipline.
- **Public/product API (reserved):** versioned (`/v1`), authenticated by tenant-scoped API keys, rate-limited per tenant — reserved for commercialization, not built v1.

---

## 15. Non-functional requirements (quantified)

| Attribute | Target (v1) |
|---|---|
| Availability (business hours) | 99.9% |
| API p95 latency (interactive reads) | < 400 ms |
| API p95 latency (commands) | < 800 ms |
| Async job success (post-retry) | > 99.5% |
| Heavy export/report | async, ≤ 5 min, notified on completion |
| Concurrent active users (v1) | 100 internal + portal, headroom to 10× |
| Data durability | Neon managed + tested restores |
| RPO | ≤ 24h (logical), ≤ platform PITR window |
| RTO | ≤ 8h major incident; ≤ 2h app rollback |
| Security posture | OWASP ASVS L2 |

Scalability path: read replicas → CQRS read models → extract a hot module to a service (boundaries already clean, ADR-002).

---

## 16. Observability & operations

- **Structured logs** (JSON, `correlation_id`, `tenant_id` — **never** secrets, tokens, full sessions, bank details, or unnecessary PII).
- **Metrics:** error rate, latency, slow queries, function utilization, connection count, auth failures, job failures, DLQ depth.
- **Tracing** across request → job via `correlation_id`.
- **Error tracking** (e.g. Sentry) with alerting.
- **Alerts:** SLO breach, DLQ growth, failed Cron, repeated access-denied, abnormal upload/export, migration failure.
- **Runbooks** (§18) for the top incidents; on-call owner named.

---

## 17. Environments, CI/CD, release & rollback

- **Environments:** Local (synthetic data only) → Preview (per branch/PR, access-protected) → Staging (`staging-erp.globalcomm.ma`, prod-like, separate DB/storage) → Production (`erp.globalcomm.ma`).
- **Pipeline gates (must pass to merge/deploy):** typecheck, lint (incl. tenant-scope lint rule), unit + integration + permission + security tests, coverage threshold, migration dry-run on Staging, no destructive migration without approved rollback plan.
- **Migrations:** executed in a **single controlled deploy step**, never concurrently by functions; destructive migrations require backup + Staging rehearsal + impact estimate + rollback plan + sign-off.
- **Rollback:** immutable app deployments → instant app rollback; DB rollback is a **separate** procedure; a code rollback is never assumed compatible with a migrated DB without verification.

---

## 18. Backup, DR & business continuity

- Automated PITR (per Neon plan) + **daily logical backup** (`pg_dump`) + weekly retention export.
- **Tested restores quarterly**; full DR exercise semi-annually. *An untested backup is not a backup.*
- Blob monitored separately; critical documents get complementary archival/retention.
- File metadata lives in PostgreSQL (source of truth for document existence).
- Documented, owned incident + restore runbooks (RPO/RTO per §15).

---

## 19. Compliance & data governance

- **Confidentiality levels:** public, client, internal, confidential, strictly-confidential — drive storage and access policy.
- **Regulatory posture:** designed toward **ISO/IEC 27001** control alignment and **SOC 2** readiness for commercialization; **GDPR-style** data-subject rights and **Morocco Law 09-08** (personal data protection) considered. Statutory accounting/VAT/withholding validated by Global Comm's accountant before go-live (finance is *operational*, not certified statutory, in v1).
- **Data residency:** DB region chosen and documented; residency commitments reserved as a tenant attribute for enterprise clients.
- **Retention & erasure:** per-record retention policy; tenant export and erasure (hard-delete / crypto-shred) as first-class jobs (§5.5) — required for client contracts and DSAR.
- **Records of processing / DPA** templates prepared for the product phase.

---

## 20. Quality engineering

Test pyramid, all gated in CI:
- **Unit:** calculations, permissions, transitions, margins, money, numbering.
- **Integration:** project-from-contract, invoice generation, payment allocation, upload, notifications, DB access, **tenant isolation** (a tenant cannot read another's rows).
- **E2E:** full cash-spine journey (login → lead → opportunity → quote → accept → contract → project → deliverable → validate → invoice → payment → close).
- **Permission tests:** every role × {read, create, update, soft-delete, export, download, status-change}.
- **Security tests:** access control, injection, IDOR/id-forgery, malicious upload, session theft, rate limiting, data exposure, secret leakage, **cross-tenant access**.
- **Restore tests:** backup restored and verified.
Definition of Done in Appendix D.

---

## 21. Delivery plan & MVP

### 21.1 True MVP = the cash spine (ship first, to real deals)

`opportunity → quote → contract → project → invoice → payment → margin`, plus: auth, users, roles, tenant boundary, private storage, audit, and the **Direction + Finance** dashboards driven by the report engine. Ship this end-to-end to real Global Comm deals **before** building modules 6–12.

### 21.2 Phased roadmap

| Phase | Content | Exit criterion |
|---|---|---|
| 0 — Cadrage | this doc approved, PO named, plans chosen, security policy | baseline signed |
| 1 — Foundation | tenant model + RLS, identity, RBAC/ABAC, numbering, audit, storage, queue, email, design system | cross-tenant test passes; audit works |
| 2 — Cash spine | CRM-lite → quote → contract → project → invoice → payment → margin | E2E journey green in Staging |
| 3 — Production | deliverables, versioning, validations, corrections | client validation flow live |
| 4 — Procurement & Finance depth | suppliers, freelancers, POs, expenses, credit notes, cash projection | reconciliation invariants enforced |
| 5 — Quality & Team | procedures, NCs, corrective actions, timesheets, capacity | margin uses real internal cost |
| 6 — Portal & Reporting | client portal, report builder, alerts, automations | portal isolation test passes |
| 7 — Commercialization readiness | billing, entitlements, onboarding, public API | multi-tenant activation demo |

---

## 22. Governance (RACI)

| Activity | Product Owner (Direction) | Tech Architect | Functional Lead | Security | DevOps/SRE |
|---|---|---|---|---|---|
| Business priorities & rules | **A/R** | C | C | I | I |
| Architecture & ADRs | C | **A/R** | C | C | C |
| Data model changes | I | **A/R** | C | C | C |
| Security controls | I | C | I | **A/R** | C |
| Releases & migrations | A | C | I | C | **R** |
| Backup/DR & restore drills | A | C | I | C | **R** |
| Requirements & docs & training | C | I | **A/R** | I | I |

**Change control (§22.4):** any major change states problem, affected users/data, permissions impact, migration impact, tests, and acceptance criteria before build.

---

## 23. Risk register (top risks)

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| Tenant boundary leak | Severe (data breach, commercialization killer) | Low if enforced | Repo-layer scoping + RLS + isolation tests as CI gate |
| Serverless connection exhaustion | High | Medium | Neon pooler, keyset pagination, offload heavy work to workers |
| Gapless numbering under concurrency | High (legal/finance) | Medium | Transactional row-locked allocator (§8.4), accountant sign-off |
| PDF rendering fragility | Medium | Medium | Dedicated worker + port; managed adapter fallback |
| Vendor lock-in (Vercel) | Medium (strategic) | Medium | Ports & adapters (ADR-007); portable DB/ORM |
| Scope creep beyond cash-spine MVP | High (time-to-value) | High | Phase gates; §21 exit criteria; PO enforces |
| Statutory finance assumptions wrong | High (compliance) | Medium | Accountant validates before go-live; operational-only v1 |
| Reinventing permission/workflow engine underestimated | High (schedule) | Medium | Treated as core Phase 1 with dedicated budget (ADR-001) |

---

## Appendix A — Coding standards
TypeScript strict; no `any` in domain; domain layer free of framework imports; DTO ↔ entity mapping explicit; errors as typed `Result`; all money via Money VO; all IDs UUID v7; all timestamps UTC; every repository tenant-scoped; conventional commits; lint rule failing any non-tenant-scoped query.

## Appendix B — Naming conventions
Documents: `LEAD/OPP/PROP/DEV/CTR/PRJ/LIV/FAC/PAY/NC-YYYY-NNNNNN`. Tables `snake_case`, plural. Ports `XxxPort`, adapters `XxxAdapter`. Jobs `domain.action`. Events `domain.entity.past_tense`.

## Appendix C — Glossary
Tenant (isolation boundary), Organization (legal entity within a tenant), ABAC (attribute-based access control), RLS (row-level security), DLQ (dead-letter queue), PITR (point-in-time recovery), RPO/RTO (recovery point/time objectives), Money VO (integer-minor-unit value object), Cash spine (minimal end-to-end revenue cycle).

## Appendix D — Definition of Done
Code + tests (unit/integration/permission where relevant) green; tenant-scope and authz verified; migration + rollback prepared; audit events emitted for sensitive actions; observability (logs/metrics) added; docs/runbook updated; PO acceptance criteria met; security checklist for the change passed.

---

*End of baseline architecture v2.0. Changes require change-control (§22.4) and an ADR where a decision is altered.*
