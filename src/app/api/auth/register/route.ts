import { NextResponse } from "next/server";
import { getDbAsync } from "@/lib/db";
import { writeAuditLog } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createSessionToken,
  generateId,
  hashPassword,
  setSessionCookie,
} from "@/lib/security";

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `register:${getClientIp(req)}`,
    limit: 15,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many registration attempts. Please try again in ${rl.resetInSeconds}s.` },
      { status: 429 },
    );
  }

  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      fullName?: string;
      homeCity?: string;
    };

    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const fullName = (body.fullName || "").trim();
    const homeCity = (body.homeCity || "").trim();

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }
    if (!fullName) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }

    const db = await getDbAsync();
    const existing = await db.get("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const now = new Date().toISOString();
    const userId = generateId("usr");
    const membershipId = generateId("mem");
    const profileId = generateId("prof");

    await db.run(
      "INSERT INTO users (id, email, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, 'guest', ?)",
      [userId, email, hashPassword(password), fullName, now],
    );

    await db.run(
      `INSERT INTO memberships (id, user_id, plan_id, status, started_at, renewal_date, surprises_allocation, surprises_used, updated_at)
       VALUES (?, ?, NULL, 'registered_non_member', NULL, NULL, 5, 0, ?)`,
      [membershipId, userId, now],
    );

    await db.run(
      `INSERT INTO guest_profiles (id, user_id, home_city, onboarding_completed, share_profile_with_properties, sensitive_wellness_consent, updated_at)
       VALUES (?, ?, ?, 0, 1, 0, ?)`,
      [profileId, userId, homeCity || null, now],
    );

    await writeAuditLog({
      actorUserId: userId,
      actorRole: "guest",
      action: "user_registered",
      targetType: "user",
      targetId: userId,
      details: { email, homeCity },
    });

    const token = createSessionToken(userId);
    await setSessionCookie(token);

    return NextResponse.json(
      {
        user: { id: userId, email, full_name: fullName, role: "guest" },
        onboardingCompleted: false,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Unable to create account.", detail: String(err) },
      { status: 500 },
    );
  }
}
