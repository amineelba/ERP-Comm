import { config } from "dotenv";

// Loaded once before any test file runs (see vitest.config.ts setupFiles).
// CI sets DATABASE_URL directly as a job env var, so these are no-ops there
// — dotenv never overwrites a variable that's already set.
config({ path: ".env.local" });
config();
