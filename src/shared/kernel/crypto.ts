import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Application-level encryption for the most sensitive fields (architecture.md
 * §13.4) — currently: TOTP secrets at rest. AES-256-GCM; output packs
 * `iv || authTag || ciphertext` into one base64 blob so the column stays a
 * single opaque string.
 */
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;

export function encryptField(plaintext: string, keyBase64: string): string {
  const key = Buffer.from(keyBase64, "base64");
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]).toString("base64");
}

export function decryptField(packedBase64: string, keyBase64: string): string {
  const key = Buffer.from(keyBase64, "base64");
  const packed = Buffer.from(packedBase64, "base64");
  const iv = packed.subarray(0, IV_LENGTH_BYTES);
  const authTag = packed.subarray(
    IV_LENGTH_BYTES,
    IV_LENGTH_BYTES + AUTH_TAG_LENGTH_BYTES,
  );
  const ciphertext = packed.subarray(IV_LENGTH_BYTES + AUTH_TAG_LENGTH_BYTES);
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

/** Generates a fresh base64-encoded 32-byte key — for local setup/tests, not runtime use. */
export function generateEncryptionKey(): string {
  return randomBytes(32).toString("base64");
}
