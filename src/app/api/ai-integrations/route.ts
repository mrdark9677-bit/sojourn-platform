import { NextResponse } from "next/server";
import { getAIProviderStatus, parseAIProfileResponse } from "@/lib/ai-engine";
import { getAuthContext, writeAuditLog } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";

export async function GET() {
  const ctx = await getAuthContext();
  const providerStatus = await getAIProviderStatus();

  if (!ctx.user) {
    return NextResponse.json({
      providerStatus,
      integrations: [],
    });
  }

  const db = await getDbAsync();
  const integrations = await db.all(
    "SELECT * FROM ai_integrations WHERE user_id = ?",
    [ctx.user.id],
  );

  return NextResponse.json({
    providerStatus,
    integrations,
  });
}

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      provider: "openai" | "anthropic" | "gemini";
      consentGranted: boolean;
      sharedCategories: string[];
      sampleContextInput?: string;
    };

    if (!body.consentGranted || !body.sharedCategories?.length) {
      return NextResponse.json(
        { error: "Explicit consent and at least one shared category are required." },
        { status: 400 },
      );
    }

    const db = await getDbAsync();
    const now = new Date().toISOString();
    const id = generateId("aii");
    const providerStatus = await getAIProviderStatus();
    const isLiveConfigured =
      (body.provider === "openai" && providerStatus.openaiConfigured) ||
      (body.provider === "anthropic" && providerStatus.anthropicConfigured) ||
      (body.provider === "gemini" && providerStatus.geminiConfigured);

    const connectionMode = isLiveConfigured ? "api_authorised" : "demonstration_sandbox";

    await db.run(
      `INSERT INTO ai_integrations (id, user_id, provider, connection_mode, status, shared_categories_json, consent_granted, connected_at)
       VALUES (?, ?, ?, ?, 'connected', ?, 1, ?)`,
      [id, ctx.user.id, body.provider, connectionMode, JSON.stringify(body.sharedCategories), now],
    );

    await db.run(
      "INSERT INTO consent_records (id, user_id, consent_type, scope, granted, created_at) VALUES (?, ?, 'ai_provider_connect', ?, 1, ?)",
      [
        generateId("cons"),
        ctx.user.id,
        `Provider: ${body.provider}, Categories: ${body.sharedCategories.join(", ")}`,
        now,
      ],
    );

    const payload =
      body.sampleContextInput?.trim() ||
      `Travel Habits | Purpose: Leisure & quiet creative retreats | [CONFIRMED]
Room | Atmosphere: Quiet upper floor with natural daylight | [CONFIRMED]
Food & Dining | Arrival Beverage: Herbal or green tea | [SUGGESTION]
Hospitality | Service Style: Discreet recognition without intrusion | [PATTERN]`;

    const candidates = await parseAIProfileResponse(payload);

    await writeAuditLog({
      actorUserId: ctx.user.id,
      actorRole: ctx.user.role,
      action: "ai_provider_connected",
      targetType: "ai_integration",
      targetId: id,
      details: { provider: body.provider, mode: connectionMode },
    });

    return NextResponse.json({
      integrationId: id,
      connectionMode,
      isLiveConfigured,
      candidates,
    });
  } catch (err) {
    return NextResponse.json({ error: "Connection failed.", detail: String(err) }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const deleteImported = searchParams.get("deleteImported") === "true";

  const db = await getDbAsync();
  const now = new Date().toISOString();

  await db.run(
    "UPDATE ai_integrations SET status = 'revoked', consent_granted = 0, revoked_at = ? WHERE user_id = ? AND status = 'connected'",
    [now, ctx.user.id],
  );

  if (deleteImported) {
    await db.run(
      "DELETE FROM guest_preferences WHERE user_id = ? AND source IN ('ai_connected', 'ai_import')",
      [ctx.user.id],
    );
    await db.run("DELETE FROM ai_import_sessions WHERE user_id = ?", [ctx.user.id]);
  }

  await db.run(
    "INSERT INTO consent_records (id, user_id, consent_type, scope, granted, created_at) VALUES (?, ?, 'ai_provider_revoked', ?, 0, ?)",
    [
      generateId("cons"),
      ctx.user.id,
      deleteImported ? "Disconnected & deleted imported AI preferences" : "Disconnected AI provider",
      now,
    ],
  );

  await writeAuditLog({
    actorUserId: ctx.user.id,
    actorRole: ctx.user.role,
    action: "ai_provider_revoked",
    targetType: "user",
    targetId: ctx.user.id,
    details: { deleteImported },
  });

  return NextResponse.json({ ok: true, deletedImported: deleteImported });
}
