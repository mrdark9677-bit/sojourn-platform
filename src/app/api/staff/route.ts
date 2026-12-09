import { NextResponse } from "next/server";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";
import { ServiceRequestStatus } from "@/lib/types";

const ALLOWED_STATUSES: ServiceRequestStatus[] = [
  "Submitted",
  "Awaiting Confirmation",
  "Confirmed",
  "In Progress",
  "Completed",
  "Unavailable",
];

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || (!ctx.staffPropertyId && !ctx.isAdmin)) {
    return NextResponse.json({ error: "Hotel staff authorization required." }, { status: 403 });
  }

  const db = await getDbAsync();
  const propertyId = ctx.staffPropertyId || "prop_mallorca";

  const property = await db.get("SELECT * FROM properties WHERE id = ?", [propertyId]);

  const requests = await db.all<Record<string, unknown>>(
    `SELECT r.*, u.full_name as user_name, u.email as user_email
     FROM service_requests r
     JOIN users u ON u.id = r.user_id
     WHERE r.property_id = ?
     ORDER BY r.created_at DESC`,
    [propertyId],
  );

  const reservations = await db.all<Record<string, unknown>>(
    `SELECT res.*, u.full_name as guest_name, u.email as guest_email
     FROM reservations res
     JOIN users u ON u.id = res.user_id
     WHERE res.property_id = ?
     ORDER BY res.check_in ASC`,
    [propertyId],
  );

  const guestIds = Array.from(
    new Set([
      ...requests.map((r) => String(r.user_id)),
      ...reservations.map((r) => String(r.user_id)),
    ]),
  );

  const consentedProfiles: Record<
    string,
    {
      guestName: string;
      summaryBio: string;
      preferences: Array<{ category: string; key_name: string; value_text: string; temporal_type: string }>;
      memories: Array<{ memory_text: string; category: string }>;
    }
  > = {};

  for (const gid of guestIds) {
    const prof = await db.get<Record<string, unknown>>(
      `SELECT gp.*, u.full_name
       FROM guest_profiles gp
       JOIN users u ON u.id = gp.user_id
       WHERE gp.user_id = ?`,
      [gid],
    );

    if (!prof || !prof.share_profile_with_properties) continue;

    const allowSensitive = Boolean(prof.sensitive_wellness_consent);
    const prefs = await db.all<{
      category: string;
      key_name: string;
      value_text: string;
      temporal_type: string;
    }>(
      `SELECT category, key_name, value_text, temporal_type
       FROM guest_preferences
       WHERE user_id = ?
         AND is_confirmed = 1
         AND consent_share_with_properties = 1
         AND (? = 1 OR is_sensitive = 0)`,
      [gid, allowSensitive ? 1 : 0],
    );

    const mems = await db.all<{ memory_text: string; category: string }>(
      "SELECT memory_text, category FROM guest_memories WHERE user_id = ? AND approved = 1 AND consent_share = 1",
      [gid],
    );

    consentedProfiles[gid] = {
      guestName: String(prof.full_name || "Guest"),
      summaryBio: String(prof.summary_bio || ""),
      preferences: prefs,
      memories: mems,
    };
  }

  const auditLogs = await db.all(
    "SELECT * FROM audit_logs WHERE target_type = 'service_request' ORDER BY created_at DESC LIMIT 20",
  );

  return NextResponse.json({
    property,
    staffTitle: ctx.staffTitle || "Property Continuity Desk",
    requests,
    reservations,
    consentedProfiles,
    auditLogs,
  });
}

export async function PATCH(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user || (!ctx.staffPropertyId && !ctx.isAdmin)) {
    return NextResponse.json({ error: "Hotel staff authorization required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      requestId?: string;
      status?: ServiceRequestStatus;
      staffNotes?: string;
    };

    if (!body.requestId || !body.status || !ALLOWED_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: "Valid requestId and status are required." }, { status: 400 });
    }

    const db = await getDbAsync();
    const existing = await db.get<{
      id: string;
      user_id: string;
      property_id: string | null;
      title: string;
    }>("SELECT * FROM service_requests WHERE id = ?", [body.requestId]);

    if (!existing) {
      return NextResponse.json({ error: "Service request not found." }, { status: 404 });
    }

    if (!ctx.isAdmin && existing.property_id !== ctx.staffPropertyId) {
      return NextResponse.json(
        { error: "Access denied: you may only manage requests for your assigned property." },
        { status: 403 },
      );
    }

    const now = new Date().toISOString();
    await db.run(
      "UPDATE service_requests SET status = ?, staff_notes = COALESCE(?, staff_notes), updated_at = ? WHERE id = ?",
      [body.status, body.staffNotes ?? null, now, existing.id],
    );

    await db.run("UPDATE surprise_redemptions SET status = ? WHERE service_request_id = ?", [
      body.status,
      existing.id,
    ]);

    await db.run(
      "INSERT INTO notifications (id, user_id, title, body, read, created_at) VALUES (?, ?, ?, ?, 0, ?)",
      [
        generateId("notif"),
        existing.user_id,
        `Request Update: ${body.status}`,
        `${existing.title} is now "${body.status}". ${body.staffNotes ? `Note: ${body.staffNotes}` : ""}`,
        now,
      ],
    );

    await writeAuditLog({
      actorUserId: ctx.user.id,
      actorRole: ctx.user.role,
      action: "staff_updated_service_request",
      targetType: "service_request",
      targetId: existing.id,
      details: { status: body.status, staffNotes: body.staffNotes || "" },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: "Unable to update request.", detail: String(err) }, { status: 500 });
  }
}
