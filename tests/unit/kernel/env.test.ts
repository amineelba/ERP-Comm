import { describe, expect, it, beforeEach } from "vitest";
import { loadEnv, __resetEnvCacheForTests } from "@/shared/kernel/env";

const VALID_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
const VALID_AUTH_SECRET = "a".repeat(32);

function validEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
    ENCRYPTION_KEY: VALID_ENCRYPTION_KEY,
    AUTH_SECRET: VALID_AUTH_SECRET,
    ...overrides,
  };
}

describe("loadEnv", () => {
  beforeEach(() => {
    __resetEnvCacheForTests();
  });

  it("parses a valid environment", () => {
    const env = loadEnv(validEnv({ NODE_ENV: "test", LOG_LEVEL: "debug" }));

    expect(env.NODE_ENV).toBe("test");
    expect(env.DATABASE_URL).toBe("postgresql://user:pass@localhost:5432/db");
    expect(env.LOG_LEVEL).toBe("debug");
    expect(env.ENCRYPTION_KEY).toBe(VALID_ENCRYPTION_KEY);
    expect(env.AUTH_SECRET).toBe(VALID_AUTH_SECRET);
  });

  it("applies defaults for optional variables", () => {
    const env = loadEnv(validEnv());

    expect(env.NODE_ENV).toBe("development");
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.DATABASE_ADMIN_URL).toBeUndefined();
    expect(env.RESEND_API_KEY).toBeUndefined();
    expect(env.STORAGE_CONNECTION_TOKEN).toBeUndefined();
  });

  it("accepts an optional DATABASE_ADMIN_URL", () => {
    const env = loadEnv(
      validEnv({ DATABASE_ADMIN_URL: "postgresql://admin:pass@localhost:5432/db" }),
    );
    expect(env.DATABASE_ADMIN_URL).toBe("postgresql://admin:pass@localhost:5432/db");
  });

  it("throws with a readable message when DATABASE_URL is missing", () => {
    expect(() =>
      loadEnv({ ENCRYPTION_KEY: VALID_ENCRYPTION_KEY, AUTH_SECRET: VALID_AUTH_SECRET }),
    ).toThrowError(/DATABASE_URL/);
  });

  it("throws when DATABASE_URL is not a valid URL", () => {
    expect(() => loadEnv(validEnv({ DATABASE_URL: "not-a-url" }))).toThrowError(
      /DATABASE_URL/,
    );
  });

  it("throws when ENCRYPTION_KEY does not decode to exactly 32 bytes", () => {
    expect(() => loadEnv(validEnv({ ENCRYPTION_KEY: "dG9vc2hvcnQ=" }))).toThrowError(
      /ENCRYPTION_KEY/,
    );
  });

  it("throws when AUTH_SECRET is too short", () => {
    expect(() => loadEnv(validEnv({ AUTH_SECRET: "short" }))).toThrowError(/AUTH_SECRET/);
  });

  it("memoizes the result across calls", () => {
    const first = loadEnv(validEnv({ DATABASE_URL: "postgresql://a/b" }));
    const second = loadEnv(validEnv({ DATABASE_URL: "postgresql://different/db" }));
    expect(second).toBe(first);
  });
});
