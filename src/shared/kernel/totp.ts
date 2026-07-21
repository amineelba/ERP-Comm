import { Secret, TOTP } from "otpauth";

/**
 * TOTP (RFC 6238) 2FA — mandatory for Direction/Finance/Platform roles
 * (architecture.md §13.2). Gating *which* roles require it is an
 * application-layer/policy concern, not this module's.
 */
export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

export function buildTotpProvisioningUri(
  secretBase32: string,
  options: { issuer: string; label: string },
): string {
  const totp = new TOTP({
    issuer: options.issuer,
    label: options.label,
    secret: Secret.fromBase32(secretBase32),
  });
  return totp.toString();
}

/** `window: 1` tolerates one 30s step of clock drift either side. */
export function verifyTotpToken(secretBase32: string, token: string): boolean {
  const totp = new TOTP({ secret: Secret.fromBase32(secretBase32) });
  return totp.validate({ token, window: 1 }) !== null;
}
