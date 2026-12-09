import { NextResponse } from "next/server";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const db = await getDbAsync();
  const requests = await db.all(
    `SELECT r.*,
            COALESCE(p.name, r.target_property_name, 'Sojourn Partner Network') as property_name,
            COALESCE(p.location, 'Partner Network Concierge') as property_location
     FROM service_requests r
     LEFT JOIN properties p ON p.id = r.property_id
     WHERE r.user_id = ?
     ORDER BY r.created_at DESC`,
    [ctx.user.id],
  );

  return NextResponse.json({ requests });
}

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json(
      { error: "Please sign in and activate your membership via Proceed to submit service requests." },
      { status: 401 },
    );
  }

  if (ctx.effectiveMembershipStatus !== "active") {
    return NextResponse.json(
      {
        error: `Service requests unlock once you select a membership plan and click Proceed (current status: ${ctx.effectiveMembershipStatus}).`,
        membershipStatus: ctx.effectiveMembershipStatus,
      },
      { status: 403 },
    );
  }

  try {
    const body = (await req.json()) as {
      propertyId?: string | null;
      targetPropertyName?: string | null;
      serviceId?: string | null;
      title?: string;
      details?: string;
      category?: string;
      requestedForDate?: string | null;
      source?: "concierge" | "property" | "surprise" | "member_portal";
    };

    const propertyId = body.propertyId || null;
    const targetPropertyName = (body.targetPropertyName || "").trim() || null;
    const title = (body.title || "").trim();
    const details = (body.details || "").trim();

    if ((!propertyId && !targetPropertyName) || !title) {
      return NextResponse.json(
        { error: "Destination or property and request title are required." },
        { status: 400 },
      );
    }

    const db = await getDbAsync();
    let resolvedPropName = targetPropertyName || "Sojourn Partner Network";

    if (propertyId) {
      const property = await db.get<{ id: string; name: string }>(
        "SELECT id, name FROM properties WHERE id = ? AND active = 1",
        [propertyId],
      );

      if (!property) {
        return NextResponse.json({ error: "Selected property is unavailable." }, { status: 404 });
      }
      resolvedPropName = property.name;

      if (body.serviceId) {
        const svc = await db.get<{ id: string; available: number }>(
          "SELECT id, available FROM property_services WHERE id = ? AND property_id = ?",
          [body.serviceId, propertyId],
        );

        if (!svc || !svc.available) {
          return NextResponse.json(
            { error: "This service is not currently available at the selected property." },
            { status: 400 },
          );
        }
      }
    }

    const now = new Date().toISOString();
    const id = generateId("req");

    await db.run(
      `INSERT INTO service_requests (id, user_id, property_id, target_property_name, service_id, title, details, category, status, staff_notes, requested_for_date, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', 'Queued for Sojourn concierge & partner hotel confirmation.', ?, ?, ?, ?)`,
      [
        id,
        ctx.user.id,
        propertyId,
        resolvedPropName,
        body.serviceId ?? null,
        title,
        details || title,
        body.category || "Concierge",
        body.requestedForDate ?? null,
        body.source || "concierge",
        now,
        now,
      ],
    );

    await db.run(
      "INSERT INTO notifications (id, user_id, title, body, read, created_at) VALUES (?, ?, ?, ?, 0, ?)",
      [
        generateId("notif"),
        ctx.user.id,
        `Request Submitted — ${resolvedPropName}`,
        `${title} has been submitted and awaits confirmation.`,
        now,
      ],
    );

    await writeAuditLog({
      actorUserId: ctx.user.id,
      actorRole: ctx.user.role,
      action: "service_request_created",
      targetType: "service_request",
      targetId: id,
      details: { propertyId, targetPropertyName: resolvedPropName, title },
    });

    const created = await db.get(
      `SELECT r.*, COALESCE(p.name, r.target_property_name, 'Sojourn Partner Network') as property_name
       FROM service_requests r
       LEFT JOIN properties p ON p.id = r.property_id
       WHERE r.id = ?`,
      [id],
    );

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to submit service request.", detail: String(err) },
      { status: 500 },
    );
  }
}
