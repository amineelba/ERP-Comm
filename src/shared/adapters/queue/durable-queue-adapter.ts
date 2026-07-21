import type { JobHandler, JobPayload, QueuePort } from "@/shared/ports/queue-port";

/**
 * Real `QueuePort` adapter for the durable job/queue layer (ADR-006).
 * Vendor (pgboss vs. Inngest vs. QStash) is intentionally left open here —
 * the architecture document poses it as a Phase 1 decision, not a Phase 0
 * one (architecture.md ADR-006; build contract §3). Whichever is chosen,
 * only this file changes; `QueuePort` and every caller stay the same.
 */
export class DurableQueueAdapter implements QueuePort {
  async enqueue<TData>(_jobType: string, _payload: JobPayload<TData>): Promise<void> {
    throw new Error(
      "DurableQueueAdapter is not wired yet — vendor decision + implementation land in Phase 1 (architecture.md ADR-006).",
    );
  }

  subscribe<TData>(_jobType: string, _handler: JobHandler<TData>): void {
    throw new Error(
      "DurableQueueAdapter is not wired yet — vendor decision + implementation land in Phase 1 (architecture.md ADR-006).",
    );
  }
}
