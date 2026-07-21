import {
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";
import { users } from "./users";

/**
 * Roles are tenant-scoped and tenant-extensible (build contract §2.12, P9):
 * each tenant gets its own copy of the standard role set, seeded on tenant
 * creation (src/shared/db/seed/reference-data.ts), extensible after.
 */
export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    code: text("code").notNull(), // e.g. 'direction', 'finance', 'sales', 'platform_admin'
    name: text("name").notNull(),
    isSystem: boolean("is_system").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("roles_tenant_id_code_unique").on(table.tenantId, table.code),
    index("roles_tenant_id_idx").on(table.tenantId),
  ],
);

/**
 * Global capability catalog — NOT tenant-scoped by design. Unlike business
 * reference data, permission codes are wired to actual server-side
 * authorization checks in code (policy engine, §13.3); a tenant cannot
 * invent one, so there is nothing to isolate per tenant. See
 * docs/adr/0001-permission-catalog-is-global.md.
 */
export const permissions = pgTable("permissions", {
  code: text("code").primaryKey(), // e.g. 'quote.create', 'invoice.issue'
  description: text("description").notNull(),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionCode: text("permission_code")
      .notNull()
      .references(() => permissions.code, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("role_permissions_tenant_role_permission_unique").on(
      table.tenantId,
      table.roleId,
      table.permissionCode,
    ),
    index("role_permissions_tenant_id_idx").on(table.tenantId),
  ],
);

export const roleAssignments = pgTable(
  "role_assignments",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
  },
  (table) => [
    uniqueIndex("role_assignments_tenant_user_role_unique").on(
      table.tenantId,
      table.userId,
      table.roleId,
    ),
    index("role_assignments_tenant_id_idx").on(table.tenantId),
  ],
);
