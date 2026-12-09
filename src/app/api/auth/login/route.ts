import { NextResponse } from "next/server";
import { getDbAsync } from "@/lib/db";
import { writeAuditLog } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createSessionToken,
  setSessionCookie,
  verifyPassword,
} from "@/lib/security";

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `login:${getClientIp(req)}`,
    limit: 25,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Wait ${rl.resetInSeconds}s.` },
      { status: 429 },
    );
  }

  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const db = await getDbAsync();
    const user = await db.get<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: string;
    }>("SELECT id, email, password_hash, full_name, role FROM users WHERE email = ?", [
      email,
    ]);

    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const profile = await db.get<{ onboarding_completed: number }>(
      "SELECT onboarding_completed FROM guest_profiles WHERE user_id = ?",
      [user.id],
    );

    const token = createSessionToken(user.id);
    await setSessionCookie(token);

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "user_login",
      targetType: "user",
      targetId: user.id,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      },
      onboardingCompleted: Boolean(profile?.onboarding_completed),
    });
  } catch (err) {
    return NextResponse.json({ error: "Sign in failed.", detail: String(err) }, { status: 500 });
  }
}
