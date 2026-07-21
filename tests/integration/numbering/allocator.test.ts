import { describe, expect, it } from "vitest";
import { withTenantTransaction } from "@/shared/db/tenant-context";
import { TenantsRepository } from "@/shared/db/repositories/tenants-repository";
import { NumberSeriesRepository } from "@/shared/db/repositories/number-series-repository";
import { allocateNumber } from "@/shared/db/numbering";

/**
 * Phase 1 exit criterion (build contract §8.4): N parallel allocations
 * against the same (tenant, series, period) yield no duplicates and,
 * for a gapless series, no gaps — proven under *real* concurrent contention
 * against Postgres, not simulated sequentially.
 */
describe("numbering allocator concurrency", () => {
  const tenants = new TenantsRepository();
  const series = new NumberSeriesRepository();

  it("allocates 1..N with no duplicates and no gaps under concurrency", async () => {
    const tenant = await tenants.create({ legalName: "Numbering Concurrency Co" });
    await withTenantTransaction(tenant.id, (tx) =>
      series.create(tx, {
        tenantId: tenant.id,
        code: "FAC",
        format: "{code}-{period}-{seq:6}",
        periodGranularity: "year",
        gapless: true,
      }),
    );

    const concurrency = 25;
    const documentDate = new Date("2026-07-21T00:00:00Z");

    const numbers = await Promise.all(
      Array.from({ length: concurrency }, () =>
        withTenantTransaction(tenant.id, (tx) =>
          allocateNumber(tx, tenant.id, "FAC", documentDate),
        ),
      ),
    );

    // No duplicates.
    expect(new Set(numbers).size).toBe(concurrency);

    // No gaps: the sequence portion of every allocated number is exactly
    // {1, ..., concurrency}.
    const sequences = numbers
      .map((n) => Number(n.match(/-(\d+)$/)?.[1]))
      .sort((a, b) => a - b);
    expect(sequences).toEqual(Array.from({ length: concurrency }, (_, i) => i + 1));

    // All formatted with the series' template.
    for (const n of numbers) {
      expect(n).toMatch(/^FAC-2026-\d{6}$/);
    }
  });

  it("keeps separate counters per period", async () => {
    const tenant = await tenants.create({ legalName: "Numbering Period Co" });
    await withTenantTransaction(tenant.id, (tx) =>
      series.create(tx, {
        tenantId: tenant.id,
        code: "QUOTE",
        format: "{code}-{period}-{seq:4}",
        periodGranularity: "year",
      }),
    );

    const number2025 = await withTenantTransaction(tenant.id, (tx) =>
      allocateNumber(tx, tenant.id, "QUOTE", new Date("2025-12-31T00:00:00Z")),
    );
    const number2026a = await withTenantTransaction(tenant.id, (tx) =>
      allocateNumber(tx, tenant.id, "QUOTE", new Date("2026-01-01T00:00:00Z")),
    );
    const number2026b = await withTenantTransaction(tenant.id, (tx) =>
      allocateNumber(tx, tenant.id, "QUOTE", new Date("2026-06-01T00:00:00Z")),
    );

    expect(number2025).toBe("QUOTE-2025-0001");
    expect(number2026a).toBe("QUOTE-2026-0001");
    expect(number2026b).toBe("QUOTE-2026-0002");
  });

  it("keeps separate counters per tenant", async () => {
    const tenantA = await tenants.create({ legalName: "Numbering Tenant A" });
    const tenantB = await tenants.create({ legalName: "Numbering Tenant B" });

    for (const tenant of [tenantA, tenantB]) {
      await withTenantTransaction(tenant.id, (tx) =>
        series.create(tx, {
          tenantId: tenant.id,
          code: "FAC",
          format: "{code}-{seq:3}",
        }),
      );
    }

    const numberA = await withTenantTransaction(tenantA.id, (tx) =>
      allocateNumber(tx, tenantA.id, "FAC"),
    );
    const numberB = await withTenantTransaction(tenantB.id, (tx) =>
      allocateNumber(tx, tenantB.id, "FAC"),
    );

    expect(numberA).toBe("FAC-001");
    expect(numberB).toBe("FAC-001");
  });

  it("rolling back the caller's transaction undoes the allocation (no number is spent without its document)", async () => {
    const tenant = await tenants.create({ legalName: "Numbering Rollback Co" });
    await withTenantTransaction(tenant.id, (tx) =>
      series.create(tx, { tenantId: tenant.id, code: "FAC", format: "{code}-{seq:3}" }),
    );

    await expect(
      withTenantTransaction(tenant.id, async (tx) => {
        await allocateNumber(tx, tenant.id, "FAC");
        throw new Error("simulated failure after allocation, before commit");
      }),
    ).rejects.toThrow(/simulated failure/);

    const firstRealNumber = await withTenantTransaction(tenant.id, (tx) =>
      allocateNumber(tx, tenant.id, "FAC"),
    );

    expect(firstRealNumber).toBe("FAC-001");
  });
});
