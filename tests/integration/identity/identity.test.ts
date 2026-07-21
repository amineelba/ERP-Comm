import { describe, expect, it } from "vitest";
import { TOTP, Secret } from "otpauth";
import { withTenantTransaction } from "@/shared/db/tenant-context";
import { TenantsRepository } from "@/shared/db/repositories/tenants-repository";
import {
  RolesRepository,
  RoleAssignmentsRepository,
} from "@/shared/db/repositories/roles-repository";
import {
  inviteUser,
  acceptInvitation,
  requestPasswordReset,
  resetPassword,
  provisionTotp,
  confirmTotp,
  login,
  createSessionForUser,
  validateSession,
} from "@/shared/db/identity";
import { SessionsRepository } from "@/shared/db/repositories/sessions-repository";
import { newId } from "@/shared/kernel/id";

const SYSTEM_ACTOR_ID = newId();

describe("identity lifecycle", () => {
  const tenants = new TenantsRepository();
  const roles = new RolesRepository();
  const roleAssignments = new RoleAssignmentsRepository();
  const sessionsRepo = new SessionsRepository();

  async function setupTenantWithRole(roleCode = "sales") {
    const tenant = await tenants.create({
      legalName: `Identity Co ${roleCode}-${Date.now()}`,
    });
    const role = await withTenantTransaction(tenant.id, (tx) =>
      roles.create(tx, { tenantId: tenant.id, code: roleCode, name: roleCode }),
    );
    return { tenant, role };
  }

  it("invite -> accept -> login happy path, with the invited role assigned", async () => {
    const { tenant, role } = await setupTenantWithRole();

    const { rawToken } = await withTenantTransaction(tenant.id, (tx) =>
      inviteUser(tx, {
        tenantId: tenant.id,
        email: "new.hire@globalcomm.ma",
        roleId: role.id,
        invitedBy: SYSTEM_ACTOR_ID,
      }),
    );

    const accepted = await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken,
        fullName: "New Hire",
        password: "correct horse battery staple",
      }),
    );
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) throw new Error("unreachable");

    const roleCodes = await withTenantTransaction(tenant.id, (tx) =>
      roleAssignments.listRoleCodesForUser(tx, tenant.id, accepted.value.id),
    );
    expect(roleCodes).toEqual(["sales"]);

    const loginResult = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, {
        tenantId: tenant.id,
        email: "new.hire@globalcomm.ma",
        password: "correct horse battery staple",
      }),
    );
    expect(loginResult.ok).toBe(true);
  });

  it("rejects accepting an invitation twice", async () => {
    const { tenant, role } = await setupTenantWithRole();
    const { rawToken } = await withTenantTransaction(tenant.id, (tx) =>
      inviteUser(tx, {
        tenantId: tenant.id,
        email: "a@b.com",
        roleId: role.id,
        invitedBy: SYSTEM_ACTOR_ID,
      }),
    );

    await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken,
        fullName: "A",
        password: "password123!",
      }),
    );

    const second = await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken,
        fullName: "A",
        password: "password123!",
      }),
    );
    expect(second).toEqual({ ok: false, error: "already_used" });
  });

  it("rejects an unknown invitation token", async () => {
    const { tenant } = await setupTenantWithRole();
    const result = await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken: "not-a-real-token",
        fullName: "X",
        password: "password123!",
      }),
    );
    expect(result).toEqual({ ok: false, error: "invalid_token" });
  });

  it("rejects login with the wrong password, without revealing the user exists", async () => {
    const { tenant, role } = await setupTenantWithRole();
    const { rawToken } = await withTenantTransaction(tenant.id, (tx) =>
      inviteUser(tx, {
        tenantId: tenant.id,
        email: "u@x.com",
        roleId: role.id,
        invitedBy: SYSTEM_ACTOR_ID,
      }),
    );
    await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken,
        fullName: "U",
        password: "correct-password",
      }),
    );

    const wrongPassword = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, { tenantId: tenant.id, email: "u@x.com", password: "wrong-password" }),
    );
    const unknownUser = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, {
        tenantId: tenant.id,
        email: "nobody@x.com",
        password: "wrong-password",
      }),
    );

    expect(wrongPassword).toEqual({ ok: false, error: "invalid_credentials" });
    expect(unknownUser).toEqual({ ok: false, error: "invalid_credentials" });
  });

  it("password reset invalidates the old password and revokes existing sessions", async () => {
    const { tenant, role } = await setupTenantWithRole();
    const { rawToken } = await withTenantTransaction(tenant.id, (tx) =>
      inviteUser(tx, {
        tenantId: tenant.id,
        email: "r@x.com",
        roleId: role.id,
        invitedBy: SYSTEM_ACTOR_ID,
      }),
    );
    const accepted = await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken,
        fullName: "R",
        password: "old-password!!",
      }),
    );
    if (!accepted.ok) throw new Error("unreachable");

    const { rawSessionToken } = await withTenantTransaction(tenant.id, (tx) =>
      createSessionForUser(tx, { tenantId: tenant.id, userId: accepted.value.id }),
    );
    const activeBefore = await withTenantTransaction(tenant.id, (tx) =>
      validateSession(tx, { tenantId: tenant.id, rawSessionToken }),
    );
    expect(activeBefore?.id).toBe(accepted.value.id);

    const resetRequest = await withTenantTransaction(tenant.id, (tx) =>
      requestPasswordReset(tx, { tenantId: tenant.id, email: "r@x.com" }),
    );
    expect(resetRequest).not.toBeNull();

    const resetResult = await withTenantTransaction(tenant.id, (tx) =>
      resetPassword(tx, {
        tenantId: tenant.id,
        rawToken: resetRequest!.rawToken,
        newPassword: "new-password!!",
      }),
    );
    expect(resetResult.ok).toBe(true);

    // Old password no longer works.
    const oldPasswordLogin = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, { tenantId: tenant.id, email: "r@x.com", password: "old-password!!" }),
    );
    expect(oldPasswordLogin).toEqual({ ok: false, error: "invalid_credentials" });

    // New password works.
    const newPasswordLogin = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, { tenantId: tenant.id, email: "r@x.com", password: "new-password!!" }),
    );
    expect(newPasswordLogin.ok).toBe(true);

    // The session that existed before the reset is now revoked.
    const activeAfter = await withTenantTransaction(tenant.id, (tx) =>
      validateSession(tx, { tenantId: tenant.id, rawSessionToken }),
    );
    expect(activeAfter).toBeNull();

    // The reset token itself cannot be reused.
    const reuse = await withTenantTransaction(tenant.id, (tx) =>
      resetPassword(tx, {
        tenantId: tenant.id,
        rawToken: resetRequest!.rawToken,
        newPassword: "another-password!!",
      }),
    );
    expect(reuse).toEqual({ ok: false, error: "already_used" });
  });

  it("requestPasswordReset returns null for an unknown email (no token is issued)", async () => {
    const { tenant } = await setupTenantWithRole();
    const result = await withTenantTransaction(tenant.id, (tx) =>
      requestPasswordReset(tx, { tenantId: tenant.id, email: "nobody@x.com" }),
    );
    expect(result).toBeNull();
  });

  it("TOTP: login requires a valid token once enabled, and rejects a wrong one", async () => {
    const { tenant, role } = await setupTenantWithRole();
    const { rawToken } = await withTenantTransaction(tenant.id, (tx) =>
      inviteUser(tx, {
        tenantId: tenant.id,
        email: "totp@x.com",
        roleId: role.id,
        invitedBy: SYSTEM_ACTOR_ID,
      }),
    );
    const accepted = await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken,
        fullName: "T",
        password: "password123!",
      }),
    );
    if (!accepted.ok) throw new Error("unreachable");

    const { secretBase32 } = await withTenantTransaction(tenant.id, (tx) =>
      provisionTotp(tx, { tenantId: tenant.id, userId: accepted.value.id }),
    );

    const totp = new TOTP({ secret: Secret.fromBase32(secretBase32) });
    const validToken = totp.generate();

    const confirmed = await withTenantTransaction(tenant.id, (tx) =>
      confirmTotp(tx, {
        tenantId: tenant.id,
        userId: accepted.value.id,
        token: validToken,
      }),
    );
    expect(confirmed).toBe(true);

    // No TOTP token supplied.
    const missingTotp = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, { tenantId: tenant.id, email: "totp@x.com", password: "password123!" }),
    );
    expect(missingTotp).toEqual({ ok: false, error: "totp_required" });

    // Wrong TOTP token.
    const wrongTotp = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, {
        tenantId: tenant.id,
        email: "totp@x.com",
        password: "password123!",
        totpToken: "000000",
      }),
    );
    expect(wrongTotp).toEqual({ ok: false, error: "invalid_totp" });

    // Correct TOTP token (freshly generated so it hasn't drifted out of window).
    const rightTotp = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, {
        tenantId: tenant.id,
        email: "totp@x.com",
        password: "password123!",
        totpToken: totp.generate(),
      }),
    );
    expect(rightTotp.ok).toBe(true);
  });

  it("confirmTotp rejects a wrong token and does not enable 2FA", async () => {
    const { tenant, role } = await setupTenantWithRole();
    const { rawToken } = await withTenantTransaction(tenant.id, (tx) =>
      inviteUser(tx, {
        tenantId: tenant.id,
        email: "totp2@x.com",
        roleId: role.id,
        invitedBy: SYSTEM_ACTOR_ID,
      }),
    );
    const accepted = await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken,
        fullName: "T2",
        password: "password123!",
      }),
    );
    if (!accepted.ok) throw new Error("unreachable");

    await withTenantTransaction(tenant.id, (tx) =>
      provisionTotp(tx, { tenantId: tenant.id, userId: accepted.value.id }),
    );

    const confirmed = await withTenantTransaction(tenant.id, (tx) =>
      confirmTotp(tx, {
        tenantId: tenant.id,
        userId: accepted.value.id,
        token: "000000",
      }),
    );
    expect(confirmed).toBe(false);

    // 2FA not enabled — login without a TOTP token still succeeds.
    const loginResult = await withTenantTransaction(tenant.id, (tx) =>
      login(tx, { tenantId: tenant.id, email: "totp2@x.com", password: "password123!" }),
    );
    expect(loginResult.ok).toBe(true);
  });

  it("session tokens are stored hashed, never as the raw value", async () => {
    const { tenant, role } = await setupTenantWithRole();
    const { rawToken } = await withTenantTransaction(tenant.id, (tx) =>
      inviteUser(tx, {
        tenantId: tenant.id,
        email: "s@x.com",
        roleId: role.id,
        invitedBy: SYSTEM_ACTOR_ID,
      }),
    );
    const accepted = await withTenantTransaction(tenant.id, (tx) =>
      acceptInvitation(tx, {
        tenantId: tenant.id,
        rawToken,
        fullName: "S",
        password: "password123!",
      }),
    );
    if (!accepted.ok) throw new Error("unreachable");

    const { rawSessionToken } = await withTenantTransaction(tenant.id, (tx) =>
      createSessionForUser(tx, { tenantId: tenant.id, userId: accepted.value.id }),
    );

    const stored = await withTenantTransaction(tenant.id, (tx) =>
      sessionsRepo.findByTokenHash(tx, tenant.id, rawSessionToken),
    );
    // Looking up by the *raw* token must fail — only the hash is stored.
    expect(stored).toBeNull();
  });
});
