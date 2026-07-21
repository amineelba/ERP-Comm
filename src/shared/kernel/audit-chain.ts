import { createHash } from "node:crypto";
import { canonicalStringify } from "./canonical-json";

export const GENESIS_HASH = "GENESIS";

export interface AuditEntryContent {
  tenantId: string;
  sequence: number;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata: Record<string, unknown>;
}

/**
 * The hash-chain link (architecture.md §13.6, golden rule §2.5): each
 * entry's hash commits to the previous entry's hash plus this entry's own
 * fields, so altering or deleting any entry breaks every hash after it —
 * detectable by recomputing the chain and comparing (verifyChain below).
 */
export function computeEntryHash(prevHash: string, content: AuditEntryContent): string {
  const payload = `${prevHash}|${canonicalStringify(content)}`;
  return createHash("sha256").update(payload).digest("hex");
}

export interface ChainEntry extends AuditEntryContent {
  prevHash: string;
  entryHash: string;
}

export interface ChainVerificationResult {
  valid: boolean;
  /** Sequence number of the first entry whose hash doesn't match, if any. */
  brokenAtSequence?: number;
}

/**
 * Recomputes every entry's hash from its declared content + the previous
 * entry's stored hash, and compares against what's stored. Entries must be
 * supplied in ascending sequence order. Pure function — the tamper test
 * (tests/integration/audit/tamper-evidence.test.ts) feeds it rows read back
 * from Postgres, including a deliberately-corrupted one.
 */
export function verifyChain(entries: ChainEntry[]): ChainVerificationResult {
  let expectedPrevHash = GENESIS_HASH;

  for (const { prevHash, entryHash, ...content } of entries) {
    if (prevHash !== expectedPrevHash) {
      return { valid: false, brokenAtSequence: content.sequence };
    }
    const recomputed = computeEntryHash(prevHash, content);
    if (recomputed !== entryHash) {
      return { valid: false, brokenAtSequence: content.sequence };
    }
    expectedPrevHash = entryHash;
  }

  return { valid: true };
}
