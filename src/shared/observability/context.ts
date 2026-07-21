import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

/**
 * Request/job-scoped context, threaded implicitly via AsyncLocalStorage so the
 * logger (and, from Phase 1 onward, the tenant-scoped repository base) can
 * pick up `correlationId`/`tenantId` without passing them through every call
 * site. Set once at the API boundary (route handler) or at the top of a
 * worker's job handler — see architecture.md §5.3 and §16.
 */
export interface RequestContext {
  correlationId: string;
  tenantId?: string;
  userId?: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithContext<T>(
  context: Partial<RequestContext>,
  fn: () => T,
): T {
  const merged: RequestContext = {
    correlationId: context.correlationId ?? randomUUID(),
    ...(context.tenantId !== undefined && { tenantId: context.tenantId }),
    ...(context.userId !== undefined && { userId: context.userId }),
  };
  return storage.run(merged, fn);
}

export function getContext(): RequestContext | undefined {
  return storage.getStore();
}

export function getCorrelationId(): string | undefined {
  return storage.getStore()?.correlationId;
}
