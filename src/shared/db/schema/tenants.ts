import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * The tenant boundary root (architecture.md §5, ADR-004). Not itself
 * tenant-scoped — it defines tenants. Only a `PlatformAdmin` capability may
 * create/read across tenants (§5.4); no RLS policy applies here because
 * there is no `tenant_id` column to key one on. `status` and `plan` are
 * reserved for commercialization activation (§5.6) but present from day one.
 */
export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey(),
  legalName: text("legal_name").notNull(),
  status: text("status").notNull().default("active"), // active | suspended | archived
  plan: text("plan").notNull().default("internal"),
  defaultCurrency: text("default_currency").notNull().default("MAD"),
  timezone: text("timezone").notNull().default("Africa/Casablanca"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
