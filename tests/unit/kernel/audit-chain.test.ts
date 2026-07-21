import { describe, expect, it } from "vitest";
import {
  computeEntryHash,
  GENESIS_HASH,
  verifyChain,
  type ChainEntry,
} from "@/shared/kernel/audit-chain";

function entry(
  overrides: Partial<ChainEntry> & { sequence: number; prevHash: string },
): ChainEntry {
  const content = {
    tenantId: "tenant-1",
    sequence: overrides.sequence,
    actorUserId: overrides.actorUserId ?? null,
    action: overrides.action ?? "invoice.status_change",
    resourceType: overrides.resourceType ?? "invoice",
    resourceId: overrides.resourceId ?? "inv-1",
    metadata: overrides.metadata ?? {},
  };
  const entryHash = overrides.entryHash ?? computeEntryHash(overrides.prevHash, content);
  return { ...content, prevHash: overrides.prevHash, entryHash };
}

describe("computeEntryHash", () => {
  it("is deterministic for the same content and prevHash", () => {
    const content = {
      tenantId: "t1",
      sequence: 1,
      actorUserId: null,
      action: "a",
      resourceType: "r",
      resourceId: "1",
      metadata: {},
    };
    expect(computeEntryHash(GENESIS_HASH, content)).toBe(
      computeEntryHash(GENESIS_HASH, content),
    );
  });

  it("changes if any field changes", () => {
    const base = {
      tenantId: "t1",
      sequence: 1,
      actorUserId: null,
      action: "a",
      resourceType: "r",
      resourceId: "1",
      metadata: { amount: 100 },
    };
    const changed = { ...base, metadata: { amount: 101 } };
    expect(computeEntryHash(GENESIS_HASH, base)).not.toBe(
      computeEntryHash(GENESIS_HASH, changed),
    );
  });

  it("changes if prevHash changes", () => {
    const content = {
      tenantId: "t1",
      sequence: 1,
      actorUserId: null,
      action: "a",
      resourceType: "r",
      resourceId: "1",
      metadata: {},
    };
    expect(computeEntryHash(GENESIS_HASH, content)).not.toBe(
      computeEntryHash("some-other-hash", content),
    );
  });
});

describe("verifyChain", () => {
  it("validates a correctly-formed chain", () => {
    const e1 = entry({ sequence: 1, prevHash: GENESIS_HASH });
    const e2 = entry({ sequence: 2, prevHash: e1.entryHash });
    const e3 = entry({ sequence: 3, prevHash: e2.entryHash });

    expect(verifyChain([e1, e2, e3])).toEqual({ valid: true });
  });

  it("validates an empty chain", () => {
    expect(verifyChain([])).toEqual({ valid: true });
  });

  it("detects a tampered field on a middle entry", () => {
    const e1 = entry({ sequence: 1, prevHash: GENESIS_HASH });
    const e2 = entry({ sequence: 2, prevHash: e1.entryHash });
    const e3 = entry({ sequence: 3, prevHash: e2.entryHash });

    const tamperedE2 = { ...e2, metadata: { amount: 999999 } }; // entryHash left stale

    expect(verifyChain([e1, tamperedE2, e3])).toEqual({
      valid: false,
      brokenAtSequence: 2,
    });
  });

  it("detects a deleted entry (gap in the prevHash chain)", () => {
    const e1 = entry({ sequence: 1, prevHash: GENESIS_HASH });
    const e2 = entry({ sequence: 2, prevHash: e1.entryHash });
    const e3 = entry({ sequence: 3, prevHash: e2.entryHash });

    // e2 removed: e3.prevHash no longer matches the previous entry in the list (e1).
    expect(verifyChain([e1, e3])).toEqual({ valid: false, brokenAtSequence: 3 });
  });

  it("detects a forged entryHash that doesn't match its own content", () => {
    const e1 = entry({ sequence: 1, prevHash: GENESIS_HASH });
    const forged = {
      ...e1,
      entryHash: "0000000000000000000000000000000000000000000000000000000000000000",
    };

    expect(verifyChain([forged])).toEqual({ valid: false, brokenAtSequence: 1 });
  });
});
