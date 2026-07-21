import { describe, expect, it } from "vitest";
import { withTenantTransaction } from "@/shared/db/tenant-context";
import { TenantsRepository } from "@/shared/db/repositories/tenants-repository";
import { UsersRepository } from "@/shared/db/repositories/users-repository";
import { RoleAssignmentsRepository } from "@/shared/db/repositories/roles-repository";
import { seedStandardRolesAndPermissions } from "@/shared/db/seed/standard-roles";
import { loadPolicyContextForUser } from "@/shared/db/policy-context";
import { can, type PolicyAction } from "@/shared/policy/engine";

/**
 * Proves the DB-to-engine wiring for real: a user's actual role assignments
 * and seeded role_permissions grants resolve into a PolicyContext that the
 * pure engine (tests/unit/policy/engine.test.ts) evaluates identically.
 * The full role x verb matrix is already covered at the unit level; this
 * only needs to show the seam holds, plus an end-to-end IDOR case.
 */
describe("policy engine — DB-backed context", () => {
  const tenants = new TenantsRepository();
  const users = new UsersRepository();
  const roleAssignments = new RoleAssignmentsRepository();

  const READ: PolicyAction = {
    capability: "quote.read",
    verb: "read",
    resourceType: "quote",
  };
  const CREATE: PolicyAction = {
    capability: "quote.create",
    verb: "create",
    resourceType: "quote",
  };

  async function setupUserWithRole(roleCode: "sales" | "quality" | "client") {
    const tenant = await tenants.create({
      legalName: `Policy Co ${roleCode}-${Date.now()}`,
    });
    return withTenantTransaction(tenant.id, async (tx) => {
      const roles = await seedStandardRolesAndPermissions(tx, tenant.id);
      const user = await users.create(tx, {
        tenantId: tenant.id,
        email: `${roleCode}@policy.test`,
        passwordHash: "x",
        fullName: roleCode,
        status: "active",
      });
      await roleAssignments.assign(tx, {
        tenantId: tenant.id,
        userId: user.id,
        roleId: roles[roleCode].id,
      });
      return { tenant, user };
    });
  }

  it("a sales user's real grants allow reading and creating quotes in their tenant", async () => {
    const { tenant, user } = await setupUserWithRole("sales");

    const decision = await withTenantTransaction(tenant.id, async (tx) => {
      const context = await loadPolicyContextForUser(tx, tenant.id, user.id);
      return {
        read: can(context, READ, { tenantId: tenant.id }),
        create: can(context, CREATE, { tenantId: tenant.id }),
      };
    });

    expect(decision.read).toEqual({ allow: true });
    expect(decision.create).toEqual({ allow: true });
  });

  it("a quality user's real grants (zero quote capabilities) deny every quote action", async () => {
    const { tenant, user } = await setupUserWithRole("quality");

    const decision = await withTenantTransaction(tenant.id, async (tx) => {
      const context = await loadPolicyContextForUser(tx, tenant.id, user.id);
      return can(context, READ, { tenantId: tenant.id });
    });

    expect(decision).toEqual({ allow: false, reason: "capability_not_granted" });
  });

  it("end-to-end IDOR: a real user's real context is denied against another tenant's resource", async () => {
    const { tenant: tenantA, user: userA } = await setupUserWithRole("sales");
    const { tenant: tenantB } = await setupUserWithRole("sales");

    const decision = await withTenantTransaction(tenantA.id, async (tx) => {
      const context = await loadPolicyContextForUser(tx, tenantA.id, userA.id);
      // userA's context, but the resource belongs to tenant B.
      return can(context, READ, { tenantId: tenantB.id });
    });

    expect(decision).toEqual({ allow: false, reason: "tenant_mismatch" });
  });

  it("a user with no role assignments at all has an empty capability set", async () => {
    const tenant = await tenants.create({ legalName: `Policy Co no-role-${Date.now()}` });
    const user = await withTenantTransaction(tenant.id, (tx) =>
      users.create(tx, {
        tenantId: tenant.id,
        email: "norole@policy.test",
        passwordHash: "x",
        fullName: "No Role",
        status: "active",
      }),
    );

    const decision = await withTenantTransaction(tenant.id, async (tx) => {
      const context = await loadPolicyContextForUser(tx, tenant.id, user.id);
      expect(context.grantedCapabilities.size).toBe(0);
      return can(context, READ, { tenantId: tenant.id });
    });

    expect(decision).toEqual({ allow: false, reason: "capability_not_granted" });
  });
});
