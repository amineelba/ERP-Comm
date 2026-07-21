import { and, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { roleAssignments, roles } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

export interface CreateRoleInput {
  tenantId: string;
  code: string;
  name: string;
  isSystem?: boolean;
}

export interface Role {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  isSystem: boolean;
}

export class RolesRepository {
  async create(tx: Db, input: CreateRoleInput): Promise<Role> {
    const [row] = await tx
      .insert(roles)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        code: input.code,
        name: input.name,
        isSystem: input.isSystem ?? false,
      })
      .returning();
    if (!row) throw new Error("Role insert returned no row");
    return row;
  }

  async findByCode(tx: Db, tenantId: string, code: string): Promise<Role | null> {
    const [row] = await tx
      .select()
      .from(roles)
      .where(and(eq(roles.tenantId, tenantId), eq(roles.code, code)));
    return row ?? null;
  }

  async list(tx: Db, tenantId: string): Promise<Role[]> {
    return tx.select().from(roles).where(eq(roles.tenantId, tenantId));
  }
}

export interface RoleAssignment {
  id: string;
  tenantId: string;
  userId: string;
  roleId: string;
}

export class RoleAssignmentsRepository {
  async assign(
    tx: Db,
    input: { tenantId: string; userId: string; roleId: string; createdBy?: string },
  ): Promise<RoleAssignment> {
    const [row] = await tx
      .insert(roleAssignments)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        userId: input.userId,
        roleId: input.roleId,
        ...(input.createdBy !== undefined && { createdBy: input.createdBy }),
      })
      .onConflictDoNothing({
        target: [
          roleAssignments.tenantId,
          roleAssignments.userId,
          roleAssignments.roleId,
        ],
      })
      .returning();
    if (row) return row;

    // Already assigned — return the existing row instead of erroring, so
    // assigning the same role twice is a safe no-op.
    const [existing] = await tx
      .select()
      .from(roleAssignments)
      .where(
        and(
          eq(roleAssignments.tenantId, input.tenantId),
          eq(roleAssignments.userId, input.userId),
          eq(roleAssignments.roleId, input.roleId),
        ),
      );
    if (!existing) throw new Error("Role assignment upsert returned no row");
    return existing;
  }

  async listRoleCodesForUser(
    tx: Db,
    tenantId: string,
    userId: string,
  ): Promise<string[]> {
    const rows = await tx
      .select({ code: roles.code })
      .from(roleAssignments)
      .innerJoin(roles, eq(roles.id, roleAssignments.roleId))
      .where(
        and(eq(roleAssignments.tenantId, tenantId), eq(roleAssignments.userId, userId)),
      );
    return rows.map((r) => r.code);
  }

  async listRoleIdsForUser(tx: Db, tenantId: string, userId: string): Promise<string[]> {
    const rows = await tx
      .select({ roleId: roleAssignments.roleId })
      .from(roleAssignments)
      .where(
        and(eq(roleAssignments.tenantId, tenantId), eq(roleAssignments.userId, userId)),
      );
    return rows.map((r) => r.roleId);
  }
}
