import type { Db } from "@/shared/db/tenant-context";
import { RolesRepository, type Role } from "@/shared/db/repositories/roles-repository";
import {
  PermissionsRepository,
  RolePermissionsRepository,
} from "@/shared/db/repositories/permissions-repository";

/**
 * Standard tenant-extensible role set (build contract §2.12, P9) — seeded
 * per tenant as system roles (`isSystem: true`) so every tenant starts with
 * the same baseline, extensible after. Named per architecture.md §2.2
 * ("Direction, Sales, PM, Finance, Quality, Delivery") plus the two portal
 * actors (`freelance`, `client`, §2.2/§9). `platform_admin` is deliberately
 * NOT one of these — it's a cross-tenant capability on a separate
 * administrative surface (§5.4), not a role a tenant owns.
 */
export const STANDARD_ROLE_CODES = [
  "direction",
  "sales",
  "pm",
  "finance",
  "quality",
  "delivery",
  "freelance",
  "client",
] as const;
export type StandardRoleCode = (typeof STANDARD_ROLE_CODES)[number];

const ROLE_NAMES: Record<StandardRoleCode, string> = {
  direction: "Direction",
  sales: "Sales",
  pm: "Project Manager",
  finance: "Finance",
  quality: "Quality",
  delivery: "Delivery",
  freelance: "Freelance",
  client: "Client",
};

/**
 * Representative capability set for a "quote" resource — Sales & Contracts
 * doesn't exist as a module until Phase 2, but the policy engine (§8.3)
 * needs a concrete capability domain to seed and test against now.
 */
export const QUOTE_CAPABILITIES = [
  "quote.read",
  "quote.create",
  "quote.update",
  "quote.soft_delete",
  "quote.export",
  "quote.download",
  "quote.status_change",
] as const;

const QUOTE_GRANTS: Record<StandardRoleCode, readonly string[]> = {
  direction: QUOTE_CAPABILITIES,
  sales: [
    "quote.read",
    "quote.create",
    "quote.update",
    "quote.export",
    "quote.download",
    "quote.status_change",
  ],
  pm: ["quote.read", "quote.download"],
  finance: ["quote.read", "quote.export", "quote.download"],
  quality: [],
  delivery: [],
  freelance: [],
  client: ["quote.read", "quote.download"],
};

export async function seedStandardRolesAndPermissions(
  tx: Db,
  tenantId: string,
): Promise<Record<StandardRoleCode, Role>> {
  const permissionsRepo = new PermissionsRepository();
  const rolePermissionsRepo = new RolePermissionsRepository();
  const rolesRepo = new RolesRepository();

  for (const code of QUOTE_CAPABILITIES) {
    await permissionsRepo.upsert(tx, { code, description: `Quote capability: ${code}` });
  }

  const createdRoles = {} as Record<StandardRoleCode, Role>;
  for (const code of STANDARD_ROLE_CODES) {
    const role = await rolesRepo.create(tx, {
      tenantId,
      code,
      name: ROLE_NAMES[code],
      isSystem: true,
    });
    createdRoles[code] = role;
    for (const capability of QUOTE_GRANTS[code]) {
      await rolePermissionsRepo.grant(tx, {
        tenantId,
        roleId: role.id,
        permissionCode: capability,
      });
    }
  }
  return createdRoles;
}
