import { describe, expect, it, vi } from "vitest";
import { createLogger } from "@/shared/observability/logger";
import { runWithContext } from "@/shared/observability/context";

function captureLogger(level: "debug" | "info" | "warn" | "error" = "debug") {
  const lines: unknown[] = [];
  const logger = createLogger({
    level,
    write: (line) => lines.push(JSON.parse(line)),
  });
  return { logger, lines };
}

describe("createLogger", () => {
  it("emits structured JSON with level, time, and message", () => {
    const { logger, lines } = captureLogger();
    logger.info("hello");

    expect(lines).toHaveLength(1);
    const entry = lines[0] as Record<string, unknown>;
    expect(entry.level).toBe("info");
    expect(entry.message).toBe("hello");
    expect(typeof entry.time).toBe("string");
  });

  it("filters entries below the configured level", () => {
    const { logger, lines } = captureLogger("warn");
    logger.debug("skip me");
    logger.info("skip me too");
    logger.warn("keep me");

    expect(lines).toHaveLength(1);
    expect((lines[0] as Record<string, unknown>).message).toBe("keep me");
  });

  it("attaches correlationId and tenantId from the ambient context", () => {
    const { logger, lines } = captureLogger();

    runWithContext({ correlationId: "corr-1", tenantId: "tenant-1" }, () => {
      logger.info("scoped");
    });

    const entry = lines[0] as Record<string, unknown>;
    expect(entry.correlationId).toBe("corr-1");
    expect(entry.tenantId).toBe("tenant-1");
  });

  it("redacts sensitive field names, including nested ones", () => {
    const { logger, lines } = captureLogger();
    logger.info("login attempt", {
      email: "user@example.com",
      password: "hunter2",
      session: { token: "abc123", ttl: 3600 },
    });

    const entry = lines[0] as Record<string, unknown>;
    expect(entry.password).toBe("[REDACTED]");
    expect(entry.email).toBe("user@example.com");
    expect((entry.session as Record<string, unknown>).token).toBe("[REDACTED]");
    expect((entry.session as Record<string, unknown>).ttl).toBe(3600);
  });

  it("child() merges bindings without mutating the parent", () => {
    const lines: unknown[] = [];
    const parent = createLogger({ write: (line) => lines.push(JSON.parse(line)) });
    const child = parent.child({ module: "crm" });

    child.info("child log");
    parent.info("parent log");

    expect((lines[0] as Record<string, unknown>).module).toBe("crm");
    expect((lines[1] as Record<string, unknown>).module).toBeUndefined();
  });

  it("does not throw on circular structures", () => {
    const { logger, lines } = captureLogger();
    const circular: Record<string, unknown> = { name: "x" };
    circular.self = circular;

    expect(() => logger.info("circular", { circular })).not.toThrow();
    expect(lines).toHaveLength(1);
  });

  it("uses console.log by default when no sink is injected", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const logger = createLogger();
    logger.info("default sink");
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});
