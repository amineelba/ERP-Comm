import { describe, expect, it } from "vitest";
import { ResendEmailAdapter } from "@/shared/adapters/resend/resend-email-adapter";
import { BlobStorageAdapter } from "@/shared/adapters/blob/blob-storage-adapter";
import { DurableQueueAdapter } from "@/shared/adapters/queue/durable-queue-adapter";
import { PdfRenderAdapter } from "@/shared/adapters/pdf/pdf-render-adapter";

/**
 * Real adapters are intentionally unimplemented until their Phase 1/3 slot
 * (architecture.md §8.6, §11). These tests only pin the seam: constructing
 * the adapter and calling it must fail loudly, not silently no-op, so a
 * caller can never mistake a stub for a working integration.
 */
describe("unimplemented real adapters fail loudly", () => {
  it("ResendEmailAdapter.send rejects", async () => {
    const adapter = new ResendEmailAdapter();
    await expect(
      adapter.send({ to: ["a@b.com"], subject: "s", html: "h", idempotencyKey: "k" }),
    ).rejects.toThrow(/not wired yet/);
  });

  it("BlobStorageAdapter methods reject", async () => {
    const adapter = new BlobStorageAdapter();
    await expect(
      adapter.put({ key: "k", body: new Uint8Array(), contentType: "text/plain" }),
    ).rejects.toThrow(/not wired yet/);
    await expect(
      adapter.getSignedDownloadUrl("k", { expiresInSeconds: 60 }),
    ).rejects.toThrow(/not wired yet/);
    await expect(adapter.delete("k")).rejects.toThrow(/not wired yet/);
  });

  it("DurableQueueAdapter methods reject/throw", async () => {
    const adapter = new DurableQueueAdapter();
    await expect(
      adapter.enqueue("job.type", {
        tenantId: "t",
        correlationId: "c",
        idempotencyKey: "k",
        data: {},
      }),
    ).rejects.toThrow(/not wired yet/);
    expect(() => adapter.subscribe("job.type", async () => {})).toThrow(/not wired yet/);
  });

  it("PdfRenderAdapter.render rejects", async () => {
    const adapter = new PdfRenderAdapter();
    await expect(
      adapter.render({ templateKey: "invoice", templateVersion: "v1", data: {} }),
    ).rejects.toThrow(/not wired yet/);
  });
});
