import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { db } from "./client";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

/**
 * Every tenant-scoped mutation and read goes through this: it opens a real
 * Postgres transaction and sets `app.tenant_id` with `SET LOCAL`, which is
 * what the RLS policies (0002_enable_row_level_security.sql) key on. `SET
 * LOCAL` is transaction-scoped, so a pooled connection can never leak one
 * tenant's context into the next transaction (architecture.md §5.3).
 *
 * This is the *first* enforcement layer (application-authoritative); RLS is
 * the second, independent one. Both must hold — this function only
 * guarantees the first.
 */
export async function withTenantTransaction<T>(
  tenantId: string,
  fn: (tx: Db) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    // set_config(..., true) is the parameterized equivalent of `SET LOCAL
    // app.tenant_id = ...` — `SET` itself doesn't accept bind parameters.
    await tx.execute(sql`SELECT set_config('app.tenant_id', ${tenantId}, true)`);
    return fn(tx);
  });
}
