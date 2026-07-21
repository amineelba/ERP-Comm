import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { permissions, rolePermissions } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

/**
 * The global permission catalog (docs/adr/0001) — not tenant-scoped, so
 * this repository takes `tx` only for transactional consistency with
 * whatever tenant-scoped inserts happen alongside it, not for isolation.
 */
export class PermissionsRepository {
  async upsert(tx: Db, input: { code: string; description: string }): Promise<void> {
    await tx
      .insert(permissions)
      .values({ code: input.code, description: input.description })
      .onConflictDoUpdate({
        target: permissions.code,
        set: { description: input.description },
      });
  }
}

export class RolePermissionsRepository {
  async grant(
    tx: Db,
    input: { tenantId: string; roleId: string; permissionCode: string },
  ): Promise<void> {
    await tx
      .insert(rolePermissions)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        roleId: input.roleId,
        permissionCode: input.permissionCode,
      })
      .onConflictDoNothing({
        target: [
          rolePermissions.tenantId,
          rolePermissions.roleId,
          rolePermissions.permissionCode,
        ],
      });
  }

  async listCapabilitiesForRoles(
    tx: Db,
    tenantId: string,
    roleIds: string[],
  ): Promise<Set<string>> {
    if (roleIds.length === 0) return new Set();
    const rows = await tx
      .select({ permissionCode: rolePermissions.permissionCode })
      .from(rolePermissions)
      .where(
        and(
          eq(rolePermissions.tenantId, tenantId),
          inArray(rolePermissions.roleId, roleIds),
        ),
      );
    return new Set(rows.map((r) => r.permissionCode));
  }
}
