import {
  bigint,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Append-only, hash-chained, tenant-scoped audit trail (architecture.md
 * §13.6, golden rule §2.5). Each entry's `entryHash` commits to
 * `prevHash` + the entry's own fields, so any row edited or deleted out from
 * under the chain breaks verification (src/shared/kernel/audit-chain.ts).
 * Never updated or deleted from any standard interface — no `updatedAt`,
 * no soft-delete columns, on purpose.
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    sequence: bigint("sequence", { mode: "number" }).notNull(),
    actorUserId: uuid("actor_user_id"),
    action: text("action").notNull(), // e.g. 'invoice.status_change', 'user.login_failed'
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id").notNull(),
    metadata: jsonb("metadata").notNull().default({}),
    prevHash: text("prev_hash").notNull(),
    entryHash: text("entry_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("audit_logs_tenant_id_sequence_unique").on(
      table.tenantId,
      table.sequence,
    ),
    index("audit_logs_tenant_id_idx").on(table.tenantId),
  ],
);

/**
 * One row per tenant: the chain's current tip, row-locked with `SELECT ...
 * FOR UPDATE` the same way number_counters is (§8.4) — every append is
 * serialized per tenant so `sequence`/`prevHash` can never race.
 */
export const auditChainState = pgTable("audit_chain_state", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "restrict" }),
  lastSequence: bigint("last_sequence", { mode: "number" }).notNull().default(0),
  lastHash: text("last_hash").notNull().default("GENESIS"),
});
