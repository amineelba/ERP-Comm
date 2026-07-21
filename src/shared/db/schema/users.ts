import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Tenant-scoped user identity (architecture.md §8.1, §13.2). `passwordHash`
 * is Argon2id (src/shared/kernel/password.ts); `totpSecretEncrypted` is
 * AES-256-GCM-encrypted at rest (src/shared/kernel/crypto.ts, §13.4) and
 * only meaningful once `totpEnabled` — mandatory for Direction/Finance/
 * Platform roles, gated by the application layer, not the schema.
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    status: text("status").notNull().default("invited"), // invited | active | suspended
    totpSecretEncrypted: text("totp_secret_encrypted"),
    totpEnabled: boolean("totp_enabled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
    updatedBy: uuid("updated_by"),
    version: integer("version").notNull().default(1),
  },
  (table) => [
    uniqueIndex("users_tenant_id_email_unique").on(table.tenantId, table.email),
    index("users_tenant_id_idx").on(table.tenantId),
  ],
);
