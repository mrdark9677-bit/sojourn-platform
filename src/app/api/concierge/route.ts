import { NextResponse } from "next/server";
import { getAIProviderStatus } from "@/lib/ai-engine";
import { getAuthContext } from "@/lib/auth";
import { getDbAsync } from "@/lib/db";
import { getPlacesIntegrationStatus } from "@/lib/places";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateId } from "@/lib/security";
import { generateSojoReply } from "@/lib/sojo-concierge";

export async function GET() {
  const ctx = await getAuthContext();
  const providerStatus = await getAIProviderStatus();
  const placesStatus = await getPlacesIntegrationStatus();

  if (!ctx.user) {
    return NextResponse.json({
      providerStatus,
      placesStatus,
      membershipStatus: "visitor",
      homeCity: null,
      conversations: [],
      messages: [],
    });
  }

  const db = await getDbAsync();
  const conversations = await db.all<{ id: string }>(
    "SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 10",
    [ctx.user.id],
  );

  const messages =
    conversations.length > 0
      ? await db.all(
          "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
          [conversations[0].id],
        )
      : [];

  return NextResponse.json({
    providerStatus,
    placesStatus,
    membershipStatus: ctx.effectiveMembershipStatus,
    homeCity: ctx.homeCity,
    conversations,
    activeConversationId: conversations[0]?.id ?? null,
    messages,
  });
}

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  const rlKey = ctx.user ? `concierge:u:${ctx.user.id}` : `concierge:ip:${getClientIp(req)}`;
  const rl = checkRateLimit({ key: rlKey, limit: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Concierge rate limit reached. Please wait ${rl.resetInSeconds}s before sending another message.` },
      { status: 429 },
    );
  }

  try {
    const body = (await req.json()) as {
      message?: string;
      propertyId?: string | null;
      conversationId?: string | null;
    };

    const message = (body.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Please enter a message for Sojo." }, { status: 400 });
    }
    if (message.length > 4000) {
      return NextResponse.json({ error: "Message is too long (maximum 4,000 characters)." }, { status: 400 });
    }

    const db = await getDbAsync();
    const now = new Date().toISOString();
    let conversationId = body.conversationId || null;

    let history: Array<{ sender: string; content: string }> = [];
    if (ctx.user) {
      if (!conversationId) {
        conversationId = generateId("conv");
        await db.run(
          "INSERT INTO conversations (id, user_id, property_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
          [conversationId, ctx.user.id, body.propertyId ?? null, message.slice(0, 48), now, now],
        );
      } else {
        history = await db.all<{ sender: string; content: string }>(
          "SELECT sender, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
          [conversationId],
        );

        await db.run(
          "UPDATE conversations SET updated_at = ?, property_id = COALESCE(?, property_id) WHERE id = ?",
          [now, body.propertyId ?? null, conversationId],
        );
      }

      await db.run(
        "INSERT INTO messages (id, conversation_id, sender, content, created_at) VALUES (?, ?, 'guest', ?, ?)",
        [generateId("msg"), conversationId, message, now],
      );
    }

    const sojo = await generateSojoReply({
      message,
      userId: ctx.user?.id ?? null,
      userName: ctx.user?.full_name ?? null,
      membershipStatus: ctx.effectiveMembershipStatus,
      propertyId: body.propertyId ?? null,
      conversationHistory: history,
    });

    if (ctx.user && conversationId) {
      await db.run(
        "INSERT INTO messages (id, conversation_id, sender, content, metadata_json, created_at) VALUES (?, ?, 'sojo', ?, ?, ?)",
        [
          generateId("msg"),
          conversationId,
          sojo.reply,
          JSON.stringify({
            suggestedActions: sojo.suggestedActions,
            hotels: sojo.hotels || [],
            providerMode: sojo.providerMode,
            activeProvider: sojo.activeProvider,
            placesMode: sojo.placesMode,
          }),
          new Date().toISOString(),
        ],
      );
    }

    return NextResponse.json({
      conversationId,
      ...sojo,
    });
  } catch (err) {
    return NextResponse.json({ error: "Sojo was unable to respond.", detail: String(err) }, { status: 500 });
  }
}
