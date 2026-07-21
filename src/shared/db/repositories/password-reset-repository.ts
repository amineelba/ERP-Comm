import { and, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { passwordResetTokens } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

export interface CreatePasswordResetTokenInput {
  tenantId: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface PasswordResetToken {
  id: string;
  tenantId: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export class PasswordResetRepository {
  async create(
    tx: Db,
    input: CreatePasswordResetTokenInput,
  ): Promise<PasswordResetToken> {
    const [row] = await tx
      .insert(passwordResetTokens)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      })
      .returning();
    if (!row) throw new Error("Password reset token insert returned no row");
    return row;
  }

  async findByTokenHash(
    tx: Db,
    tenantId: string,
    tokenHash: string,
  ): Promise<PasswordResetToken | null> {
    const [row] = await tx
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tenantId, tenantId),
          eq(passwordResetTokens.tokenHash, tokenHash),
        ),
      );
    return row ?? null;
  }

  async markUsed(tx: Db, tenantId: string, id: string): Promise<void> {
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(
        and(eq(passwordResetTokens.tenantId, tenantId), eq(passwordResetTokens.id, id)),
      );
  }
}
