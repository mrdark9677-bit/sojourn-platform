import { NextResponse } from "next/server";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.membership) {
    return NextResponse.json(
      { error: "Please enter your email and sign in or create an account before proceeding." },
      { status: 401 },
    );
  }

  try {
    const body = (await req.json()) as { planId?: string };
    const db = await getDbAsync();
    const now = new Date().toISOString();

    const plan = await db.get<{
      id: string;
      name: string;
      annual_price_cents: number;
      currency: string;
      surprises_per_year: number;
    }>("SELECT * FROM membership_plans WHERE id = ? AND active = 1", [body.planId || ""]);

    if (!plan) {
      return NextResponse.json({ error: "Selected membership plan is unavailable." }, { status: 404 });
    }

    const renewalDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const enrollmentId = generateId("pay");

    await db.run(
      `INSERT INTO payments (id, user_id, membership_id, plan_id, amount_cents, currency, provider, verification_token, status, description, created_at, verified_at)
       VALUES (?, ?, ?, ?, ?, ?, 'prototype_direct', 'activated_via_proceed', 'verified', ?, ?, ?)`,
      [
        enrollmentId,
        ctx.user.id,
        ctx.membership.id,
        plan.id,
        plan.annual_price_cents,
        plan.currency,
        `${plan.name} — Annual Membership Activated`,
        now,
        now,
      ],
    );

    await db.run(
      `UPDATE memberships
       SET status = 'active',
           plan_id = ?,
           started_at = ?,
           renewal_date = ?,
           surprises_allocation = ?,
           updated_at = ?
       WHERE id = ?`,
      [
        plan.id,
        now.slice(0, 10),
        renewalDate,
        plan.surprises_per_year ?? 5,
        now,
        ctx.membership.id,
      ],
    );

    if (ctx.user.role === "guest") {
      await db.run("UPDATE users SET role = 'member' WHERE id = ?", [ctx.user.id]);
    }

    await db.run(
      "INSERT INTO notifications (id, user_id, title, body, read, created_at) VALUES (?, ?, ?, ?, 0, ?)",
      [
        generateId("notif"),
        ctx.user.id,
        `Welcome to Sojourn ${plan.name}`,
        `Your annual membership is active through ${renewalDate}. All Sojourn services are now unlocked.`,
        now,
      ],
    );

    await writeAuditLog({
      actorUserId: ctx.user.id,
      actorRole: ctx.user.role,
      action: "membership_activated_via_proceed",
      targetType: "membership",
      targetId: ctx.membership.id,
      details: { planId: plan.id, planName: plan.name, renewalDate },
    });

    return NextResponse.json({
      ok: true,
      membershipStatus: "active",
      planName: plan.name,
      renewalDate,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Unable to activate membership.", detail: String(err) },
      { status: 500 },
    );
  }
}
