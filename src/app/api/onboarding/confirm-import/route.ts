import { NextResponse } from "next/server";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      sessionId?: string;
      source?: "ai_import" | "ai_connected";
      approvedItems?: Array<{
        category: string;
        key_name: string;
        value_text: string;
        confidence: string;
        temporal_type: "ongoing" | "temporary";
        is_sensitive?: boolean;
        consent_share_with_properties?: boolean;
      }>;
      shareWithProperties?: boolean;
    };

    const items = body.approvedItems || [];
    if (items.length === 0) {
      return NextResponse.json(
        { error: "Select and confirm at least one preference before saving." },
        { status: 400 },
      );
    }

    const db = await getDbAsync();
    const now = new Date().toISOString();
    const source = body.source || "ai_import";

    for (const item of items) {
      if (!item.value_text?.trim()) continue;
      await db.run(
        `INSERT INTO guest_preferences (id, user_id, category, key_name, value_text, source, confidence, temporal_type, is_confirmed, consent_share_with_properties, is_sensitive, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?, 1, ?, ?, ?, ?)`,
        [
          generateId("pref"),
          ctx.user.id,
          item.category || "Hospitality",
          item.key_name || "Preference",
          item.value_text.trim(),
          source,
          item.temporal_type === "temporary" ? "temporary" : "ongoing",
          item.consent_share_with_properties === false ? 0 : 1,
          item.is_sensitive ? 1 : 0,
          now,
          now,
        ],
      );
    }

    await db.run(
      `UPDATE guest_profiles
       SET onboarding_completed = 1,
           onboarding_method = ?,
           share_profile_with_properties = ?,
           updated_at = ?
       WHERE user_id = ?`,
      [source, body.shareWithProperties === false ? 0 : 1, now, ctx.user.id],
    );

    if (body.sessionId) {
      await db.run(
        "UPDATE ai_import_sessions SET status = 'confirmed', confirmed_at = ? WHERE id = ? AND user_id = ?",
        [now, body.sessionId, ctx.user.id],
      );
    }

    await db.run(
      "INSERT INTO consent_records (id, user_id, consent_type, scope, granted, created_at) VALUES (?, ?, 'ai_profile_confirmation', ?, 1, ?)",
      [
        generateId("cons"),
        ctx.user.id,
        `Confirmed ${items.length} preferences via ${source}`,
        now,
      ],
    );

    await writeAuditLog({
      actorUserId: ctx.user.id,
      actorRole: ctx.user.role,
      action: "ai_profile_confirmed",
      targetType: "guest_profile",
      targetId: ctx.user.id,
      details: { count: items.length, source },
    });

    return NextResponse.json({ ok: true, savedCount: items.length });
  } catch (err) {
    return NextResponse.json(
      { error: "Unable to confirm imported profile.", detail: String(err) },
      { status: 500 },
    );
  }
}
