/**
 * Generic contract every repository implements. The concrete tenant-scoped
 * Drizzle base repository (which injects `tenant_id` into every read/write
 * and proves cross-tenant isolation) is Phase 1 work — architecture.md §5.2,
 * §8.1. This interface exists now so application-layer code can be written
 * against a stable seam, and so the tenant-scope lint rule
 * (eslint-rules/no-raw-drizzle-outside-infrastructure.js) has a boundary to
 * enforce from day one.
 */
export interface TenantScoped {
  tenantId: string;
}

export interface Repository<T extends TenantScoped, Id = string> {
  findById(tenantId: string, id: Id): Promise<T | null>;
  create(entity: T): Promise<T>;
  update(tenantId: string, id: Id, patch: Partial<Omit<T, "tenantId">>): Promise<T>;
}
