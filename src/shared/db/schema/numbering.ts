import {
  bigint,
  boolean,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Document numbering configuration (architecture.md §8.4, ADR-010).
 * `gapless` is a per-series policy — legal gapless invoice numbering vs.
 * simply-unique — decided per series, not hard-coded.
 */
export const numberSeries = pgTable(
  "number_series",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    code: text("code").notNull(), // e.g. 'FAC', 'QUOTE', 'CTR'
    format: text("format").notNull(), // e.g. '{code}-{period}-{seq:6}'
    periodGranularity: text("period_granularity").notNull().default("year"), // year | month | none
    gapless: boolean("gapless").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("number_series_tenant_id_code_unique").on(table.tenantId, table.code),
  ],
);

/**
 * One row per (tenant, series, period) — row-locked with `SELECT ... FOR
 * UPDATE` inside the document's commit transaction (§8.4). Never allocate
 * optimistically outside a transaction (golden rule §2.11).
 */
export const numberCounters = pgTable(
  "number_counters",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    seriesCode: text("series_code").notNull(),
    period: text("period").notNull(), // e.g. '2026', '2026-07', or 'ALL' for periodGranularity=none
    lastValue: bigint("last_value", { mode: "number" }).notNull().default(0),
  },
  (table) => [
    uniqueIndex("number_counters_tenant_id_series_code_period_unique").on(
      table.tenantId,
      table.seriesCode,
      table.period,
    ),
  ],
);
