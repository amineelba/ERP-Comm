import { and, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { users } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

export interface CreateUserInput {
  tenantId: string;
  email: string;
  passwordHash: string;
  fullName: string;
  status?: string;
  createdBy?: string;
}

export interface User {
  id: string;
  tenantId: string;
  email: string;
  passwordHash: string;
  fullName: string;
  status: string;
  totpSecretEncrypted: string | null;
  totpEnabled: boolean;
  version: number;
}

/**
 * Tenant-scoped repository (architecture.md §5.2, §8.1): every method takes
 * `tenantId` explicitly and includes it in the `WHERE` clause — the
 * application-layer enforcement half of defense-in-depth. RLS
 * (0002_enable_row_level_security.sql) is the independent second half; both
 * must hold, and the isolation test (tests/integration/tenancy/isolation.test.ts)
 * proves both, including paths that deliberately bypass this repository.
 */
export class UsersRepository {
  async create(tx: Db, input: CreateUserInput): Promise<User> {
    const [row] = await tx
      .insert(users)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        email: input.email,
        passwordHash: input.passwordHash,
        fullName: input.fullName,
        status: input.status ?? "invited",
        ...(input.createdBy !== undefined && {
          createdBy: input.createdBy,
          updatedBy: input.createdBy,
        }),
      })
      .returning();
    if (!row) throw new Error("User insert returned no row");
    return row;
  }

  async findById(tx: Db, tenantId: string, id: string): Promise<User | null> {
    const [row] = await tx
      .select()
      .from(users)
      .where(and(eq(users.tenantId, tenantId), eq(users.id, id)));
    return row ?? null;
  }

  async findByEmail(tx: Db, tenantId: string, email: string): Promise<User | null> {
    const [row] = await tx
      .select()
      .from(users)
      .where(and(eq(users.tenantId, tenantId), eq(users.email, email)));
    return row ?? null;
  }

  async list(tx: Db, tenantId: string): Promise<User[]> {
    return tx.select().from(users).where(eq(users.tenantId, tenantId));
  }

  async setPasswordHash(
    tx: Db,
    tenantId: string,
    id: string,
    passwordHash: string,
  ): Promise<void> {
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(and(eq(users.tenantId, tenantId), eq(users.id, id)));
  }

  async setStatus(tx: Db, tenantId: string, id: string, status: string): Promise<void> {
    await tx
      .update(users)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(users.tenantId, tenantId), eq(users.id, id)));
  }

  async setTotpSecret(
    tx: Db,
    tenantId: string,
    id: string,
    totpSecretEncrypted: string,
  ): Promise<void> {
    await tx
      .update(users)
      .set({ totpSecretEncrypted, updatedAt: new Date() })
      .where(and(eq(users.tenantId, tenantId), eq(users.id, id)));
  }

  async setTotpEnabled(
    tx: Db,
    tenantId: string,
    id: string,
    enabled: boolean,
  ): Promise<void> {
    await tx
      .update(users)
      .set({ totpEnabled: enabled, updatedAt: new Date() })
      .where(and(eq(users.tenantId, tenantId), eq(users.id, id)));
  }
}
