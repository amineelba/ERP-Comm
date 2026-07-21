import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Tenant-extensible reference data (P9, architecture.md §9 "Core"): enums
 * like lead source or project type are rows a tenant can add to, not a
 * hard-coded TypeScript union.
 */
export const referenceDataTypes = pgTable(
  "reference_data_types",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    code: text("code").notNull(), // e.g. 'lead_source', 'project_type'
    label: text("label").notNull(),
    isSystem: boolean("is_system").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("reference_data_types_tenant_id_code_unique").on(
      table.tenantId,
      table.code,
    ),
  ],
);

export const referenceDataValues = pgTable(
  "reference_data_values",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    typeCode: text("type_code").notNull(),
    code: text("code").notNull(),
    label: text("label").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("reference_data_values_tenant_id_type_code_code_unique").on(
      table.tenantId,
      table.typeCode,
      table.code,
    ),
  ],
);

/** Versioned, tenant-brandable PDF template registry (architecture.md §11). */
export const documentTemplates = pgTable(
  "document_templates",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    templateKey: text("template_key").notNull(), // e.g. 'invoice', 'quote', 'contract'
    version: text("version").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("document_templates_tenant_id_key_version_unique").on(
      table.tenantId,
      table.templateKey,
      table.version,
    ),
  ],
);
