/**
 * Deterministic JSON serialization: object keys are sorted recursively.
 * Needed because Postgres `jsonb` does not preserve key order or
 * whitespace — re-reading a stored value and re-serializing it with plain
 * `JSON.stringify` can produce a different string than the original write,
 * which would break hash-chain verification (src/shared/kernel/audit-chain.ts)
 * for reasons that have nothing to do with tampering.
 */
export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortKeysDeep(value));
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}
