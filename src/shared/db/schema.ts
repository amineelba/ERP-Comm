/**
 * Drizzle schema root. Empty in Phase 0 by design — the tenant, user, and
 * role tables land in Phase 1 (architecture.md §8.1, §8.2), each declared
 * with a non-null `tenant_id` and composite tenant-first indexes from the
 * start (§5.2). Every module adds its tables here (or in a module-owned
 * schema file re-exported from this module) as it ships.
 */
export {};
