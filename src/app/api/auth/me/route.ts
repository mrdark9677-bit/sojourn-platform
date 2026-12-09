import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      membership: null,
      effectiveMembershipStatus: "visitor",
      homeCity: null,
      onboardingCompleted: false,
      isAdmin: false,
      staffPropertyId: null,
    });
  }

  const db = await getDbAsync();
  const profile = await db.get<{ onboarding_completed: number; onboarding_method: string | null; home_city: string | null }>(
    "SELECT onboarding_completed, onboarding_method, home_city FROM guest_profiles WHERE user_id = ?",
    [ctx.user.id],
  );

  const unreadNotifications = await db.get<{ c: number }>(
    "SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND read = 0",
    [ctx.user.id],
  );

  return NextResponse.json({
    authenticated: true,
    user: ctx.user,
    membership: ctx.membership,
    effectiveMembershipStatus: ctx.effectiveMembershipStatus,
    homeCity: profile?.home_city ?? ctx.homeCity,
    onboardingCompleted: Boolean(profile?.onboarding_completed),
    onboardingMethod: profile?.onboarding_method ?? null,
    isAdmin: ctx.isAdmin,
    staffPropertyId: ctx.staffPropertyId,
    staffTitle: ctx.staffTitle,
    unreadNotifications: Number(unreadNotifications?.c || 0),
  });
}
