import type { Db } from "@/shared/db/tenant-context";
import { RoleAssignmentsRepository } from "@/shared/db/repositories/roles-repository";
import { RolePermissionsRepository } from "@/shared/db/repositories/permissions-repository";
import type { PolicyContext } from "@/shared/policy/engine";

const roleAssignments = new RoleAssignmentsRepository();
const rolePermissions = new RolePermissionsRepository();

/** Resolves a real user's role assignments into the PolicyContext the pure engine evaluates. */
export async function loadPolicyContextForUser(
  tx: Db,
  tenantId: string,
  userId: string,
): Promise<PolicyContext> {
  const roleIds = await roleAssignments.listRoleIdsForUser(tx, tenantId, userId);
  const grantedCapabilities = await rolePermissions.listCapabilitiesForRoles(
    tx,
    tenantId,
    roleIds,
  );
  return { tenantId, userId, grantedCapabilities };
}
