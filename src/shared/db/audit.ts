import { asc, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { auditChainState, auditLogs } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";
import {
  computeEntryHash,
  GENESIS_HASH,
  type ChainEntry,
} from "@/shared/kernel/audit-chain";

export interface AppendAuditEntryInput {
  tenantId: string;
  actorUserId?: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
}

export interface AuditLogRow {
  id: string;
  tenantId: string;
  sequence: number;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  prevHash: string;
  entryHash: string;
}

/**
 * Appends one hash-chained entry (architecture.md §13.6, golden rule §2.5).
 * Must be called with the *same* `tx` as the mutation it's auditing — the
 * write is in-transaction, not a fire-and-forget side effect (unlike
 * email/PDF, which are enqueued after commit, §2.6).
 *
 * `SELECT ... FOR UPDATE` on the per-tenant chain-tip row serializes
 * concurrent appends the same way the numbering allocator's row lock does
 * (src/shared/db/numbering.ts) — one waits for the other's transaction to
 * finish before computing its own prevHash/sequence, so two entries can
 * never claim the same sequence or chain from a hash that was never
 * actually committed.
 */
export async function appendAuditEntry(
  tx: Db,
  input: AppendAuditEntryInput,
): Promise<AuditLogRow> {
  await tx
    .insert(auditChainState)
    .values({ tenantId: input.tenantId })
    .onConflictDoNothing({ target: auditChainState.tenantId });

  const [state] = await tx
    .select({
      lastSequence: auditChainState.lastSequence,
      lastHash: auditChainState.lastHash,
    })
    .from(auditChainState)
    .where(eq(auditChainState.tenantId, input.tenantId))
    .for("update");
  if (!state) throw new Error("Audit chain state row missing after upsert");

  const sequence = state.lastSequence + 1;
  const metadata = input.metadata ?? {};
  const actorUserId = input.actorUserId ?? null;
  const entryHash = computeEntryHash(state.lastHash, {
    tenantId: input.tenantId,
    sequence,
    actorUserId,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    metadata,
  });

  const [row] = await tx
    .insert(auditLogs)
    .values({
      id: newId(),
      tenantId: input.tenantId,
      sequence,
      actorUserId,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      metadata,
      prevHash: state.lastHash,
      entryHash,
    })
    .returning();
  if (!row) throw new Error("Audit log insert returned no row");

  await tx
    .update(auditChainState)
    .set({ lastSequence: sequence, lastHash: entryHash })
    .where(eq(auditChainState.tenantId, input.tenantId));

  return row as AuditLogRow;
}

export async function listAuditEntries(tx: Db, tenantId: string): Promise<ChainEntry[]> {
  const rows = await tx
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.tenantId, tenantId))
    .orderBy(asc(auditLogs.sequence));

  return rows.map((row) => ({
    tenantId: row.tenantId,
    sequence: row.sequence,
    actorUserId: row.actorUserId,
    action: row.action,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    metadata: row.metadata as Record<string, unknown>,
    prevHash: row.prevHash,
    entryHash: row.entryHash,
  }));
}

export { GENESIS_HASH };
