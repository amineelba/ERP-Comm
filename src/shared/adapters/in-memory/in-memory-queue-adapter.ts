import type { JobHandler, JobPayload, QueuePort } from "@/shared/ports/queue-port";

/**
 * In-memory `QueuePort` fake for tests. Delivers synchronously and
 * deduplicates by `idempotencyKey` per job type, mirroring the at-least-once
 * + idempotency contract real adapters must uphold (architecture.md §10.1).
 */
export class InMemoryQueueAdapter implements QueuePort {
  private readonly handlers = new Map<string, JobHandler<never>>();
  private readonly seenIdempotencyKeys = new Map<string, Set<string>>();
  readonly enqueued: { jobType: string; payload: JobPayload }[] = [];

  async enqueue<TData>(jobType: string, payload: JobPayload<TData>): Promise<void> {
    this.enqueued.push({ jobType, payload: payload as JobPayload });

    const seen = this.seenIdempotencyKeys.get(jobType) ?? new Set<string>();
    if (seen.has(payload.idempotencyKey)) return;
    seen.add(payload.idempotencyKey);
    this.seenIdempotencyKeys.set(jobType, seen);

    const handler = this.handlers.get(jobType);
    if (handler) {
      await handler(payload as JobPayload<never>);
    }
  }

  subscribe<TData>(jobType: string, handler: JobHandler<TData>): void {
    this.handlers.set(jobType, handler as JobHandler<never>);
  }
}
