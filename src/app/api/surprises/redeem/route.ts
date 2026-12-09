import { NextResponse } from "next/server";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.membership) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (ctx.effectiveMembershipStatus !== "active") {
    return NextResponse.json(
      { error: "Active membership is required to redeem Personal Surprises." },
      { status: 403 },
    );
  }

  if (ctx.membership.surprises_used >= ctx.membership.surprises_allocation) {
    return NextResponse.json(
      { error: "All annual Personal Surprises for this membership cycle have been allocated." },
      { status: 400 },
    );
  }

  try {
    const body = (await req.json()) as {
      surpriseId?: string;
      propertyId?: string;
      notes?: string;
    };

    const db = await getDbAsync();
    const surprise = await db.get<{ id: string; title: string; category: string }>(
      "SELECT * FROM surprises WHERE id = ? AND active = 1",
      [body.surpriseId || ""],
    );

    const property = await db.get<{ id: string; name: string }>(
      "SELECT id, name FROM properties WHERE id = ? AND active = 1",
      [body.propertyId || ""],
    );

    if (!surprise || !property) {
      return NextResponse.json(
        { error: "Selected surprise or property is not available." },
        { status: 404 },
      );
    }

    const now = new Date().toISOString();
    const reqId = generateId("req");
    const redId = generateId("sred");

    await db.run(
      `INSERT INTO service_requests (id, user_id, property_id, target_property_name, service_id, title, details, category, status, staff_notes, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 'Awaiting Confirmation', 'Personal Surprise redemption queued for property confirmation.', 'surprise', ?, ?)`,
      [
        reqId,
        ctx.user.id,
        property.id,
        property.name,
        `Personal Surprise: ${surprise.title}`,
        body.notes?.trim() || `Member surprise redemption (${surprise.title}) at ${property.name}.`,
        surprise.category,
        now,
        now,
      ],
    );

    await db.run(
      `INSERT INTO surprise_redemptions (id, user_id, surprise_id, property_id, service_request_id, status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, 'Awaiting Confirmation', ?, ?)`,
      [redId, ctx.user.id, surprise.id, property.id, reqId, body.notes?.trim() || "", now],
    );

    await db.run(
      "UPDATE memberships SET surprises_used = surprises_used + 1, updated_at = ? WHERE id = ?",
      [now, ctx.membership.id],
    );

    await writeAuditLog({
      actorUserId: ctx.user.id,
      actorRole: ctx.user.role,
      action: "personal_surprise_redeemed",
      targetType: "surprise_redemption",
      targetId: redId,
      details: { surpriseId: surprise.id, propertyId: property.id },
    });

    return NextResponse.json({
      ok: true,
      redemptionId: redId,
      requestId: reqId,
      remaining: Math.max(0, ctx.membership.surprises_allocation - (ctx.membership.surprises_used + 1)),
    });
  } catch (err) {
    return NextResponse.json({ error: "Failed to redeem surprise.", detail: String(err) }, { status: 500 });
  }
}
