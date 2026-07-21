import { and, eq } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { numberSeries } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";
import type { PeriodGranularity } from "@/shared/kernel/numbering-format";

export interface CreateNumberSeriesInput {
  tenantId: string;
  code: string;
  format: string;
  periodGranularity?: PeriodGranularity;
  gapless?: boolean;
}

export interface NumberSeries {
  id: string;
  tenantId: string;
  code: string;
  format: string;
  periodGranularity: string;
  gapless: boolean;
}

export class NumberSeriesRepository {
  async create(tx: Db, input: CreateNumberSeriesInput): Promise<NumberSeries> {
    const [row] = await tx
      .insert(numberSeries)
      .values({
        id: newId(),
        tenantId: input.tenantId,
        code: input.code,
        format: input.format,
        periodGranularity: input.periodGranularity ?? "year",
        gapless: input.gapless ?? false,
      })
      .returning();
    if (!row) throw new Error("Number series insert returned no row");
    return row;
  }

  async findByCode(tx: Db, tenantId: string, code: string): Promise<NumberSeries | null> {
    const [row] = await tx
      .select()
      .from(numberSeries)
      .where(and(eq(numberSeries.tenantId, tenantId), eq(numberSeries.code, code)));
    return row ?? null;
  }
}
