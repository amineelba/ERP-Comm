import { describe, expect, it } from "vitest";
import { InMemoryStorageAdapter } from "@/shared/adapters/in-memory/in-memory-storage-adapter";
import { InMemoryEmailAdapter } from "@/shared/adapters/in-memory/in-memory-email-adapter";
import { InMemoryQueueAdapter } from "@/shared/adapters/in-memory/in-memory-queue-adapter";
import { InMemoryPdfAdapter } from "@/shared/adapters/in-memory/in-memory-pdf-adapter";

describe("InMemoryStorageAdapter", () => {
  it("stores and returns a signed download URL for a known key", async () => {
    const storage = new InMemoryStorageAdapter();
    const body = new TextEncoder().encode("hello");

    const ref = await storage.put({
      key: "tenant/t1/doc.pdf",
      body,
      contentType: "application/pdf",
    });

    expect(ref.key).toBe("tenant/t1/doc.pdf");
    expect(ref.contentHash).toHaveLength(64);

    const url = await storage.getSignedDownloadUrl("tenant/t1/doc.pdf", {
      expiresInSeconds: 60,
    });
    expect(url).toContain("tenant/t1/doc.pdf");
  });

  it("rejects a signed URL request for an unknown key", async () => {
    const storage = new InMemoryStorageAdapter();
    await expect(
      storage.getSignedDownloadUrl("missing", { expiresInSeconds: 60 }),
    ).rejects.toThrow();
  });

  it("delete removes the object", async () => {
    const storage = new InMemoryStorageAdapter();
    await storage.put({ key: "k", body: new Uint8Array(), contentType: "text/plain" });
    await storage.delete("k");
    expect(storage.peek("k")).toBeUndefined();
  });
});

describe("InMemoryEmailAdapter", () => {
  it("records sent messages", async () => {
    const email = new InMemoryEmailAdapter();
    await email.send({
      to: ["a@example.com"],
      subject: "Hi",
      html: "<p>Hi</p>",
      idempotencyKey: "key-1",
    });

    expect(email.getSent()).toHaveLength(1);
  });

  it("is idempotent: a repeated idempotencyKey is a no-op", async () => {
    const email = new InMemoryEmailAdapter();
    const message = {
      to: ["a@example.com"],
      subject: "Hi",
      html: "<p>Hi</p>",
      idempotencyKey: "same-key",
    };

    await email.send(message);
    await email.send({ ...message, subject: "Different subject" });

    expect(email.getSent()).toHaveLength(1);
    expect(email.getSent()[0]?.subject).toBe("Hi");
  });
});

describe("InMemoryQueueAdapter", () => {
  it("delivers an enqueued job to its subscribed handler", async () => {
    const queue = new InMemoryQueueAdapter();
    const received: unknown[] = [];
    queue.subscribe("email.send", async (payload) => {
      received.push(payload.data);
    });

    await queue.enqueue("email.send", {
      tenantId: "t1",
      correlationId: "c1",
      idempotencyKey: "job-1",
      data: { to: "a@example.com" },
    });

    expect(received).toEqual([{ to: "a@example.com" }]);
    expect(queue.enqueued).toHaveLength(1);
  });

  it("does not re-deliver a job with a repeated idempotencyKey", async () => {
    const queue = new InMemoryQueueAdapter();
    let deliveries = 0;
    queue.subscribe("pdf.render", async () => {
      deliveries += 1;
    });

    const payload = {
      tenantId: "t1",
      correlationId: "c1",
      idempotencyKey: "dup-key",
      data: {},
    };
    await queue.enqueue("pdf.render", payload);
    await queue.enqueue("pdf.render", payload);

    expect(deliveries).toBe(1);
    expect(queue.enqueued).toHaveLength(2);
  });
});

describe("InMemoryPdfAdapter", () => {
  it("returns a deterministic fake buffer and records the render call", async () => {
    const pdf = new InMemoryPdfAdapter();
    const bytes = await pdf.render({
      templateKey: "invoice",
      templateVersion: "v1",
      data: { total: 100 },
    });

    expect(new TextDecoder().decode(bytes)).toBe("FAKE-PDF:invoice@v1");
    expect(pdf.rendered).toHaveLength(1);
  });
});
