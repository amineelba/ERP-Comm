import type {
  PutObjectInput,
  SignedUrlOptions,
  StoragePort,
  StoredObjectRef,
} from "@/shared/ports/storage-port";

/**
 * Real `StoragePort` adapter for private object storage (Vercel Blob or an
 * S3-compatible bucket — vendor choice does not leak past this file, per
 * ADR-007). Wiring is Phase 1 scope (architecture.md §8.6); this stub only
 * fixes the seam.
 */
export class BlobStorageAdapter implements StoragePort {
  async put(_input: PutObjectInput): Promise<StoredObjectRef> {
    throw new Error(
      "BlobStorageAdapter is not wired yet — implemented in Phase 1 (architecture.md §8.6).",
    );
  }

  async getSignedDownloadUrl(_key: string, _options: SignedUrlOptions): Promise<string> {
    throw new Error(
      "BlobStorageAdapter is not wired yet — implemented in Phase 1 (architecture.md §8.6).",
    );
  }

  async delete(_key: string): Promise<void> {
    throw new Error(
      "BlobStorageAdapter is not wired yet — implemented in Phase 1 (architecture.md §8.6).",
    );
  }
}
