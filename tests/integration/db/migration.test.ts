import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { loadEnv } from "@/shared/kernel/env";

/**
 * Proves the Phase 0 exit criterion: the migration pipeline runs end-to-end
 * against a real Postgres instance (architecture.md ADR-005, build contract
 * §5). Uses its own admin-privileged connection (DATABASE_ADMIN_URL) — the
 * same one migrate.ts/provision.ts use — deliberately not the shared `db`
 * from shared/db/client.ts, which connects as the restricted, non-superuser
 * `erp_app` role and has no DDL rights (see src/shared/kernel/env.ts).
 */
describe("migration pipeline", () => {
  const env = loadEnv();
  const pool = new Pool({ connectionString: env.DATABASE_ADMIN_URL ?? env.DATABASE_URL });
  const db = drizzle(pool);

  afterAll(async () => {
    await pool.end();
  });

  it("applies cleanly and is idempotent on rerun", async () => {
    const migrationsFolder = path.join(process.cwd(), "src/shared/db/migrations");

    await expect(migrate(db, { migrationsFolder })).resolves.not.toThrow();
    // Rerunning against an already-migrated database must be a safe no-op.
    await expect(migrate(db, { migrationsFolder })).resolves.not.toThrow();
  });

  it("enabled the extensions the bootstrap migration declares", async () => {
    const result = await db.execute(
      sql`SELECT extname FROM pg_extension WHERE extname IN ('pgcrypto', 'pg_trgm')`,
    );
    const installed = result.rows.map((row) => (row as { extname: string }).extname);

    expect(installed).toContain("pgcrypto");
    expect(installed).toContain("pg_trgm");
  });

  it("records applied migrations in the drizzle journal table", async () => {
    const result = await db.execute(
      sql`SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations`,
    );
    const count = (result.rows[0] as { count: number }).count;
    expect(count).toBeGreaterThanOrEqual(1);
  });

  it("enabled and forced RLS on every tenant-scoped table", async () => {
    const result = await db.execute(sql`
      SELECT relname, relrowsecurity, relforcerowsecurity
      FROM pg_class
      WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'
        AND relname NOT IN ('tenants', 'permissions')
    `);

    expect(result.rows.length).toBeGreaterThan(0);
    for (const row of result.rows) {
      const table = row as {
        relname: string;
        relrowsecurity: boolean;
        relforcerowsecurity: boolean;
      };
      expect(table.relrowsecurity, `${table.relname} should have RLS enabled`).toBe(true);
      expect(table.relforcerowsecurity, `${table.relname} should FORCE RLS`).toBe(true);
    }
  });
});
