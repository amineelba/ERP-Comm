import { describe, expect, it } from "vitest";
import { ResendEmailAdapter } from "@/shared/adapters/resend/resend-email-adapter";
import { BlobStorageAdapter } from "@/shared/adapters/blob/blob-storage-adapter";
import { PdfRenderAdapter } from "@/shared/adapters/pdf/pdf-render-adapter";

/**
 * Resend/Blob/PDF are intentionally unimplemented until real vendor
 * credentials exist (Resend, blob storage) or their Phase 3 slot (PDF,
 * architecture.md §11) — see the Phase 1 report's open items. These tests
 * only pin the seam: constructing the adapter and calling it must fail
 * loudly, not silently no-op, so a caller can never mistake a stub for a
 * working integration. DurableQueueAdapter is no longer a stub — it's a
 * real pg-boss adapter (docs/adr/0002), exercised end-to-end in
 * tests/integration/queue/pgboss-adapter.test.ts.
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

  it("PdfRenderAdapter.render rejects", async () => {
    const adapter = new PdfRenderAdapter();
    await expect(
      adapter.render({ templateKey: "invoice", templateVersion: "v1", data: {} }),
    ).rejects.toThrow(/not wired yet/);
  });
});
