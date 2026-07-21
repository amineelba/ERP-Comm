import { eq } from "drizzle-orm";
import { db } from "@/shared/db/client";
import { tenants } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

export interface CreateTenantInput {
  legalName: string;
  defaultCurrency?: string;
  timezone?: string;
}

export interface Tenant {
  id: string;
  legalName: string;
  status: string;
  plan: string;
  defaultCurrency: string;
  timezone: string;
}

/**
 * The only repository not tenant-scoped — it operates on the tenant
 * boundary root itself. Callers must be a `PlatformAdmin` capability
 * (architecture.md §5.4); that check happens in the application layer, not
 * here.
 */
export class TenantsRepository {
  async create(input: CreateTenantInput): Promise<Tenant> {
    const [row] = await db
      .insert(tenants)
      .values({
        id: newId(),
        legalName: input.legalName,
        defaultCurrency: input.defaultCurrency ?? "MAD",
        timezone: input.timezone ?? "Africa/Casablanca",
      })
      .returning();
    if (!row) throw new Error("Tenant insert returned no row");
    return row;
  }

  async findById(id: string): Promise<Tenant | null> {
    const [row] = await db.select().from(tenants).where(eq(tenants.id, id));
    return row ?? null;
  }
}
