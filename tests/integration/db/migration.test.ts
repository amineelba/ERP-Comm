import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "@/shared/db/client";

/**
 * Proves the Phase 0 exit criterion: the migration pipeline runs end-to-end
 * against a real Postgres instance (architecture.md ADR-005, build contract
 * §5). Requires DATABASE_URL to point at a reachable, disposable database —
 * see README.md "Local Postgres" and the CI workflow's migration-check job.
 */
describe("migration pipeline", () => {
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
});
