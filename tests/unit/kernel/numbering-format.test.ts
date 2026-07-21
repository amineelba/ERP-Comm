import { describe, expect, it } from "vitest";
import { computePeriod, renderNumberFormat } from "@/shared/kernel/numbering-format";

describe("computePeriod", () => {
  it("formats a yearly period in UTC", () => {
    expect(computePeriod("year", new Date("2026-07-21T00:00:00Z"))).toBe("2026");
  });

  it("formats a monthly period, zero-padded", () => {
    expect(computePeriod("month", new Date("2026-01-05T00:00:00Z"))).toBe("2026-01");
    expect(computePeriod("month", new Date("2026-11-30T23:59:59Z"))).toBe("2026-11");
  });

  it("returns a fixed sentinel for no period granularity", () => {
    expect(computePeriod("none", new Date("2026-07-21T00:00:00Z"))).toBe("ALL");
  });
});

describe("renderNumberFormat", () => {
  it("substitutes code, period, and a zero-padded sequence", () => {
    const result = renderNumberFormat("{code}-{period}-{seq:6}", {
      code: "FAC",
      period: "2026",
      seq: 123,
    });
    expect(result).toBe("FAC-2026-000123");
  });

  it("does not truncate a sequence wider than the padding width", () => {
    const result = renderNumberFormat("{code}-{seq:3}", {
      code: "X",
      period: "",
      seq: 123456,
    });
    expect(result).toBe("X-123456");
  });

  it("supports templates with no period placeholder", () => {
    const result = renderNumberFormat("{code}-{seq:4}", {
      code: "QUOTE",
      period: "2026",
      seq: 7,
    });
    expect(result).toBe("QUOTE-0007");
  });
});
