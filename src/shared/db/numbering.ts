import { sql } from "drizzle-orm";
import type { Db } from "@/shared/db/tenant-context";
import { numberCounters } from "@/shared/db/schema";
import { newId } from "@/shared/kernel/id";
import {
  computePeriod,
  renderNumberFormat,
  type PeriodGranularity,
} from "@/shared/kernel/numbering-format";
import { NumberSeriesRepository } from "@/shared/db/repositories/number-series-repository";

const numberSeriesRepository = new NumberSeriesRepository();

/**
 * Allocates the next document number for (tenantId, seriesCode), formatted
 * per the series' template — e.g. `FAC-2026-000123` (architecture.md §8.4).
 *
 * Must be called with the *same* `tx` the calling document's INSERT commits
 * with (golden rule §2.11) — never allocate optimistically outside a
 * transaction. `INSERT ... ON CONFLICT DO UPDATE` gives the required
 * row-locked, serialized increment in one round trip: two concurrent
 * allocators targeting the same (tenant, series, period) row block on each
 * other until one transaction commits or rolls back. Because the increment
 * shares the caller's transaction, a rollback anywhere else in that
 * transaction undoes the increment too — a number is never "spent" unless
 * its document actually commits, which is what keeps a gapless series
 * gapless without any special rollback bookkeeping.
 */
export async function allocateNumber(
  tx: Db,
  tenantId: string,
  seriesCode: string,
  documentDate: Date = new Date(),
): Promise<string> {
  const series = await numberSeriesRepository.findByCode(tx, tenantId, seriesCode);
  if (!series) {
    throw new Error(`Unknown number series '${seriesCode}' for tenant ${tenantId}`);
  }

  const period = computePeriod(
    series.periodGranularity as PeriodGranularity,
    documentDate,
  );

  const [counter] = await tx
    .insert(numberCounters)
    .values({
      id: newId(),
      tenantId,
      seriesCode,
      period,
      lastValue: 1,
    })
    .onConflictDoUpdate({
      target: [numberCounters.tenantId, numberCounters.seriesCode, numberCounters.period],
      set: { lastValue: sql`${numberCounters.lastValue} + 1` },
    })
    .returning();

  if (!counter) throw new Error("Number counter upsert returned no row");

  return renderNumberFormat(series.format, {
    code: series.code,
    period,
    seq: counter.lastValue,
  });
}
