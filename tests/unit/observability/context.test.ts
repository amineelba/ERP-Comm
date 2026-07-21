import { describe, expect, it } from "vitest";
import {
  getContext,
  getCorrelationId,
  runWithContext,
} from "@/shared/observability/context";

describe("runWithContext", () => {
  it("has no context outside runWithContext", () => {
    expect(getContext()).toBeUndefined();
    expect(getCorrelationId()).toBeUndefined();
  });

  it("generates a correlationId when none is supplied", () => {
    runWithContext({}, () => {
      expect(getCorrelationId()).toBeTruthy();
    });
  });

  it("propagates tenantId and userId through the call stack", () => {
    runWithContext(
      { correlationId: "corr-1", tenantId: "tenant-1", userId: "user-1" },
      () => {
        expect(getContext()).toEqual({
          correlationId: "corr-1",
          tenantId: "tenant-1",
          userId: "user-1",
        });
      },
    );
  });

  it("isolates nested contexts", () => {
    runWithContext({ correlationId: "outer", tenantId: "tenant-a" }, () => {
      runWithContext({ correlationId: "inner", tenantId: "tenant-b" }, () => {
        expect(getCorrelationId()).toBe("inner");
      });
      expect(getCorrelationId()).toBe("outer");
    });
  });

  it("survives an async boundary", async () => {
    await runWithContext({ correlationId: "async-corr" }, async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(getCorrelationId()).toBe("async-corr");
    });
  });
});
