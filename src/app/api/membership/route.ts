import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";

export async function GET() {
  const ctx = await getAuthContext();
  const db = await getDbAsync();

  const plansRaw = await db.all<Record<string, unknown>>(
    "SELECT * FROM membership_plans WHERE active = 1 ORDER BY annual_price_cents ASC",
  );

  const plans = plansRaw.map((p) => ({
    ...p,
    benefits: JSON.parse(String(p.benefits_json || "[]")),
    active: Boolean(p.active),
  }));

  const surprises = await db.all("SELECT * FROM surprises WHERE active = 1");

  if (!ctx.user) {
    return NextResponse.json({
      plans,
      membership: null,
      effectiveStatus: "visitor",
      payments: [],
      surprises,
      redemptions: [],
    });
  }

  const payments = await db.all(
    `SELECT pay.*, pl.name as plan_name
     FROM payments pay
     LEFT JOIN membership_plans pl ON pl.id = pay.plan_id
     WHERE pay.user_id = ?
     ORDER BY pay.created_at DESC`,
    [ctx.user.id],
  );

  const redemptions = await db.all(
    `SELECT r.*, s.title as surprise_title, s.category, p.name as property_name
     FROM surprise_redemptions r
     JOIN surprises s ON s.id = r.surprise_id
     JOIN properties p ON p.id = r.property_id
     WHERE r.user_id = ?
     ORDER BY r.created_at DESC`,
    [ctx.user.id],
  );

  return NextResponse.json({
    plans,
    membership: ctx.membership,
    effectiveStatus: ctx.effectiveMembershipStatus,
    payments,
    surprises,
    redemptions,
  });
}
