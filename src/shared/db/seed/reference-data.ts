import type { Db } from "@/shared/db/tenant-context";
import { ReferenceDataRepository } from "@/shared/db/repositories/reference-data-repository";
import { DocumentTemplatesRepository } from "@/shared/db/repositories/document-templates-repository";

/**
 * Seeds a new tenant's baseline tenant-extensible reference data
 * (architecture.md §9 "Core": reference data as tenant-extensible tables,
 * P9) and the document-template registry (§11) — a tenant can add its own
 * values/templates after, these are just the starting defaults.
 */
export async function seedReferenceData(tx: Db, tenantId: string): Promise<void> {
  const referenceData = new ReferenceDataRepository();
  const templates = new DocumentTemplatesRepository();

  await referenceData.createType(tx, {
    tenantId,
    code: "lead_source",
    label: "Lead source",
    isSystem: true,
  });
  for (const [code, label, sortOrder] of [
    ["referral", "Referral", 0],
    ["website", "Website", 1],
    ["outbound", "Outbound", 2],
    ["event", "Event", 3],
  ] as const) {
    await referenceData.addValue(tx, {
      tenantId,
      typeCode: "lead_source",
      code,
      label,
      sortOrder,
    });
  }

  await referenceData.createType(tx, {
    tenantId,
    code: "project_type",
    label: "Project type",
    isSystem: true,
  });
  for (const [code, label, sortOrder] of [
    ["campaign", "Campaign", 0],
    ["retainer", "Retainer", 1],
    ["one_off", "One-off", 2],
  ] as const) {
    await referenceData.addValue(tx, {
      tenantId,
      typeCode: "project_type",
      code,
      label,
      sortOrder,
    });
  }

  await templates.register(tx, { tenantId, templateKey: "quote", version: "v1" });
  await templates.register(tx, { tenantId, templateKey: "invoice", version: "v1" });
}
