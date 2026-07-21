import { createHash, randomBytes } from "node:crypto";

/**
 * Invitation and password-reset tokens: a high-entropy random value is
 * handed to the user (in the invitation/reset email — real delivery is
 * §8.6), and only its SHA-256 digest is ever stored, so a database leak
 * doesn't hand out usable tokens (architecture.md §13.4).
 */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}
