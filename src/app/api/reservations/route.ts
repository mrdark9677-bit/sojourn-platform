import { NextResponse } from "next/server";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: "Please sign in to register a stay." }, { status: 401 });
  }

  if (ctx.effectiveMembershipStatus !== "active") {
    return NextResponse.json(
      {
        error: "Please select a membership plan and click Proceed to activate your membership before using Sojourn stay services.",
      },
      { status: 403 },
    );
  }

  try {
    const body = (await req.json()) as {
      propertyId?: string;
      roomType?: string;
      checkIn?: string;
      checkOut?: string;
      guestsCount?: number;
      notes?: string;
    };

    const db = await getDbAsync();
    const prop = await db.get<{ id: string; name: string }>(
      "SELECT id, name FROM properties WHERE id = ? AND active = 1",
      [body.propertyId || ""],
    );

    if (!prop) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const now = new Date().toISOString();
    const checkIn = body.checkIn || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const checkOut = body.checkOut || new Date(Date.now() + 11 * 86400000).toISOString().slice(0, 10);
    const id = generateId("res");

    await db.run(
      `INSERT INTO reservations (id, user_id, property_id, room_type, check_in, check_out, guests_count, status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Demonstration Stay', ?, ?)`,
      [
        id,
        ctx.user.id,
        prop.id,
        body.roomType || "Quiet Wing Sanctuary Suite",
        checkIn,
        checkOut,
        Number(body.guestsCount || 2),
        body.notes || "Stay created for hospitality continuity.",
        now,
      ],
    );

    await writeAuditLog({
      actorUserId: ctx.user.id,
      actorRole: ctx.user.role,
      action: "demo_reservation_created",
      targetType: "reservation",
      targetId: id,
      details: { propertyId: prop.id, checkIn, checkOut },
    });

    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: "Failed to create stay.", detail: String(err) }, { status: 500 });
  }
}
