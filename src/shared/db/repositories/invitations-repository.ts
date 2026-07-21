import { and, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { invitations } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

export interface CreateInvitationInput {
  tenantId: string;
  email: string;
  roleId: string;
  tokenHash: string;
  expiresAt: Date;
  createdBy?: string;
}

export interface Invitation {
  id: string;
  tenantId: string;
  email: string;
  roleId: string;
  tokenHash: string;
  status: string;
  expiresAt: Date;
}

export class InvitationsRepository {
  async create(tx: Db, input: CreateInvitationInput): Promise<Invitation> {
    const [row] = await tx
      .insert(invitations)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        email: input.email,
        roleId: input.roleId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        ...(input.createdBy !== undefined && { createdBy: input.createdBy }),
      })
      .returning();
    if (!row) throw new Error("Invitation insert returned no row");
    return row;
  }

  async findByTokenHash(
    tx: Db,
    tenantId: string,
    tokenHash: string,
  ): Promise<Invitation | null> {
    const [row] = await tx
      .select()
      .from(invitations)
      .where(
        and(eq(invitations.tenantId, tenantId), eq(invitations.tokenHash, tokenHash)),
      );
    return row ?? null;
  }

  async markAccepted(tx: Db, tenantId: string, id: string): Promise<void> {
    await tx
      .update(invitations)
      .set({ status: "accepted", acceptedAt: new Date() })
      .where(and(eq(invitations.tenantId, tenantId), eq(invitations.id, id)));
  }
}
