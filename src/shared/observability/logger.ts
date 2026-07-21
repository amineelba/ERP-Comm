import { getContext } from "./context";

/**
 * Structured JSON logger. Every entry carries `correlationId` (and
 * `tenantId` when known) pulled from the ambient request/job context — never
 * secrets, tokens, full sessions, or unnecessary PII (architecture.md §16).
 */
export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const REDACTED_KEYS = new Set([
  "password",
  "passwordHash",
  "token",
  "accessToken",
  "refreshToken",
  "secret",
  "apiKey",
  "authorization",
  "cookie",
  "sessionId",
]);

const REDACTED_PLACEHOLDER = "[REDACTED]";

export type LogFields = Record<string, unknown>;

function redactFields(fields: LogFields): LogFields {
  return redact(fields, new WeakSet<object>()) as LogFields;
}

function redact(value: unknown, seen = new WeakSet<object>()): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redact(item, seen));
  }
  if (value !== null && typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = REDACTED_KEYS.has(key) ? REDACTED_PLACEHOLDER : redact(val, seen);
    }
    return out;
  }
  return value;
}

export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(bindings: LogFields): Logger;
}

export interface LoggerOptions {
  level?: LogLevel;
  bindings?: LogFields;
  /** Injectable sink for tests; defaults to console. */
  write?: (line: string) => void;
}

function defaultWrite(line: string): void {
  console.log(line);
}

export function createLogger(options: LoggerOptions = {}): Logger {
  const level = options.level ?? "info";
  const bindings = options.bindings ?? {};
  const write = options.write ?? defaultWrite;

  function log(entryLevel: LogLevel, message: string, fields?: LogFields): void {
    if (LEVEL_ORDER[entryLevel] < LEVEL_ORDER[level]) return;

    const context = getContext();
    const entry = {
      level: entryLevel,
      time: new Date().toISOString(),
      message,
      correlationId: context?.correlationId,
      tenantId: context?.tenantId,
      ...redactFields({ ...bindings, ...fields }),
    };

    write(JSON.stringify(entry));
  }

  return {
    debug: (message, fields) => log("debug", message, fields),
    info: (message, fields) => log("info", message, fields),
    warn: (message, fields) => log("warn", message, fields),
    error: (message, fields) => log("error", message, fields),
    child: (childBindings) =>
      createLogger({ level, write, bindings: { ...bindings, ...childBindings } }),
  };
}

export const logger = createLogger({
  level: (process.env.LOG_LEVEL as LogLevel | undefined) ?? "info",
});
