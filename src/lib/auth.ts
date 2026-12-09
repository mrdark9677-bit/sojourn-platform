import { getDbAsync } from "./db";
import {
  generateId,
  getSessionCookieToken,
  verifySessionToken,
} from "./security";
import { MembershipRecord, MembershipStatus, UserRecord } from "./types";

export interface AuthContext {
  user: UserRecord | null;
  membership: MembershipRecord | null;
  effectiveMembershipStatus: MembershipStatus;
  homeCity: string | null;
  staffPropertyId: string | null;
  staffTitle: string | null;
  isAdmin: boolean;
}

export async function getAuthContext(): Promise<AuthContext> {
  const token = await getSessionCookieToken();
  if (!token) {
    return {
      user: null,
      membership: null,
      effectiveMembershipStatus: "visitor",
      homeCity: null,
      staffPropertyId: null,
      staffTitle: null,
      isAdmin: false,
    };
  }

  const verified = verifySessionToken(token);
  if (!verified) {
    return {
      user: null,
      membership: null,
      effectiveMembershipStatus: "visitor",
      homeCity: null,
      staffPropertyId: null,
      staffTitle: null,
      isAdmin: false,
    };
  }

  const db = await getDbAsync();
  const user = await db.get<UserRecord>(
    "SELECT id, email, full_name, role, created_at FROM users WHERE id = ?",
    [verified.uid],
  );

  if (!user) {
    return {
      user: null,
      membership: null,
      effectiveMembershipStatus: "visitor",
      homeCity: null,
      staffPropertyId: null,
      staffTitle: null,
      isAdmin: false,
    };
  }

  let membership = await db.get<MembershipRecord>(
    `SELECT m.*, p.name as plan_name, p.annual_price_cents, p.currency
     FROM memberships m
     LEFT JOIN membership_plans p ON p.id = m.plan_id
     WHERE m.user_id = ?`,
    [user.id],
  );

  if (
    membership &&
    membership.status === "active" &&
    membership.renewal_date &&
    new Date(membership.renewal_date).getTime() < Date.now()
  ) {
    await db.run("UPDATE memberships SET status = 'expired', updated_at = ? WHERE id = ?", [
      new Date().toISOString(),
      membership.id,
    ]);
    membership = { ...membership, status: "expired" };
  }

  const profileRow = await db.get<{ home_city: string | null }>(
    "SELECT home_city FROM guest_profiles WHERE user_id = ?",
    [user.id],
  );

  const staffRow = await db.get<{ property_id: string; title: string }>(
    "SELECT property_id, title FROM hotel_staff WHERE user_id = ? AND active = 1",
    [user.id],
  );

  const adminRow = await db.get<{ id: string }>(
    "SELECT id FROM admin_users WHERE user_id = ?",
    [user.id],
  );

  const effectiveStatus: MembershipStatus =
    membership?.status || "registered_non_member";

  return {
    user,
    membership: membership ?? null,
    effectiveMembershipStatus: effectiveStatus,
    homeCity: profileRow?.home_city ?? null,
    staffPropertyId: staffRow?.property_id ?? null,
    staffTitle: staffRow?.title ?? null,
    isAdmin: user.role === "admin" || Boolean(adminRow),
  };
}

export async function writeAuditLog(params: {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}) {
  const db = await getDbAsync();
  await db.run(
    `INSERT INTO audit_logs (id, actor_user_id, actor_role, action, target_type, target_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      generateId("aud"),
      params.actorUserId ?? null,
      params.actorRole ?? null,
      params.action,
      params.targetType,
      params.targetId ?? null,
      JSON.stringify(params.details ?? {}),
      new Date().toISOString(),
    ],
  );
}
