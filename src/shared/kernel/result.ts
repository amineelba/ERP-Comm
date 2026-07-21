/**
 * Typed result for expected failure modes (Appendix A: "errors as typed
 * Result"). Reserve thrown exceptions for truly exceptional states (a row
 * that must exist but doesn't); use Result for outcomes a caller is
 * expected to branch on — wrong password, expired token, and the like.
 */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
