import { z } from "zod";

/**
 * Single source of truth for runtime configuration. Every process entry
 * point (Next.js server, workers, migration scripts) must read config
 * through this module — never `process.env` directly — so a missing or
 * malformed variable fails fast at boot instead of surfacing as a
 * mysterious runtime bug later.
 */
const base64Bytes = (byteLength: number) =>
  z.string().refine(
    (val) => {
      try {
        return Buffer.from(val, "base64").length === byteLength;
      } catch {
        return false;
      }
    },
    { message: `must be base64-encoded, decoding to exactly ${byteLength} bytes` },
  );

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** The running app's connection — a least-privilege, non-superuser role subject to RLS. */
  DATABASE_URL: z.string().url(),
  /**
   * Migrations/provisioning only (drizzle.config.ts, migrate.ts,
   * provision.ts) — table owner, needs DDL + GRANT privileges. Must be a
   * *different* role than DATABASE_URL or RLS's FORCE is silently inert:
   * PostgreSQL never applies row security to the table owner unless FORCE
   * is set, and never applies it to a superuser regardless (architecture.md
   * §5.2). Falls back to DATABASE_URL for convenience, but that fallback
   * only gives real isolation if DATABASE_URL itself is already a
   * non-superuser, non-owner role.
   */
  DATABASE_ADMIN_URL: z.string().url().optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),

  /** AES-256-GCM key for field-level encryption (architecture.md §13.4) — base64, 32 bytes. */
  ENCRYPTION_KEY: base64Bytes(32),
  /** Auth.js session/JWT signing secret. */
  AUTH_SECRET: z.string().min(32),

  // Real vendor credentials — optional in Phase 1 (no live tenant yet).
  // Adapters that need them fail loudly if used without one configured.
  RESEND_API_KEY: z.string().optional(),
  STORAGE_CONNECTION_TOKEN: z.string().optional(),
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
