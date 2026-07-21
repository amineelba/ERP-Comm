import type { Db } from "@/shared/db/tenant-context";
import { appendAuditEntry } from "@/shared/db/audit";
import { UsersRepository, type User } from "@/shared/db/repositories/users-repository";
import { RoleAssignmentsRepository } from "@/shared/db/repositories/roles-repository";
import { InvitationsRepository } from "@/shared/db/repositories/invitations-repository";
import { PasswordResetRepository } from "@/shared/db/repositories/password-reset-repository";
import {
  SessionsRepository,
  isSessionActive,
} from "@/shared/db/repositories/sessions-repository";
import { loadEnv } from "@/shared/kernel/env";
import { generateToken, hashToken } from "@/shared/kernel/token";
import { hashPassword, verifyPassword } from "@/shared/kernel/password";
import { encryptField, decryptField } from "@/shared/kernel/crypto";
import {
  generateTotpSecret,
  buildTotpProvisioningUri,
  verifyTotpToken,
} from "@/shared/kernel/totp";
import { ok, err, type Result } from "@/shared/kernel/result";

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const DEFAULT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const users = new UsersRepository();
const roleAssignments = new RoleAssignmentsRepository();
const invitationsRepo = new InvitationsRepository();
const passwordResetRepo = new PasswordResetRepository();
const sessionsRepo = new SessionsRepository();

export type InvitationError = "invalid_token" | "expired_token" | "already_used";
export type ResetError = "invalid_token" | "expired_token" | "already_used";
export type LoginError =
  "invalid_credentials" | "user_inactive" | "totp_required" | "invalid_totp";

export async function inviteUser(
  tx: Db,
  input: { tenantId: string; email: string; roleId: string; invitedBy: string },
): Promise<{ rawToken: string }> {
  const rawToken = generateToken();
  await invitationsRepo.create(tx, {
    tenantId: input.tenantId,
    email: input.email,
    roleId: input.roleId,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
    createdBy: input.invitedBy,
  });
  await appendAuditEntry(tx, {
    tenantId: input.tenantId,
    actorUserId: input.invitedBy,
    action: "user.invite",
    resourceType: "invitation",
    resourceId: input.email,
    metadata: { roleId: input.roleId },
  });
  return { rawToken };
}

export async function acceptInvitation(
  tx: Db,
  input: { tenantId: string; rawToken: string; fullName: string; password: string },
): Promise<Result<User, InvitationError>> {
  const invitation = await invitationsRepo.findByTokenHash(
    tx,
    input.tenantId,
    hashToken(input.rawToken),
  );
  if (!invitation) return err("invalid_token");
  if (invitation.status !== "pending") return err("already_used");
  if (invitation.expiresAt.getTime() < Date.now()) return err("expired_token");

  const passwordHash = await hashPassword(input.password);
  const user = await users.create(tx, {
    tenantId: input.tenantId,
    email: invitation.email,
    passwordHash,
    fullName: input.fullName,
    status: "active",
  });
  await roleAssignments.assign(tx, {
    tenantId: input.tenantId,
    userId: user.id,
    roleId: invitation.roleId,
  });
  await invitationsRepo.markAccepted(tx, input.tenantId, invitation.id);
  await appendAuditEntry(tx, {
    tenantId: input.tenantId,
    actorUserId: user.id,
    action: "user.invite_accepted",
    resourceType: "user",
    resourceId: user.id,
    metadata: { roleId: invitation.roleId },
  });
  return ok(user);
}

export async function requestPasswordReset(
  tx: Db,
  input: { tenantId: string; email: string },
): Promise<{ rawToken: string } | null> {
  const user = await users.findByEmail(tx, input.tenantId, input.email);
  if (!user) return null;

  const rawToken = generateToken();
  await passwordResetRepo.create(tx, {
    tenantId: input.tenantId,
    userId: user.id,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  });
  await appendAuditEntry(tx, {
    tenantId: input.tenantId,
    actorUserId: user.id,
    action: "user.password_reset_requested",
    resourceType: "user",
    resourceId: user.id,
  });
  return { rawToken };
}

export async function resetPassword(
  tx: Db,
  input: { tenantId: string; rawToken: string; newPassword: string },
): Promise<Result<{ userId: string }, ResetError>> {
  const tokenRow = await passwordResetRepo.findByTokenHash(
    tx,
    input.tenantId,
    hashToken(input.rawToken),
  );
  if (!tokenRow) return err("invalid_token");
  if (tokenRow.usedAt !== null) return err("already_used");
  if (tokenRow.expiresAt.getTime() < Date.now()) return err("expired_token");

  const passwordHash = await hashPassword(input.newPassword);
  await users.setPasswordHash(tx, input.tenantId, tokenRow.userId, passwordHash);
  await passwordResetRepo.markUsed(tx, input.tenantId, tokenRow.id);
  // Invalidated on password change (architecture.md §13.2) — a stolen
  // session shouldn't survive the legitimate owner regaining control.
  await sessionsRepo.revokeAllForUser(tx, input.tenantId, tokenRow.userId);
  await appendAuditEntry(tx, {
    tenantId: input.tenantId,
    actorUserId: tokenRow.userId,
    action: "user.password_reset_completed",
    resourceType: "user",
    resourceId: tokenRow.userId,
  });
  return ok({ userId: tokenRow.userId });
}

export async function provisionTotp(
  tx: Db,
  input: { tenantId: string; userId: string },
): Promise<{ secretBase32: string; provisioningUri: string }> {
  const env = loadEnv();
  const secretBase32 = generateTotpSecret();
  const encrypted = encryptField(secretBase32, env.ENCRYPTION_KEY);
  await users.setTotpSecret(tx, input.tenantId, input.userId, encrypted);
  await appendAuditEntry(tx, {
    tenantId: input.tenantId,
    actorUserId: input.userId,
    action: "user.totp_provisioned",
    resourceType: "user",
    resourceId: input.userId,
  });
  return {
    secretBase32,
    provisioningUri: buildTotpProvisioningUri(secretBase32, {
      issuer: "Global Comm ERP",
      label: input.userId,
    }),
  };
}

export async function confirmTotp(
  tx: Db,
  input: { tenantId: string; userId: string; token: string },
): Promise<boolean> {
  const env = loadEnv();
  const user = await users.findById(tx, input.tenantId, input.userId);
  if (!user?.totpSecretEncrypted) return false;

  const secretBase32 = decryptField(user.totpSecretEncrypted, env.ENCRYPTION_KEY);
  if (!verifyTotpToken(secretBase32, input.token)) return false;

  await users.setTotpEnabled(tx, input.tenantId, input.userId, true);
  await appendAuditEntry(tx, {
    tenantId: input.tenantId,
    actorUserId: input.userId,
    action: "user.totp_enabled",
    resourceType: "user",
    resourceId: input.userId,
  });
  return true;
}

export async function login(
  tx: Db,
  input: { tenantId: string; email: string; password: string; totpToken?: string },
): Promise<Result<User, LoginError>> {
  const env = loadEnv();
  const user = await users.findByEmail(tx, input.tenantId, input.email);

  const fail = async (reason: LoginError, actorUserId?: string) => {
    await appendAuditEntry(tx, {
      tenantId: input.tenantId,
      ...(actorUserId !== undefined && { actorUserId }),
      action: "user.login_failed",
      resourceType: "user",
      resourceId: actorUserId ?? input.email,
      metadata: { reason },
    });
    return err(reason);
  };

  if (!user) return fail("invalid_credentials");
  if (user.status !== "active") return fail("user_inactive", user.id);
  if (!(await verifyPassword(user.passwordHash, input.password))) {
    return fail("invalid_credentials", user.id);
  }

  if (user.totpEnabled) {
    if (!input.totpToken) return fail("totp_required", user.id);
    if (!user.totpSecretEncrypted) return fail("invalid_totp", user.id);
    const secretBase32 = decryptField(user.totpSecretEncrypted, env.ENCRYPTION_KEY);
    if (!verifyTotpToken(secretBase32, input.totpToken)) {
      return fail("invalid_totp", user.id);
    }
  }

  await appendAuditEntry(tx, {
    tenantId: input.tenantId,
    actorUserId: user.id,
    action: "user.login",
    resourceType: "user",
    resourceId: user.id,
  });
  return ok(user);
}

export async function createSessionForUser(
  tx: Db,
  input: { tenantId: string; userId: string; ttlMs?: number },
): Promise<{ rawSessionToken: string; expiresAt: Date }> {
  const rawSessionToken = generateToken();
  const expiresAt = new Date(Date.now() + (input.ttlMs ?? DEFAULT_SESSION_TTL_MS));
  await sessionsRepo.create(tx, {
    tenantId: input.tenantId,
    userId: input.userId,
    sessionTokenHash: hashToken(rawSessionToken),
    expiresAt,
  });
  return { rawSessionToken, expiresAt };
}

export async function validateSession(
  tx: Db,
  input: { tenantId: string; rawSessionToken: string },
): Promise<User | null> {
  const session = await sessionsRepo.findByTokenHash(
    tx,
    input.tenantId,
    hashToken(input.rawSessionToken),
  );
  if (!session || !isSessionActive(session)) return null;
  return users.findById(tx, input.tenantId, session.userId);
}
