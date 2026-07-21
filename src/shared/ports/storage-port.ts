/**
 * Abstracts private object storage (Vercel Blob, S3-compatible, ...) so
 * domain/application code never imports a vendor SDK directly (ADR-007).
 * Downloads are always via signed, time-limited, logged URLs — never a
 * public object URL (architecture.md §13.4).
 */
export interface PutObjectInput {
  /** Must be prefixed `tenant/{tenantId}/...` by the caller (architecture.md §5.2). */
  key: string;
  body: Uint8Array;
  contentType: string;
}

export interface StoredObjectRef {
  key: string;
  contentHash: string;
}

export interface SignedUrlOptions {
  expiresInSeconds: number;
}

export interface StoragePort {
  put(input: PutObjectInput): Promise<StoredObjectRef>;
  getSignedDownloadUrl(key: string, options: SignedUrlOptions): Promise<string>;
  delete(key: string): Promise<void>;
}
