import { describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "@/shared/db/client";
import { users } from "@/shared/db/schema";
import { withTenantTransaction } from "@/shared/db/tenant-context";
import { TenantsRepository } from "@/shared/db/repositories/tenants-repository";
import { UsersRepository } from "@/shared/db/repositories/users-repository";

/** node-postgres errors arrive wrapped as `DrizzleQueryError.cause` — unwrap to the root message. */
function rootErrorMessage(error: unknown): string {
  let current = error;
  while (current instanceof Error && current.cause instanceof Error) {
    current = current.cause;
  }
  return current instanceof Error ? current.message : String(current);
}

/**
 * Phase 1 exit criterion (build contract §8.1): proves a tenant cannot
 * read or write another tenant's rows via *any* path — not just the happy
 * path through a well-behaved repository, but also a raw query issued
 * inside the wrong tenant's transaction, a write with a mismatched
 * tenant_id, and no tenant context at all. Runs as `erp_app`, the
 * restricted role DATABASE_URL points at — if this ran as a Postgres
 * superuser, every assertion here would pass for the wrong reason (RLS
 * silently doesn't apply to superusers at all).
 */
describe("tenant isolation", () => {
  const tenants = new TenantsRepository();
  const usersRepo = new UsersRepository();

  async function createTenantWithUser(legalName: string, email: string) {
    const tenant = await tenants.create({ legalName });
    const user = await withTenantTransaction(tenant.id, (tx) =>
      usersRepo.create(tx, {
        tenantId: tenant.id,
        email,
        passwordHash: "not-a-real-hash",
        fullName: `${legalName} User`,
      }),
    );
    return { tenant, user };
  }

  it("a tenant's repository read never returns another tenant's row", async () => {
    const { tenant: tenantA } = await createTenantWithUser(
      "Isolation Co A",
      "a@isolation-a.test",
    );
    const { user: userB } = await createTenantWithUser(
      "Isolation Co B",
      "b@isolation-b.test",
    );

    const crossTenantRead = await withTenantTransaction(tenantA.id, (tx) =>
      usersRepo.findById(tx, tenantA.id, userB.id),
    );

    expect(crossTenantRead).toBeNull();
  });

  it("list() scoped to one tenant never includes another tenant's rows", async () => {
    const { tenant: tenantA, user: userA } = await createTenantWithUser(
      "Isolation Co C",
      "a@isolation-c.test",
    );
    const { user: userB } = await createTenantWithUser(
      "Isolation Co D",
      "b@isolation-d.test",
    );

    const listA = await withTenantTransaction(tenantA.id, (tx) =>
      usersRepo.list(tx, tenantA.id),
    );

    expect(listA.map((u) => u.id)).toContain(userA.id);
    expect(listA.map((u) => u.id)).not.toContain(userB.id);
  });

  it("RLS rejects a write tagged with a different tenant than the active context", async () => {
    const { tenant: tenantA } = await createTenantWithUser(
      "Isolation Co E",
      "a@isolation-e.test",
    );
    const { tenant: tenantB } = await createTenantWithUser(
      "Isolation Co F",
      "b@isolation-f.test",
    );

    // Simulates a buggy call site that got the tenantId wrong on a write —
    // the repository layer alone can't catch this if the caller passes a
    // bad tenantId; RLS's WITH CHECK must reject it independently.
    let caught: unknown;
    try {
      await withTenantTransaction(tenantA.id, (tx) =>
        usersRepo.create(tx, {
          tenantId: tenantB.id,
          email: "sneaky@isolation.test",
          passwordHash: "x",
          fullName: "Sneaky",
        }),
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeDefined();
    expect(rootErrorMessage(caught)).toMatch(/row-level security/i);
  });

  it("RLS filters even a raw query that bypasses the repository's WHERE clause", async () => {
    const { tenant: tenantA, user: userA } = await createTenantWithUser(
      "Isolation Co G",
      "a@isolation-g.test",
    );
    await createTenantWithUser("Isolation Co H", "b@isolation-h.test");

    // No tenantId filter at all in this query — proves the guarantee holds
    // at the database layer, not merely because every repository method
    // happens to remember to filter.
    const rows = await withTenantTransaction(tenantA.id, (tx) => tx.select().from(users));

    expect(rows.map((r) => r.id)).toEqual([userA.id]);
  });

  it("fails closed: a query with no tenant context set returns zero rows, never all tenants'", async () => {
    await createTenantWithUser("Isolation Co I", "a@isolation-i.test");
    await createTenantWithUser("Isolation Co J", "b@isolation-j.test");

    // Deliberately not using withTenantTransaction — app.tenant_id is unset.
    const rows = await db.select().from(users);

    expect(rows).toHaveLength(0);
  });

  it("a session's tenant context never leaks into a later, unrelated transaction", async () => {
    const { tenant: tenantA, user: userA } = await createTenantWithUser(
      "Isolation Co K",
      "a@isolation-k.test",
    );

    await withTenantTransaction(tenantA.id, async (tx) => {
      const [row] = await tx
        .select()
        .from(users)
        .where(sql`id = ${userA.id}`);
      expect(row).toBeDefined();
    });

    // SET LOCAL is transaction-scoped — a fresh transaction on a pooled
    // connection must not inherit tenantA's context.
    const rowsAfter = await db
      .select()
      .from(users)
      .where(sql`id = ${userA.id}`);
    expect(rowsAfter).toHaveLength(0);
  });
});
