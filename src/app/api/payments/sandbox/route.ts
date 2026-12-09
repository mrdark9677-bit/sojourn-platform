import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.membership) {
    return NextResponse.json({ error: "Please sign in to initiate membership payment." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      action: "create_intent" | "verify_sandbox" | "simulate_decline";
      planId?: string;
      paymentId?: string;
      verificationToken?: string;
    };

    const db = await getDbAsync();
    const now = new Date().toISOString();

    if (body.action === "create_intent") {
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

      const paymentId = generateId("pay");
      const verificationToken = `sbx_${crypto.randomBytes(10).toString("hex")}`;

      await db.run(
        `INSERT INTO payments (id, user_id, membership_id, plan_id, amount_cents, currency, provider, verification_token, status, description, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'sandbox', ?, 'pending', ?, ?)`,
        [
          paymentId,
          ctx.user.id,
          ctx.membership.id,
          plan.id,
          plan.annual_price_cents,
          plan.currency,
          verificationToken,
          `${plan.name} — Annual Membership (Payment Sandbox)`,
          now,
        ],
      );

      await db.run(
        "UPDATE memberships SET plan_id = ?, status = 'payment_pending', updated_at = ? WHERE id = ?",
        [plan.id, now, ctx.membership.id],
      );

      await writeAuditLog({
        actorUserId: ctx.user.id,
        actorRole: ctx.user.role,
        action: "sandbox_payment_intent_created",
        targetType: "payment",
        targetId: paymentId,
        details: { planId: plan.id, amountCents: plan.annual_price_cents },
      });

      return NextResponse.json({
        paymentId,
        verificationToken,
        amountCents: plan.annual_price_cents,
        currency: plan.currency,
        planName: plan.name,
        membershipStatus: "payment_pending",
        stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      });
    }

    if (body.action === "verify_sandbox") {
      const payment = await db.get<{
        id: string;
        plan_id: string;
        membership_id: string;
        verification_token: string;
        status: string;
      }>("SELECT * FROM payments WHERE id = ? AND user_id = ?", [
        body.paymentId || "",
        ctx.user.id,
      ]);

      if (!payment || payment.status !== "pending") {
        return NextResponse.json({ error: "Pending payment record not found." }, { status: 404 });
      }

      if (!body.verificationToken || body.verificationToken !== payment.verification_token) {
        return NextResponse.json(
          { error: "Sandbox payment verification token mismatch. Membership remains pending." },
          { status: 400 },
        );
      }

      const plan = await db.get<{ surprises_per_year: number }>(
        "SELECT surprises_per_year FROM membership_plans WHERE id = ?",
        [payment.plan_id],
      );

      const renewalDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      await db.run("UPDATE payments SET status = 'verified', verified_at = ? WHERE id = ?", [
        now,
        payment.id,
      ]);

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
          payment.plan_id,
          now.slice(0, 10),
          renewalDate,
          plan?.surprises_per_year ?? 5,
          now,
          payment.membership_id,
        ],
      );

      if (ctx.user.role === "guest") {
        await db.run("UPDATE users SET role = 'member' WHERE id = ?", [ctx.user.id]);
      }

      await writeAuditLog({
        actorUserId: ctx.user.id,
        actorRole: ctx.user.role,
        action: "sandbox_payment_verified",
        targetType: "membership",
        targetId: payment.membership_id,
        details: { paymentId: payment.id, renewalDate },
      });

      return NextResponse.json({
        ok: true,
        membershipStatus: "active",
        renewalDate,
      });
    }

    if (body.action === "simulate_decline") {
      if (body.paymentId) {
        await db.run("UPDATE payments SET status = 'failed' WHERE id = ? AND user_id = ?", [
          body.paymentId,
          ctx.user.id,
        ]);
      }
      await db.run(
        "UPDATE memberships SET status = 'registered_non_member', updated_at = ? WHERE id = ? AND status = 'payment_pending'",
        [now, ctx.membership.id],
      );

      return NextResponse.json(
        {
          ok: false,
          error: "Sandbox payment declined by issuer. Membership was not activated.",
          membershipStatus: "registered_non_member",
        },
        { status: 402 },
      );
    }

    return NextResponse.json({ error: "Unsupported payment action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: "Payment processing error.", detail: String(err) }, { status: 500 });
  }
}
