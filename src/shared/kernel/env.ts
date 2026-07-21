import { z } from "zod";

/**
 * Single source of truth for runtime configuration. Every process entry
 * point (Next.js server, workers, migration scripts) must read config
 * through this module — never `process.env` directly — so a missing or
 * malformed variable fails fast at boot instead of surfacing as a
 * mysterious runtime bug later.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  if (cached) return cached;

  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  cached = result.data;
  return cached;
}

/** Test-only: clear the memoized env so a test can reload with a different source. */
export function __resetEnvCacheForTests(): void {
  cached = undefined;
}
