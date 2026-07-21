import { createHash } from "node:crypto";
import type {
  PutObjectInput,
  SignedUrlOptions,
  StoragePort,
  StoredObjectRef,
} from "@/shared/ports/storage-port";

/** In-memory `StoragePort` fake for unit/integration tests — never used in production. */
export class InMemoryStorageAdapter implements StoragePort {
  private readonly objects = new Map<string, PutObjectInput>();

  async put(input: PutObjectInput): Promise<StoredObjectRef> {
    this.objects.set(input.key, input);
    const contentHash = createHash("sha256").update(input.body).digest("hex");
    return { key: input.key, contentHash };
  }

  async getSignedDownloadUrl(key: string, options: SignedUrlOptions): Promise<string> {
    if (!this.objects.has(key)) {
      throw new Error(`No such object: ${key}`);
    }
    const expiresAt = Date.now() + options.expiresInSeconds * 1000;
    return `memory://${key}?expires=${expiresAt}`;
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }

  /** Test helper: inspect what was stored without going through a signed URL. */
  peek(key: string): PutObjectInput | undefined {
    return this.objects.get(key);
  }
}
