import { NextResponse } from "next/server";
import { parseAIProfileResponse } from "@/lib/ai-engine";
import { getAuthContext } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { generateId } from "@/lib/security";

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: "Please sign in to import your hospitality profile." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      rawResponse?: string;
      method?: "copy_paste" | "connected_ai";
      provider?: string;
    };

    const raw = (body.rawResponse || "").trim();
    if (raw.length < 15) {
      return NextResponse.json(
        { error: "Please paste a complete AI-generated hospitality profile response." },
        { status: 400 },
      );
    }

    const candidates = await parseAIProfileResponse(raw);
    const sessionId = generateId("ais");
    const db = await getDbAsync();

    await db.run(
      `INSERT INTO ai_import_sessions (id, user_id, method, provider, raw_input, parsed_items_json, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending_review', ?)`,
      [
        sessionId,
        ctx.user.id,
        body.method || "copy_paste",
        body.provider || "external_ai",
        raw,
        JSON.stringify(candidates),
        new Date().toISOString(),
      ],
    );

    return NextResponse.json({
      sessionId,
      candidates,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to parse AI profile response.", detail: String(err) },
      { status: 500 },
    );
  }
}
