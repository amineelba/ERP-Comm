import { describe, expect, it } from "vitest";
import { withTenantTransaction } from "@/shared/db/tenant-context";
import { TenantsRepository } from "@/shared/db/repositories/tenants-repository";
import { ReferenceDataRepository } from "@/shared/db/repositories/reference-data-repository";
import { DocumentTemplatesRepository } from "@/shared/db/repositories/document-templates-repository";
import { seedReferenceData } from "@/shared/db/seed/reference-data";

describe("reference data + document template seed", () => {
  const tenants = new TenantsRepository();
  const referenceData = new ReferenceDataRepository();
  const templates = new DocumentTemplatesRepository();

  it("seeds tenant-extensible reference values a tenant can later add to", async () => {
    const tenant = await tenants.create({ legalName: `Ref Data Co ${Date.now()}` });

    await withTenantTransaction(tenant.id, (tx) => seedReferenceData(tx, tenant.id));

    const leadSources = await withTenantTransaction(tenant.id, (tx) =>
      referenceData.listValues(tx, tenant.id, "lead_source"),
    );
    expect(leadSources.map((v) => v.code)).toEqual([
      "referral",
      "website",
      "outbound",
      "event",
    ]);

    // Tenant-extensible: adding a custom value after seeding works.
    await withTenantTransaction(tenant.id, (tx) =>
      referenceData.addValue(tx, {
        tenantId: tenant.id,
        typeCode: "lead_source",
        code: "trade_show",
        label: "Trade Show",
        sortOrder: 4,
      }),
    );
    const afterCustomAdd = await withTenantTransaction(tenant.id, (tx) =>
      referenceData.listValues(tx, tenant.id, "lead_source"),
    );
    expect(afterCustomAdd.map((v) => v.code)).toContain("trade_show");
  });

  it("registers the document template registry entries", async () => {
    const tenant = await tenants.create({ legalName: `Ref Data Co 2 ${Date.now()}` });
    await withTenantTransaction(tenant.id, (tx) => seedReferenceData(tx, tenant.id));

    const quoteTemplate = await withTenantTransaction(tenant.id, (tx) =>
      templates.findActive(tx, tenant.id, "quote"),
    );
    const invoiceTemplate = await withTenantTransaction(tenant.id, (tx) =>
      templates.findActive(tx, tenant.id, "invoice"),
    );

    expect(quoteTemplate?.version).toBe("v1");
    expect(invoiceTemplate?.version).toBe("v1");
  });

  it("is idempotent — seeding twice does not error or duplicate values", async () => {
    const tenant = await tenants.create({ legalName: `Ref Data Co 3 ${Date.now()}` });
    await withTenantTransaction(tenant.id, (tx) => seedReferenceData(tx, tenant.id));
    await withTenantTransaction(tenant.id, (tx) => seedReferenceData(tx, tenant.id));

    const leadSources = await withTenantTransaction(tenant.id, (tx) =>
      referenceData.listValues(tx, tenant.id, "lead_source"),
    );
    expect(leadSources).toHaveLength(4);
  });
});
