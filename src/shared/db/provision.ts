import { config } from "dotenv";

config({ path: ".env.local" });
config();

import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { loadEnv } from "@/shared/kernel/env";

async function main(): Promise<void> {
  const env = loadEnv();
  const adminUrl = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL;
  const pool = new Pool({ connectionString: adminUrl });

  const sqlPath = path.join(import.meta.dirname, "provision-app-role.sql");
  const sql = readFileSync(sqlPath, "utf8");

  console.log("Provisioning the least-privilege erp_app role ...");
  try {
    await pool.query(sql);
    console.log("erp_app role provisioned.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Provisioning failed:", error);
  process.exitCode = 1;
});
