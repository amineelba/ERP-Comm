import { config } from "dotenv";

config({ path: ".env.local" });
config();

import path from "node:path";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { loadEnv } from "@/shared/kernel/env";

// Deliberately NOT importing `db`/`pool` from ./client: those are built from
// DATABASE_URL, which is the restricted, non-superuser role the *app* runs
// as. Migrations need table-owner/DDL privileges, so they get their own
// connection using DATABASE_ADMIN_URL (see env.ts and
// docs/architecture.md §5.2 on why these must differ for RLS to hold).
async function main(): Promise<void> {
  const env = loadEnv();
  const pool = new Pool({ connectionString: env.DATABASE_ADMIN_URL ?? env.DATABASE_URL });
  const db = drizzle(pool);

  const migrationsFolder = path.join(import.meta.dirname, "migrations");
  console.log(`Applying migrations from ${migrationsFolder} ...`);
  try {
    await migrate(db, { migrationsFolder });
    console.log("Migrations applied successfully.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Migration failed:", error);
  process.exitCode = 1;
});
