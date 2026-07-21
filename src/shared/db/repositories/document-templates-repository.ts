import { and, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { documentTemplates } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

/** Versioned, tenant-brandable PDF template registry (architecture.md §11). */
export class DocumentTemplatesRepository {
  async register(
    tx: Db,
    input: { tenantId: string; templateKey: string; version: string },
  ): Promise<void> {
    await tx
      .insert(documentTemplates)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        templateKey: input.templateKey,
        version: input.version,
      })
      .onConflictDoNothing({
        target: [
          documentTemplates.tenantId,
          documentTemplates.templateKey,
          documentTemplates.version,
        ],
      });
  }

  async findActive(tx: Db, tenantId: string, templateKey: string) {
    const [row] = await tx
      .select()
      .from(documentTemplates)
      .where(
        and(
          eq(documentTemplates.tenantId, tenantId),
          eq(documentTemplates.templateKey, templateKey),
          eq(documentTemplates.isActive, true),
        ),
      );
    return row ?? null;
  }
}
