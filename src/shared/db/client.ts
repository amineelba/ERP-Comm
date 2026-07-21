import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { loadEnv } from "@/shared/kernel/env";
import * as schema from "./schema";

/**
 * The single pooled Postgres connection (ADR-005, architecture.md §6). Every
 * repository — and, starting Phase 1, the tenant-scoped base repository that
 * issues `SET LOCAL app.tenant_id` — goes through this client. Nothing
 * outside `src/shared/db` and module `infrastructure/` folders may import
 * `pg` or `drizzle-orm` directly (tenant-scope lint rule).
 */
const env = loadEnv();

export const pool = new Pool({ connectionString: env.DATABASE_URL });

export const db = drizzle(pool, { schema });
