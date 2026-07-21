import { describe, expect, it, beforeEach } from "vitest";
import { loadEnv, __resetEnvCacheForTests } from "@/shared/kernel/env";

describe("loadEnv", () => {
  beforeEach(() => {
    __resetEnvCacheForTests();
  });

  it("parses a valid environment", () => {
    const env = loadEnv({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
      LOG_LEVEL: "debug",
    });

    expect(env.NODE_ENV).toBe("test");
    expect(env.DATABASE_URL).toBe("postgresql://user:pass@localhost:5432/db");
    expect(env.LOG_LEVEL).toBe("debug");
  });

  it("applies defaults for optional variables", () => {
    const env = loadEnv({
      DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
    });

    expect(env.NODE_ENV).toBe("development");
    expect(env.LOG_LEVEL).toBe("info");
  });

  it("throws with a readable message when DATABASE_URL is missing", () => {
    expect(() => loadEnv({})).toThrowError(/DATABASE_URL/);
  });

  it("throws when DATABASE_URL is not a valid URL", () => {
    expect(() => loadEnv({ DATABASE_URL: "not-a-url" })).toThrowError(/DATABASE_URL/);
  });

  it("memoizes the result across calls", () => {
    const first = loadEnv({ DATABASE_URL: "postgresql://a/b" });
    const second = loadEnv({ DATABASE_URL: "postgresql://different/db" });
    expect(second).toBe(first);
  });
});
