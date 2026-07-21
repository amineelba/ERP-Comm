import { and, asc, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { referenceDataTypes, referenceDataValues } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";

export class ReferenceDataRepository {
  async createType(
    tx: Db,
    input: { tenantId: string; code: string; label: string; isSystem?: boolean },
  ): Promise<void> {
    await tx
      .insert(referenceDataTypes)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        code: input.code,
        label: input.label,
        isSystem: input.isSystem ?? false,
      })
      .onConflictDoNothing({
        target: [referenceDataTypes.tenantId, referenceDataTypes.code],
      });
  }

  async addValue(
    tx: Db,
    input: {
      tenantId: string;
      typeCode: string;
      code: string;
      label: string;
      sortOrder?: number;
    },
  ): Promise<void> {
    await tx
      .insert(referenceDataValues)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        typeCode: input.typeCode,
        code: input.code,
        label: input.label,
        sortOrder: input.sortOrder ?? 0,
      })
      .onConflictDoNothing({
        target: [
          referenceDataValues.tenantId,
          referenceDataValues.typeCode,
          referenceDataValues.code,
        ],
      });
  }

  async listValues(
    tx: Db,
    tenantId: string,
    typeCode: string,
  ): Promise<{ code: string; label: string }[]> {
    return tx
      .select({ code: referenceDataValues.code, label: referenceDataValues.label })
      .from(referenceDataValues)
      .where(
        and(
          eq(referenceDataValues.tenantId, tenantId),
          eq(referenceDataValues.typeCode, typeCode),
          eq(referenceDataValues.isActive, true),
        ),
      )
      .orderBy(asc(referenceDataValues.sortOrder));
  }
}
