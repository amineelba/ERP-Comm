import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { withTenantTransaction } from "@/shared/db/tenant-context";
import { appendAuditEntry, listAuditEntries, GENESIS_HASH } from "@/shared/db/audit";
import { auditLogs } from "@/shared/db/schema";
import { TenantsRepository } from "@/shared/db/repositories/tenants-repository";
import { verifyChain } from "@/shared/kernel/audit-chain";

/**
 * Phase 1 exit criterion (build contract §8.5): audit entries are
 * hash-chained, written in the same transaction as the mutation they
 * describe, and tamper-evident — proven against a real Postgres row, not
 * just the pure-function chain math (tests/unit/kernel/audit-chain.test.ts).
 */
describe("audit log", () => {
  const tenants = new TenantsRepository();

  it("chains sequential entries within a tenant, starting from GENESIS", async () => {
    const tenant = await tenants.create({ legalName: "Audit Co A" });

    const first = await withTenantTransaction(tenant.id, (tx) =>
      appendAuditEntry(tx, {
        tenantId: tenant.id,
        action: "invoice.create",
        resourceType: "invoice",
        resourceId: "inv-1",
        metadata: { amountMinor: 10000, currency: "MAD" },
      }),
    );
    const second = await withTenantTransaction(tenant.id, (tx) =>
      appendAuditEntry(tx, {
        tenantId: tenant.id,
        action: "invoice.status_change",
        resourceType: "invoice",
        resourceId: "inv-1",
        metadata: { from: "draft", to: "issued" },
      }),
    );

    expect(first.sequence).toBe(1);
    expect(first.prevHash).toBe(GENESIS_HASH);
    expect(second.sequence).toBe(2);
    expect(second.prevHash).toBe(first.entryHash);

    const entries = await withTenantTransaction(tenant.id, (tx) =>
      listAuditEntries(tx, tenant.id),
    );
    expect(verifyChain(entries)).toEqual({ valid: true });
  });

  it("keeps separate chains per tenant, each starting from GENESIS", async () => {
    const tenantA = await tenants.create({ legalName: "Audit Co B" });
    const tenantB = await tenants.create({ legalName: "Audit Co C" });

    const entryA = await withTenantTransaction(tenantA.id, (tx) =>
      appendAuditEntry(tx, {
        tenantId: tenantA.id,
        action: "user.login",
        resourceType: "user",
        resourceId: "u-a",
      }),
    );
    const entryB = await withTenantTransaction(tenantB.id, (tx) =>
      appendAuditEntry(tx, {
        tenantId: tenantB.id,
        action: "user.login",
        resourceType: "user",
        resourceId: "u-b",
      }),
    );

    expect(entryA.sequence).toBe(1);
    expect(entryA.prevHash).toBe(GENESIS_HASH);
    expect(entryB.sequence).toBe(1);
    expect(entryB.prevHash).toBe(GENESIS_HASH);
  });

  it("the audit write is rolled back with the mutation it describes", async () => {
    const tenant = await tenants.create({ legalName: "Audit Co D" });

    await expect(
      withTenantTransaction(tenant.id, async (tx) => {
        await appendAuditEntry(tx, {
          tenantId: tenant.id,
          action: "invoice.create",
          resourceType: "invoice",
          resourceId: "inv-doomed",
        });
        throw new Error("simulated mutation failure after audit write, before commit");
      }),
    ).rejects.toThrow(/simulated mutation failure/);

    const entries = await withTenantTransaction(tenant.id, (tx) =>
      listAuditEntries(tx, tenant.id),
    );
    expect(entries).toHaveLength(0);

    // Confirms the chain state itself rolled back too, not just the row —
    // the next real entry must still start the chain from GENESIS/seq 1.
    const next = await withTenantTransaction(tenant.id, (tx) =>
      appendAuditEntry(tx, {
        tenantId: tenant.id,
        action: "invoice.create",
        resourceType: "invoice",
        resourceId: "inv-real",
      }),
    );
    expect(next.sequence).toBe(1);
    expect(next.prevHash).toBe(GENESIS_HASH);
  });

  it("detects a row tampered with directly in the database, bypassing appendAuditEntry", async () => {
    const tenant = await tenants.create({ legalName: "Audit Co E" });

    const entry1 = await withTenantTransaction(tenant.id, (tx) =>
      appendAuditEntry(tx, {
        tenantId: tenant.id,
        action: "invoice.status_change",
        resourceType: "invoice",
        resourceId: "inv-1",
        metadata: { from: "draft", to: "issued" },
      }),
    );
    await withTenantTransaction(tenant.id, (tx) =>
      appendAuditEntry(tx, {
        tenantId: tenant.id,
        action: "invoice.status_change",
        resourceType: "invoice",
        resourceId: "inv-1",
        metadata: { from: "issued", to: "paid" },
      }),
    );

    const before = await withTenantTransaction(tenant.id, (tx) =>
      listAuditEntries(tx, tenant.id),
    );
    expect(verifyChain(before)).toEqual({ valid: true });

    // A tamper attempt: directly rewrite the first entry's metadata (e.g. to
    // hide that an invoice was ever marked "issued") without recomputing the
    // hash chain — exactly what a malicious or buggy direct DB edit would
    // do, since entryHash is never editable from any *normal* interface.
    await withTenantTransaction(tenant.id, (tx) =>
      tx
        .update(auditLogs)
        .set({ metadata: { from: "draft", to: "paid" } })
        .where(eq(auditLogs.id, entry1.id)),
    );

    const after = await withTenantTransaction(tenant.id, (tx) =>
      listAuditEntries(tx, tenant.id),
    );
    expect(verifyChain(after)).toEqual({ valid: false, brokenAtSequence: 1 });
  });
});
