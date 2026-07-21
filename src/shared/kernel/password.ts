import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id password hashing (architecture.md §13.2). Defaults follow the
 * OWASP password-storage cheat sheet's Argon2id baseline (19 MiB memory, 2
 * iterations, 1 degree of parallelism is the OWASP *minimum*; we use a
 * stronger profile since login is not a hot path).
 */
const ARGON2ID = 2;

const HASH_OPTIONS = {
  algorithm: ARGON2ID,
  memoryCost: 19456, // 19 MiB
  timeCost: 3,
  parallelism: 1,
} as const;

export async function hashPassword(plaintext: string): Promise<string> {
  return hash(plaintext, HASH_OPTIONS);
}

export async function verifyPassword(
  hashed: string,
  plaintext: string,
): Promise<boolean> {
  return verify(hashed, plaintext);
}
