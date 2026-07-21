import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { DurableQueueAdapter } from "@/shared/adapters/queue/durable-queue-adapter";

/**
 * Real end-to-end smoke test for the QueuePort (architecture.md §8.6):
 * exercises the actual pg-boss adapter against a real Postgres instance —
 * enqueue -> a real worker fetch loop -> handler invocation — not the
 * in-memory fake. Slower than the rest of the suite (pg-boss polls on an
 * interval), hence the longer timeout.
 */
describe("DurableQueueAdapter (pg-boss)", () => {
  const adapter = new DurableQueueAdapter();

  afterAll(async () => {
    await adapter.stop();
  });

  it("delivers an enqueued job to a real subscribed worker", async () => {
    const jobType = `test.smoke.${randomUUID()}`;
    const received: unknown[] = [];

    adapter.subscribe(jobType, async (payload) => {
      received.push(payload.data);
    });

    await adapter.enqueue(jobType, {
      tenantId: "tenant-smoke",
      correlationId: randomUUID(),
      idempotencyKey: randomUUID(),
      data: { hello: "world" },
    });

    await waitForCondition(() => received.length > 0, 10_000);

    expect(received).toEqual([{ hello: "world" }]);
  }, 15_000);
});

async function waitForCondition(
  condition: () => boolean,
  timeoutMs: number,
): Promise<void> {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`Condition not met within ${timeoutMs}ms`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
