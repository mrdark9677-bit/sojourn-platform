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
  const profile = await db.get("SELECT * FROM guest_profiles WHERE user_id = ?", [ctx.user.id]);
  const preferences = await db.all(
    "SELECT * FROM guest_preferences WHERE user_id = ? ORDER BY category ASC, created_at DESC",
    [ctx.user.id],
  );
  const memories = await db.all(
    "SELECT * FROM guest_memories WHERE user_id = ? ORDER BY created_at DESC",
    [ctx.user.id],
  );
  const consents = await db.all(
    "SELECT * FROM consent_records WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
    [ctx.user.id],
  );
  const reservations = await db.all(
    `SELECT r.*, p.name as property_name, p.location as property_location, p.slug as property_slug, p.image_url
     FROM reservations r
     JOIN properties p ON p.id = r.property_id
     WHERE r.user_id = ?
     ORDER BY r.check_in ASC`,
    [ctx.user.id],
  );

  return NextResponse.json({
    user: ctx.user,
    profile,
    preferences,
    memories,
    consents,
    reservations,
  });
}

export async function PUT(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      action?: string;
      homeCity?: string;
      profile?: Record<string, unknown>;
      preferences?: Array<{
        id?: string;
        category: string;
        key_name: string;
        value_text: string;
        source?: string;
        confidence?: string;
        temporal_type?: string;
        is_confirmed?: boolean;
        consent_share_with_properties?: boolean;
        is_sensitive?: boolean;
      }>;
      memories?: Array<{
        memory_text: string;
        category?: string;
        consent_share?: boolean;
      }>;
      onboardingMethod?: "manual" | "ai_prompt" | "ai_connected";
      preferenceId?: string;
      consentShare?: boolean;
      memoryId?: string;
      shareAllWithProperties?: boolean;
      sensitiveWellnessConsent?: boolean;
    };

    const db = await getDbAsync();
    const now = new Date().toISOString();

    if (body.action === "update_home_city") {
      await db.run(
        "UPDATE guest_profiles SET home_city = ?, updated_at = ? WHERE user_id = ?",
        [(body.homeCity || "").trim(), now, ctx.user.id],
      );
      return NextResponse.json({ ok: true });
    }

    if (body.action === "toggle_preference_share" && body.preferenceId) {
      await db.run(
        "UPDATE guest_preferences SET consent_share_with_properties = ?, updated_at = ? WHERE id = ? AND user_id = ?",
        [body.consentShare ? 1 : 0, now, body.preferenceId, ctx.user.id],
      );
      return NextResponse.json({ ok: true });
    }

    if (body.action === "delete_preference" && body.preferenceId) {
      await db.run("DELETE FROM guest_preferences WHERE id = ? AND user_id = ?", [
        body.preferenceId,
        ctx.user.id,
      ]);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "delete_memory" && body.memoryId) {
      await db.run("DELETE FROM guest_memories WHERE id = ? AND user_id = ?", [
        body.memoryId,
        ctx.user.id,
      ]);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_global_sharing") {
      await db.run(
        "UPDATE guest_profiles SET share_profile_with_properties = ?, sensitive_wellness_consent = ?, updated_at = ? WHERE user_id = ?",
        [
          body.shareAllWithProperties ? 1 : 0,
          body.sensitiveWellnessConsent ? 1 : 0,
          now,
          ctx.user.id,
        ],
      );
      await db.run(
        "INSERT INTO consent_records (id, user_id, consent_type, scope, granted, created_at) VALUES (?, ?, 'profile_sharing_update', ?, ?, ?)",
        [
          generateId("cons"),
          ctx.user.id,
          `Property sharing: ${Boolean(body.shareAllWithProperties)}, Sensitive wellness: ${Boolean(body.sensitiveWellnessConsent)}`,
          body.shareAllWithProperties ? 1 : 0,
          now,
        ],
      );
      return NextResponse.json({ ok: true });
    }

    if (body.action === "add_preference" && body.preferences?.[0]) {
      const p = body.preferences[0];
      const id = generateId("pref");
      await db.run(
        `INSERT INTO guest_preferences (id, user_id, category, key_name, value_text, source, confidence, temporal_type, is_confirmed, consent_share_with_properties, is_sensitive, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          ctx.user.id,
          p.category || "Personal Touch",
          p.key_name,
          p.value_text,
          p.source || "manual",
          p.confidence || "confirmed",
          p.temporal_type || "ongoing",
          p.is_confirmed === false ? 0 : 1,
          p.consent_share_with_properties === false ? 0 : 1,
          p.is_sensitive ? 1 : 0,
          now,
          now,
        ],
      );
      return NextResponse.json({ ok: true, id });
    }

    if (body.action === "add_memory" && body.memories?.[0]) {
      const m = body.memories[0];
      const id = generateId("memn");
      await db.run(
        `INSERT INTO guest_memories (id, user_id, memory_text, category, source, approved, consent_share, created_at)
         VALUES (?, ?, ?, ?, 'manual', 1, ?, ?)`,
        [id, ctx.user.id, m.memory_text, m.category || "Personal Touch", m.consent_share === false ? 0 : 1, now],
      );
      return NextResponse.json({ ok: true, id });
    }

    const prof = body.profile || {};
    const existingProf = await db.get("SELECT id FROM guest_profiles WHERE user_id = ?", [
      ctx.user.id,
    ]);

    if (existingProf) {
      await db.run(
        `UPDATE guest_profiles SET
          onboarding_method = COALESCE(?, onboarding_method),
          onboarding_completed = 1,
          home_city = ?,
          preferred_language = ?,
          age_range = ?,
          occupation = ?,
          phone = ?,
          travel_purpose = ?,
          travel_companion = ?,
          travel_frequency = ?,
          preferred_category = ?,
          preferred_destinations = ?,
          preferred_stay_length = ?,
          summary_bio = ?,
          sensitive_wellness_consent = ?,
          share_profile_with_properties = ?,
          updated_at = ?
         WHERE user_id = ?`,
        [
          body.onboardingMethod ?? "manual",
          String(prof.home_city ?? ""),
          String(prof.preferred_language ?? "English"),
          String(prof.age_range ?? ""),
          String(prof.occupation ?? ""),
          String(prof.phone ?? ""),
          String(prof.travel_purpose ?? ""),
          String(prof.travel_companion ?? ""),
          String(prof.travel_frequency ?? ""),
          String(prof.preferred_category ?? ""),
          String(prof.preferred_destinations ?? ""),
          String(prof.preferred_stay_length ?? ""),
          String(prof.summary_bio ?? ""),
          prof.sensitive_wellness_consent ? 1 : 0,
          prof.share_profile_with_properties === false ? 0 : 1,
          now,
          ctx.user.id,
        ],
      );
    }

    if (Array.isArray(body.preferences) && body.preferences.length > 0) {
      await db.run("DELETE FROM guest_preferences WHERE user_id = ? AND source = 'manual'", [
        ctx.user.id,
      ]);
      for (const p of body.preferences) {
        if (!p.value_text || !p.value_text.trim()) continue;
        await db.run(
          `INSERT INTO guest_preferences (id, user_id, category, key_name, value_text, source, confidence, temporal_type, is_confirmed, consent_share_with_properties, is_sensitive, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            generateId("pref"),
            ctx.user.id,
            p.category,
            p.key_name,
            p.value_text.trim(),
            p.source || "manual",
            p.confidence || "confirmed",
            p.temporal_type || "ongoing",
            1,
            p.consent_share_with_properties === false ? 0 : 1,
            p.is_sensitive ? 1 : 0,
            now,
            now,
          ],
        );
      }
    }

    if (Array.isArray(body.memories) && body.memories.length > 0) {
      await db.run("DELETE FROM guest_memories WHERE user_id = ? AND source = 'manual'", [
        ctx.user.id,
      ]);
      for (const m of body.memories) {
        if (!m.memory_text.trim()) continue;
        await db.run(
          `INSERT INTO guest_memories (id, user_id, memory_text, category, source, approved, consent_share, created_at)
           VALUES (?, ?, ?, ?, 'manual', 1, ?, ?)`,
          [
            generateId("memn"),
            ctx.user.id,
            m.memory_text.trim(),
            m.category || "Personal Touch",
            m.consent_share === false ? 0 : 1,
            now,
          ],
        );
      }
    }

    await db.run(
      "INSERT INTO consent_records (id, user_id, consent_type, scope, granted, created_at) VALUES (?, ?, 'onboarding_profile_save', ?, 1, ?)",
      [
        generateId("cons"),
        ctx.user.id,
        `Profile saved via ${body.onboardingMethod || "manual"}`,
        now,
      ],
    );

    await writeAuditLog({
      actorUserId: ctx.user.id,
      actorRole: ctx.user.role,
      action: "hospitality_profile_saved",
      targetType: "guest_profile",
      targetId: ctx.user.id,
      details: { method: body.onboardingMethod || "manual" },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: "Unable to save hospitality profile.", detail: String(err) },
      { status: 500 },
    );
  }
}
