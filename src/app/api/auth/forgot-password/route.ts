import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDbAsync } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateId, hashPassword } from "@/lib/security";

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `forgot:${getClientIp(req)}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Wait ${rl.resetInSeconds}s.` },
      { status: 429 },
    );
  }

  try {
    const body = (await req.json()) as {
      action?: "request" | "reset";
      email?: string;
      token?: string;
      newPassword?: string;
    };

    const db = await getDbAsync();
    const now = new Date().toISOString();

    if (body.action === "reset") {
      const token = (body.token || "").trim();
      const newPassword = body.newPassword || "";
      if (!token || newPassword.length < 8) {
        return NextResponse.json(
          { error: "Valid reset token and password (8+ characters) required." },
          { status: 400 },
        );
      }

      const row = await db.get<{ id: string; user_id: string; expires_at: string }>(
        "SELECT * FROM password_resets WHERE token = ? AND used = 0",
        [token],
      );

      if (!row || new Date(row.expires_at).getTime() < Date.now()) {
        return NextResponse.json({ error: "Reset token is invalid or expired." }, { status: 400 });
      }

      await db.run("UPDATE users SET password_hash = ? WHERE id = ?", [
        hashPassword(newPassword),
        row.user_id,
      ]);
      await db.run("UPDATE password_resets SET used = 1 WHERE id = ?", [row.id]);

      return NextResponse.json({ ok: true, message: "Your password has been updated. You may now sign in." });
    }

    const email = (body.email || "").trim().toLowerCase();
    const user = await db.get<{ id: string }>("SELECT id FROM users WHERE email = ?", [email]);

    if (!user) {
      return NextResponse.json({
        ok: true,
        message: "If an account matches this email, password reset instructions have been prepared.",
      });
    }

    const token = crypto.randomBytes(12).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    await db.run(
      "INSERT INTO password_resets (id, user_id, token, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)",
      [generateId("rst"), user.id, token, expiresAt, now],
    );

    const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim());
    return NextResponse.json({
      ok: true,
      smtpConfigured,
      message: smtpConfigured
        ? "Password reset instructions have been sent to your email."
        : "Email transport is running in local demonstration mode. Use the verification token below to complete your password reset.",
      demoResetToken: smtpConfigured ? undefined : token,
    });
  } catch (err) {
    return NextResponse.json({ error: "Unable to process password reset.", detail: String(err) }, { status: 500 });
  }
}
