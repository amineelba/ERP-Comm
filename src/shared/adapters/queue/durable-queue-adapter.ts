import { PgBoss } from "pg-boss";
import type { JobHandler, JobPayload, QueuePort } from "@/shared/ports/queue-port";
import { loadEnv } from "@/shared/kernel/env";

/**
 * Real `QueuePort` adapter — pg-boss (ADR-006: "a Postgres-backed queue such
 * as pgboss" for zero extra infrastructure, consistent with ADR-007's
 * lock-in-bounding intent since we already run Postgres). Gives at-least-once
 * delivery, exponential-backoff retries, and a dead-letter queue for free.
 *
 * Connects via `DATABASE_ADMIN_URL`, not the app's restricted `erp_app` role:
 * pg-boss manages its own schema (DDL on first `start()`) in a dedicated
 * `pgboss` Postgres schema that is infrastructure, not tenant business data —
 * it has no relationship to the RLS model in src/shared/db/migrations, the
 * same reasoning that puts migrations on the admin connection
 * (src/shared/kernel/env.ts).
 *
 * Idempotency (golden rule §2.7) is the *handler's* responsibility using
 * `payload.idempotencyKey` — pg-boss doesn't know about business-level
 * idempotency, only job delivery. This mirrors how a real handler would
 * check an idempotency ledger before applying a side effect.
 */
export class DurableQueueAdapter implements QueuePort {
  private boss: PgBoss | undefined;
  private starting: Promise<PgBoss> | undefined;

  private async getBoss(): Promise<PgBoss> {
    if (this.boss) return this.boss;
    if (!this.starting) {
      const env = loadEnv();
      const boss = new PgBoss({
        connectionString: env.DATABASE_ADMIN_URL ?? env.DATABASE_URL,
        schema: "pgboss",
      });
      this.starting = boss.start().then(() => {
        this.boss = boss;
        return boss;
      });
    }
    return this.starting;
  }

  async enqueue<TData>(jobType: string, payload: JobPayload<TData>): Promise<void> {
    const boss = await this.getBoss();
    await boss.createQueue(jobType);
    await boss.send(jobType, payload as object, { retryLimit: 5, retryBackoff: true });
  }

  subscribe<TData>(jobType: string, handler: JobHandler<TData>): void {
    this.getBoss()
      .then((boss) =>
        boss.createQueue(jobType).then(() =>
          boss.work<TData>(jobType, async ([job]) => {
            if (!job) return;
            await handler(job.data as JobPayload<TData>);
          }),
        ),
      )
      .catch((error: unknown) => {
        // subscribe() has no async signature in the QueuePort interface —
        // a startup failure here is unrecoverable for this process, so
        // surface it loudly instead of swallowing it.
        console.error(`Failed to subscribe to queue '${jobType}':`, error);
        throw error;
      });
  }

  async stop(): Promise<void> {
    if (this.boss) {
      await this.boss.stop({ graceful: true, timeout: 5000 });
    }
  }
}
