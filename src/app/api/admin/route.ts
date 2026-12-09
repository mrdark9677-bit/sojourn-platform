import { NextResponse } from "next/server";
import { getAIProviderStatus, readAISecret } from "@/lib/ai-engine";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { getPostgresConnectionString } from "@/lib/db-driver";
import { getPlacesIntegrationStatus } from "@/lib/places";
import { generateId } from "@/lib/security";
import { MembershipStatus } from "@/lib/types";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: "Sojourn Administrator access required." }, { status: 403 });
  }

  const db = await getDbAsync();

  const members = await db.all(
    `SELECT u.id, u.email, u.full_name, u.role, u.created_at,
            gp.home_city, gp.onboarding_completed,
            m.id as membership_id, m.status as membership_status, m.plan_id, m.renewal_date,
            m.surprises_allocation, m.surprises_used,
            p.name as plan_name
     FROM users u
     LEFT JOIN guest_profiles gp ON gp.user_id = u.id
     LEFT JOIN memberships m ON m.user_id = u.id
     LEFT JOIN membership_plans p ON p.id = m.plan_id
     ORDER BY u.created_at DESC`,
  );

  const guestProfiles = await db.all(
    `SELECT gp.*, u.full_name, u.email,
            (SELECT COUNT(*) FROM guest_preferences pr WHERE pr.user_id = gp.user_id) as pref_count
     FROM guest_profiles gp
     JOIN users u ON u.id = gp.user_id
     ORDER BY gp.updated_at DESC`,
  );

  const plans = await db.all("SELECT * FROM membership_plans ORDER BY annual_price_cents ASC");
  const properties = await db.all("SELECT * FROM properties ORDER BY country ASC, name ASC");
  const services = await db.all(
    `SELECT ps.*, p.name as property_name
     FROM property_services ps
     JOIN properties p ON p.id = ps.property_id`,
  );
  const experiences = await db.all(
    `SELECT e.*, p.name as property_name
     FROM experiences e
     JOIN properties p ON p.id = e.property_id`,
  );
  const requests = await db.all(
    `SELECT r.*, u.full_name as user_name,
            COALESCE(p.name, r.target_property_name, 'Sojourn Partner Network') as property_name
     FROM service_requests r
     JOIN users u ON u.id = r.user_id
     LEFT JOIN properties p ON p.id = r.property_id
     ORDER BY r.created_at DESC`,
  );
  const reservations = await db.all(
    `SELECT res.*, u.full_name as guest_name, u.email as guest_email, p.name as property_name
     FROM reservations res
     JOIN users u ON u.id = res.user_id
     JOIN properties p ON p.id = res.property_id
     ORDER BY res.created_at DESC`,
  );
  const conversations = await db.all(
    `SELECT c.*, u.full_name as user_name, u.email as user_email,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) as message_count
     FROM conversations c
     LEFT JOIN users u ON u.id = c.user_id
     ORDER BY c.updated_at DESC LIMIT 30`,
  );
  const aiUsageLogs = await db.all(
    "SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT 40",
  );
  const settings = await db.all("SELECT * FROM site_settings");
  const auditLogs = await db.all("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 40");

  return NextResponse.json({
    members,
    guestProfiles,
    plans,
    properties,
    services,
    experiences,
    requests,
    reservations,
    conversations,
    aiUsageLogs,
    settings,
    auditLogs,
    integrations: {
      ai: await getAIProviderStatus(),
      places: await getPlacesIntegrationStatus(),
      databaseDialect: db.dialect,
      postgresConfigured: Boolean(getPostgresConnectionString()),
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      smtpConfigured: Boolean(process.env.SMTP_HOST?.trim()),
    },
  });
}

export async function PATCH(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: "Sojourn Administrator access required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      action:
        | "update_membership"
        | "update_plan"
        | "update_setting"
        | "update_ai_secret"
        | "test_gemini"
        | "toggle_service"
        | "add_service"
        | "toggle_property"
        | "add_property";
      userId?: string;
      status?: MembershipStatus;
      surprisesAllocation?: number;
      planId?: string;
      annualPriceCents?: number;
      surprisesPerYear?: number;
      settingKey?: string;
      settingValue?: string;
      secretKey?: "gemini_api_key" | "openai_api_key" | "anthropic_api_key" | "google_maps_api_key";
      secretValue?: string;
      serviceId?: string;
      available?: boolean;
      propertyId?: string;
      title?: string;
      category?: string;
      description?: string;
      name?: string;
      city?: string;
      country?: string;
      location?: string;
      partnerGroup?: string;
      tier?: string;
      landmarkNotes?: string;
    };

    const db = await getDbAsync();
    const now = new Date().toISOString();

    if (body.action === "update_membership" && body.userId) {
      const renewal =
        body.status === "active"
          ? new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
          : null;

      await db.run(
        `UPDATE memberships
         SET status = COALESCE(?, status),
             surprises_allocation = COALESCE(?, surprises_allocation),
             renewal_date = COALESCE(?, renewal_date),
             updated_at = ?
         WHERE user_id = ?`,
        [body.status ?? null, body.surprisesAllocation ?? null, renewal, now, body.userId],
      );

      if (body.status === "active") {
        await db.run("UPDATE users SET role = 'member' WHERE id = ? AND role = 'guest'", [
          body.userId,
        ]);
      }

      await writeAuditLog({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        action: "admin_updated_membership",
        targetType: "user",
        targetId: body.userId,
        details: { status: body.status, surprisesAllocation: body.surprisesAllocation },
      });

      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_plan" && body.planId) {
      await db.run(
        `UPDATE membership_plans
         SET annual_price_cents = COALESCE(?, annual_price_cents),
             surprises_per_year = COALESCE(?, surprises_per_year),
             updated_at = ?
         WHERE id = ?`,
        [body.annualPriceCents ?? null, body.surprisesPerYear ?? null, now, body.planId],
      );

      await writeAuditLog({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        action: "admin_updated_plan",
        targetType: "membership_plan",
        targetId: body.planId,
        details: { annualPriceCents: body.annualPriceCents, surprisesPerYear: body.surprisesPerYear },
      });

      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_setting" && body.settingKey) {
      await db.run(
        "INSERT INTO site_settings (key, value_text, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_text = excluded.value_text, updated_at = excluded.updated_at",
        [body.settingKey, body.settingValue ?? "", now],
      );

      await writeAuditLog({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        action: "admin_updated_setting",
        targetType: "site_setting",
        targetId: body.settingKey,
      });

      return NextResponse.json({ ok: true });
    }

    if (
      body.action === "update_ai_secret" &&
      body.secretKey &&
      ["gemini_api_key", "openai_api_key", "anthropic_api_key", "google_maps_api_key"].includes(
        body.secretKey,
      )
    ) {
      const trimmed = (body.secretValue || "").trim();
      if (!trimmed) {
        await db.run("DELETE FROM server_secrets WHERE key = ?", [body.secretKey]);
      } else {
        await db.run(
          "INSERT INTO server_secrets (key, value_text, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_text = excluded.value_text, updated_at = excluded.updated_at",
          [body.secretKey, trimmed, now],
        );
      }
      await writeAuditLog({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        action: "admin_updated_secret_key",
        targetType: "server_secret",
        targetId: body.secretKey,
        details: { configured: Boolean(trimmed) },
      });
      return NextResponse.json({ ok: true, ai: await getAIProviderStatus() });
    }

    if (body.action === "test_gemini") {
      const geminiKey = await readAISecret("GEMINI_API_KEY", "gemini_api_key");
      const status = await getAIProviderStatus();
      if (!geminiKey) {
        return NextResponse.json(
          { ok: false, error: "No Gemini API key is configured on the server yet." },
          { status: 400 },
        );
      }
      const started = Date.now();
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(status.geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Reply with OK." }] }],
            generationConfig: { maxOutputTokens: 16 },
          }),
        },
      );
      const latency = Date.now() - started;
      if (!res.ok) {
        const errText = await res.text().catch(() => `HTTP ${res.status}`);
        await db.run(
          `INSERT INTO ai_usage_logs (id, user_id, provider, model, status, latency_ms, prompt_chars, error_message, created_at)
           VALUES (?, ?, 'gemini', ?, 'error', ?, 14, ?, ?)`,
          [generateId("aiu"), ctx.user.id, status.geminiModel, latency, errText.slice(0, 300), now],
        );
        return NextResponse.json(
          { ok: false, error: `Gemini rejected request (${res.status}). Check AI Usage logs.` },
          { status: 502 },
        );
      }
      await db.run(
        `INSERT INTO ai_usage_logs (id, user_id, provider, model, status, latency_ms, prompt_chars, error_message, created_at)
         VALUES (?, ?, 'gemini', ?, 'success', ?, 14, NULL, ?)`,
        [generateId("aiu"), ctx.user.id, status.geminiModel, latency, now],
      );
      return NextResponse.json({ ok: true, model: status.geminiModel, latencyMs: latency });
    }

    if (body.action === "toggle_service" && body.serviceId) {
      await db.run("UPDATE property_services SET available = ? WHERE id = ?", [
        body.available ? 1 : 0,
        body.serviceId,
      ]);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "add_service" && body.propertyId && body.title) {
      const id = generateId("svc");
      await db.run(
        `INSERT INTO property_services (id, property_id, title, category, description, member_only, available, lead_time_hours)
         VALUES (?, ?, ?, ?, ?, 1, 1, 6)`,
        [id, body.propertyId, body.title, body.category || "Concierge", body.description || ""],
      );
      return NextResponse.json({ ok: true, id });
    }

    if (body.action === "toggle_property" && body.propertyId) {
      await db.run("UPDATE properties SET active = ? WHERE id = ?", [
        body.available ? 1 : 0,
        body.propertyId,
      ]);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "add_property" && body.name && body.city) {
      const id = generateId("prop");
      const slug = `${body.name}-${body.city}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      await db.run(
        `INSERT INTO properties (id, slug, name, location, city, country, region, category, partner_group, tier, landmark_notes, has_sojourn_discount, is_demonstration, tagline, description, image_url, gallery_urls_json, amenities_json, room_features_json, rooms_json, dining_highlights_json, wellness_highlights_json, tags_json, active)
         VALUES (?, ?, ?, ?, ?, ?, 'Custom Partner', 'Partner Property', ?, ?, ?, 1, 1, ?, ?, '/images/property-mallorca.jpg', '[]', '["Concierge","Chauffeur"]', '["Quiet Wing"]', '[]', '["Private Dining"]', '["Spa"]', ?, 1)`,
        [
          id,
          slug,
          body.name.trim(),
          body.location?.trim() || `${body.city.trim()}, ${body.country?.trim() || "India"}`,
          body.city.trim(),
          body.country?.trim() || "India",
          body.partnerGroup?.trim() || "Sojourn Partner",
          body.tier?.trim() || "Signature",
          body.landmarkNotes?.trim() || "",
          body.description?.trim() || "Curated Sojourn partner hotel.",
          body.description?.trim() || "Curated Sojourn partner hotel.",
          JSON.stringify([body.city.trim().toLowerCase(), "partner", "quiet"]),
        ],
      );
      await writeAuditLog({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        action: "admin_added_property",
        targetType: "property",
        targetId: id,
        details: { name: body.name, city: body.city },
      });
      return NextResponse.json({ ok: true, id });
    }

    return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: "Admin update failed.", detail: String(err) }, { status: 500 });
  }
}
