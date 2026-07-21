import { describe, expect, it } from "vitest";
import {
  can,
  canViewField,
  redactDeniedFields,
  type PolicyAction,
  type PolicyContext,
} from "@/shared/policy/engine";
import { QUOTE_CAPABILITIES, STANDARD_ROLE_CODES } from "@/shared/db/seed/standard-roles";

const TENANT = "tenant-1";
const OTHER_TENANT = "tenant-2";
const USER = "user-1";

/**
 * Mirrors the grants seedStandardRolesAndPermissions writes to the DB
 * (src/shared/db/seed/standard-roles.ts) — kept in lockstep deliberately so
 * this pure-function matrix documents the exact same policy the integration
 * test (tests/integration/policy/policy-engine.test.ts) proves end-to-end
 * against real seeded data.
 */
const ROLE_GRANTS: Record<(typeof STANDARD_ROLE_CODES)[number], readonly string[]> = {
  direction: QUOTE_CAPABILITIES,
  sales: [
    "quote.read",
    "quote.create",
    "quote.update",
    "quote.export",
    "quote.download",
    "quote.status_change",
  ],
  pm: ["quote.read", "quote.download"],
  finance: ["quote.read", "quote.export", "quote.download"],
  quality: [],
  delivery: [],
  freelance: [],
  client: ["quote.read", "quote.download"],
};

function contextFor(role: (typeof STANDARD_ROLE_CODES)[number]): PolicyContext {
  return {
    tenantId: TENANT,
    userId: USER,
    grantedCapabilities: new Set(ROLE_GRANTS[role]),
  };
}

const ACTIONS: Record<string, PolicyAction> = {
  read: { capability: "quote.read", verb: "read", resourceType: "quote" },
  create: { capability: "quote.create", verb: "create", resourceType: "quote" },
  update: {
    capability: "quote.update",
    verb: "update",
    resourceType: "quote",
    allowedStatuses: ["draft", "internal_review"],
  },
  "soft-delete": {
    capability: "quote.soft_delete",
    verb: "soft-delete",
    resourceType: "quote",
    allowedStatuses: ["draft"],
  },
  export: { capability: "quote.export", verb: "export", resourceType: "quote" },
  download: { capability: "quote.download", verb: "download", resourceType: "quote" },
  "status-change": {
    capability: "quote.status_change",
    verb: "status-change",
    resourceType: "quote",
  },
};

const VERBS = Object.keys(ACTIONS);

describe("policy engine — full role x verb matrix", () => {
  const resource = { tenantId: TENANT, status: "draft" };

  for (const role of STANDARD_ROLE_CODES) {
    for (const verb of VERBS) {
      const expectAllowed = ROLE_GRANTS[role].includes(ACTIONS[verb]!.capability);

      it(`${role} x ${verb} -> ${expectAllowed ? "allow" : "deny"}`, () => {
        const decision = can(contextFor(role), ACTIONS[verb]!, resource);
        expect(decision.allow).toBe(expectAllowed);
        if (!decision.allow) {
          expect(decision.reason).toBe("capability_not_granted");
        }
      });
    }
  }
});

describe("policy engine — tenant isolation / IDOR", () => {
  it("denies access to a resource in a different tenant, even with full grants, before any other check", () => {
    const direction = contextFor("direction");
    const foreignResource = { tenantId: OTHER_TENANT, status: "draft" };

    const decision = can(direction, ACTIONS.read!, foreignResource);

    expect(decision).toEqual({ allow: false, reason: "tenant_mismatch" });
  });

  it("tenant mismatch is checked before capability, so it never leaks whether the capability exists", () => {
    // quality has zero quote capabilities AND is in the wrong tenant —
    // must report tenant_mismatch, not capability_not_granted, proving the
    // check order matches architecture.md §13.3.
    const quality = contextFor("quality");
    const decision = can(quality, ACTIONS.read!, { tenantId: OTHER_TENANT });
    expect(decision).toEqual({ allow: false, reason: "tenant_mismatch" });
  });
});

describe("policy engine — ABAC state guard", () => {
  it("allows update while the quote is in an editable state", () => {
    const sales = contextFor("sales");
    expect(can(sales, ACTIONS.update!, { tenantId: TENANT, status: "draft" }).allow).toBe(
      true,
    );
    expect(
      can(sales, ACTIONS.update!, { tenantId: TENANT, status: "internal_review" }).allow,
    ).toBe(true);
  });

  it("denies update once a quote has moved past the editable states (e.g. accepted)", () => {
    const sales = contextFor("sales");
    const decision = can(sales, ACTIONS.update!, {
      tenantId: TENANT,
      status: "accepted",
    });
    expect(decision).toEqual({ allow: false, reason: "state_not_allowed" });
  });

  it("soft-delete is only allowed in draft, even for direction", () => {
    const direction = contextFor("direction");
    expect(
      can(direction, ACTIONS["soft-delete"]!, { tenantId: TENANT, status: "draft" })
        .allow,
    ).toBe(true);
    expect(
      can(direction, ACTIONS["soft-delete"]!, { tenantId: TENANT, status: "sent" }).allow,
    ).toBe(false);
  });

  it("a status guard is not evaluated when the resource has no status at all", () => {
    const sales = contextFor("sales");
    // No `status` field on the resource (e.g. a summary/list projection) —
    // the state guard should not spuriously deny.
    expect(can(sales, ACTIONS.update!, { tenantId: TENANT }).allow).toBe(true);
  });
});

describe("policy engine — ABAC ownership (client portal)", () => {
  const portalRead: PolicyAction = { ...ACTIONS.read!, requiresOwnership: true };

  it("a client may read their own quote", () => {
    const client = contextFor("client");
    const ownQuote = { tenantId: TENANT, ownerId: USER };
    expect(can(client, portalRead, ownQuote)).toEqual({ allow: true });
  });

  it("a client may not read another client's quote, even with quote.read granted", () => {
    const client = contextFor("client");
    const someoneElsesQuote = { tenantId: TENANT, ownerId: "some-other-user" };
    expect(can(client, portalRead, someoneElsesQuote)).toEqual({
      allow: false,
      reason: "not_owner",
    });
  });
});

describe("policy engine — field-level visibility", () => {
  const clientFacingRead: PolicyAction = {
    capability: "quote.read",
    verb: "read",
    resourceType: "quote",
    deniedFields: ["marginPercent", "supplierCost", "internalNotes"],
  };

  it("canViewField hides fields the action denies", () => {
    expect(canViewField(clientFacingRead, "marginPercent")).toBe(false);
    expect(canViewField(clientFacingRead, "totalAmount")).toBe(true);
  });

  it("redactDeniedFields strips denied keys from a response object", () => {
    const fullQuote = {
      id: "q1",
      totalAmount: 10000,
      marginPercent: 42,
      supplierCost: 3000,
      internalNotes: "client is difficult",
    };

    const redacted = redactDeniedFields(clientFacingRead, fullQuote);

    expect(redacted).toEqual({ id: "q1", totalAmount: 10000 });
    expect(redacted).not.toHaveProperty("marginPercent");
    expect(redacted).not.toHaveProperty("supplierCost");
    expect(redacted).not.toHaveProperty("internalNotes");
  });

  it("an action with no deniedFields hides nothing", () => {
    const internalRead: PolicyAction = {
      capability: "quote.read",
      verb: "read",
      resourceType: "quote",
    };
    const data = { id: "q1", marginPercent: 42 };
    expect(redactDeniedFields(internalRead, data)).toEqual(data);
  });
});
