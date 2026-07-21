import { and, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { sessions } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

export interface CreateSessionInput {
  tenantId: string;
  userId: string;
  sessionTokenHash: string;
  expiresAt: Date;
}

export interface Session {
  id: string;
  tenantId: string;
  userId: string;
  sessionToken: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

/** Session lookup/revocation for Auth.js's database session strategy (architecture.md §13.2). */
export class SessionsRepository {
  async create(tx: Db, input: CreateSessionInput): Promise<Session> {
    const [row] = await tx
      .insert(sessions)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        userId: input.userId,
        sessionToken: input.sessionTokenHash,
        expiresAt: input.expiresAt,
      })
      .returning();
    if (!row) throw new Error("Session insert returned no row");
    return row;
  }

  async findByTokenHash(
    tx: Db,
    tenantId: string,
    sessionTokenHash: string,
  ): Promise<Session | null> {
    const [row] = await tx
      .select()
      .from(sessions)
      .where(
        and(eq(sessions.tenantId, tenantId), eq(sessions.sessionToken, sessionTokenHash)),
      );
    return row ?? null;
  }

  async revoke(tx: Db, tenantId: string, id: string): Promise<void> {
    await tx
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.tenantId, tenantId), eq(sessions.id, id)));
  }

  /** Invalidates every active session for a user — e.g. on password change (architecture.md §13.2). */
  async revokeAllForUser(tx: Db, tenantId: string, userId: string): Promise<void> {
    await tx
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.tenantId, tenantId), eq(sessions.userId, userId)));
  }
}

export function isSessionActive(
  session: Pick<Session, "expiresAt" | "revokedAt">,
): boolean {
  return session.revokedAt === null && session.expiresAt.getTime() > Date.now();
}
