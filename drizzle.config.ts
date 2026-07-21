import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";
import { loadEnv } from "./src/shared/kernel/env";

config({ path: ".env.local" });
config();

const env = loadEnv();

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/shared/db/schema.ts",
  out: "./src/shared/db/migrations",
  dbCredentials: {
    url: env.DATABASE_ADMIN_URL ?? env.DATABASE_URL,
  },
  strict: true,
  verbose: true,
});
