/**
 * Drizzle schema root — every module's tables are re-exported from here so
 * `src/shared/db/client.ts` can build a single typed `db` instance.
 */
export * from "./schema/tenants";
export * from "./schema/users";
export * from "./schema/roles";
export * from "./schema/numbering";
export * from "./schema/audit";
export * from "./schema/auth";
export * from "./schema/reference-data";
