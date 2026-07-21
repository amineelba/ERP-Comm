/**
 * Abstracts the durable job/queue layer (ADR-006, ADR-007). Cron only
 * enqueues; workers only consume. Every payload carries `tenantId`,
 * `correlationId`, and `idempotencyKey` (architecture.md §10.1) so a worker
 * can set tenant context before touching the DB and safely retry.
 */
export interface JobPayload<TData = unknown> {
  tenantId: string;
  correlationId: string;
  idempotencyKey: string;
  data: TData;
}

export type JobHandler<TData = unknown> = (payload: JobPayload<TData>) => Promise<void>;

export interface QueuePort {
  enqueue<TData>(jobType: string, payload: JobPayload<TData>): Promise<void>;
  subscribe<TData>(jobType: string, handler: JobHandler<TData>): void;
}
