/**
 * RBAC+ABAC policy engine (architecture.md §13.3, ADR-008):
 *
 *   can(user, action, resource) =
 *       role_grants(user.role, action.capability)
 *    && resource.tenant_id == user.tenant_id
 *    && ownership_or_membership(user, resource)
 *    && state_allows(resource.status, action)
 *    && field_visibility(user.role, resource.sensitive_fields)
 *
 * Pure and framework-free by design (ADR-007, golden rule §2.9) — it takes
 * already-resolved capability grants, not a DB handle, so the same function
 * evaluated in a route handler and in this file's tests behaves identically.
 * `loadPolicyContextForUser` (src/shared/db/policy-context.ts) is the DB-facing
 * half that resolves a real user into a `PolicyContext`.
 */
export type ActionVerb =
  "read" | "create" | "update" | "soft-delete" | "export" | "download" | "status-change";

export interface PolicyContext {
  tenantId: string;
  userId: string;
  /** Union of permission codes granted across every role the user holds in this tenant. */
  grantedCapabilities: ReadonlySet<string>;
}

export interface PolicyResource {
  tenantId: string;
  ownerId?: string | null;
  status?: string | null;
}

export interface PolicyAction {
  capability: string;
  verb: ActionVerb;
  resourceType: string;
  /** ABAC ownership check — the resource's `ownerId` must equal `context.userId`. */
  requiresOwnership?: boolean;
  /** ABAC state guard — undefined means the action is allowed in any state. */
  allowedStatuses?: readonly string[];
  /** Field-level visibility (ABAC) — fields this action must never expose. */
  deniedFields?: readonly string[];
}

export type PolicyDenialReason =
  "tenant_mismatch" | "capability_not_granted" | "not_owner" | "state_not_allowed";

export type PolicyDecision =
  { allow: true } | { allow: false; reason: PolicyDenialReason };

export function can(
  context: PolicyContext,
  action: PolicyAction,
  resource: PolicyResource,
): PolicyDecision {
  // Server-authoritative tenant match (golden rule §2.2) — checked before
  // capability, so a cross-tenant request never even learns whether the
  // capability would otherwise have been granted.
  if (resource.tenantId !== context.tenantId) {
    return { allow: false, reason: "tenant_mismatch" };
  }

  if (!context.grantedCapabilities.has(action.capability)) {
    return { allow: false, reason: "capability_not_granted" };
  }

  if (action.requiresOwnership && resource.ownerId !== context.userId) {
    return { allow: false, reason: "not_owner" };
  }

  if (
    action.allowedStatuses !== undefined &&
    resource.status !== undefined &&
    resource.status !== null &&
    !action.allowedStatuses.includes(resource.status)
  ) {
    return { allow: false, reason: "state_not_allowed" };
  }

  return { allow: true };
}

/** Field-level visibility half of the formula — a field is hidden if the action denies it. */
export function canViewField(
  action: Pick<PolicyAction, "deniedFields">,
  fieldName: string,
): boolean {
  return !(action.deniedFields ?? []).includes(fieldName);
}

/** Applies canViewField across a whole object, omitting denied keys — for building a response DTO. */
export function redactDeniedFields<T extends Record<string, unknown>>(
  action: Pick<PolicyAction, "deniedFields">,
  data: T,
): Partial<T> {
  const denied = new Set(action.deniedFields ?? []);
  const result: Partial<T> = {};
  for (const key of Object.keys(data) as (keyof T)[]) {
    if (!denied.has(key as string)) {
      result[key] = data[key];
    }
  }
  return result;
}
