/**
 * Seed of the "tenant-scope lint rule" required by architecture.md §5.2 and
 * the build contract §5: a CI gate that fails any DB access which bypasses
 * the tenant-scoped repository layer.
 *
 * Phase 0 can only enforce the *shape* of the boundary (raw Drizzle/pg
 * clients may only be imported from infrastructure code), because the
 * tenant-scoped base repository itself doesn't exist until Phase 1 (§8.1).
 * Once it lands, this rule must grow a second check: flag any repository
 * method / query builder call that never references `tenant_id`.
 */

const ALLOWED_PATH_SEGMENTS = [
  "/src/shared/db/",
  "/src/shared/adapters/",
  "/infrastructure/",
  // Tests that verify the DB layer itself (migrations, RLS, tenant
  // isolation) legitimately need a raw client — everything else must go
  // through a repository, same as production code.
  "/tests/integration/db/",
  "/tests/integration/tenancy/",
  "/tests/integration/audit/",
];

const RESTRICTED_SOURCES = new Set(["pg"]);
const RESTRICTED_PREFIXES = ["drizzle-orm"];

function isRestrictedSource(source) {
  if (RESTRICTED_SOURCES.has(source)) return true;
  return RESTRICTED_PREFIXES.some(
    (prefix) => source === prefix || source.startsWith(`${prefix}/`),
  );
}

function isAllowedFile(filename) {
  const normalized = filename.replace(/\\/g, "/");
  if (normalized.includes("drizzle.config.")) return true;
  return ALLOWED_PATH_SEGMENTS.some((segment) => normalized.includes(segment));
}

/** @type {import('eslint').Rule.RuleModule} */
const noRawDrizzleOutsideInfrastructure = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow importing drizzle-orm/pg outside src/shared/db, src/shared/adapters, or a module's infrastructure/ folder — domain and application code must go through tenant-scoped repositories and ports (architecture.md §5.2, ADR-007).",
    },
    schema: [],
    messages: {
      noRawDrizzle:
        "Do not import '{{source}}' directly. Data access must go through a tenant-scoped repository in an infrastructure/ folder (see docs/architecture.md §5.2, §7.1).",
    },
  },
  create(context) {
    const filename = context.filename ?? context.getFilename();
    if (isAllowedFile(filename)) {
      return {};
    }

    return {
      ImportDeclaration(node) {
        const source = node.source.value;
        if (typeof source === "string" && isRestrictedSource(source)) {
          context.report({ node, messageId: "noRawDrizzle", data: { source } });
        }
      },
      CallExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "require" &&
          node.arguments[0]?.type === "Literal" &&
          typeof node.arguments[0].value === "string" &&
          isRestrictedSource(node.arguments[0].value)
        ) {
          context.report({
            node,
            messageId: "noRawDrizzle",
            data: { source: node.arguments[0].value },
          });
        }
      },
    };
  },
};

export default noRawDrizzleOutsideInfrastructure;
