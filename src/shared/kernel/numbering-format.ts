export type PeriodGranularity = "year" | "month" | "none";

/** Formats the `period` component of a number_counters row from a document date. */
export function computePeriod(granularity: PeriodGranularity, date: Date): string {
  const year = date.getUTCFullYear();
  switch (granularity) {
    case "year":
      return String(year);
    case "month":
      return `${year}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    case "none":
      return "ALL";
  }
}

/**
 * Renders a document number from a `number_series.format` template, e.g.
 * `{code}-{period}-{seq:6}` + { code: 'FAC', period: '2026', seq: 123 } ->
 * `FAC-2026-000123` (architecture.md §8.4).
 */
export function renderNumberFormat(
  format: string,
  values: { code: string; period: string; seq: number },
): string {
  return format
    .replace(/\{code\}/g, values.code)
    .replace(/\{period\}/g, values.period)
    .replace(/\{seq:(\d+)\}/g, (_match, width: string) =>
      String(values.seq).padStart(Number(width), "0"),
    );
}
