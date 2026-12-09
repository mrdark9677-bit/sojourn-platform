import { getAIProviderStatus, readAISecret } from "./ai-engine";
import { getDbAsync } from "./db";
import { haversineKm, KNOWN_LANDMARKS, searchRealWorldHotelsNearQuery } from "./places";
import { generateId } from "./security";
import { MembershipStatus, PropertyServiceRecord } from "./types";

export interface SojoHotelCard {
  id: string;
  name: string;
  group: string;
  tier: string;
  corridor: string;
  highlight: string;
  hasSojournDiscount: boolean;
  discountLabel?: string;
  isExternalListing?: boolean;
  distanceKm?: number | null;
  slug?: string;
}

export interface SojoResponse {
  reply: string;
  providerMode: "live_api" | "demonstration";
  activeProvider?: string;
  placesMode?: "live_google_places" | "database_landmark_matching";
  hotels?: SojoHotelCard[];
  savedPreferenceNotice?: string;
  suggestedActions: Array<{
    label: string;
    type: "create_request" | "navigate" | "prompt";
    payload?: Record<string, string>;
  }>;
  createdRequestId?: string;
}

async function logAIUsage(params: {
  userId: string | null;
  provider: string;
  model: string;
  status: "success" | "error";
  latencyMs: number;
  promptChars: number;
  errorMessage?: string;
}) {
  try {
    const db = await getDbAsync();
    await db.run(
      `INSERT INTO ai_usage_logs (id, user_id, provider, model, status, latency_ms, prompt_chars, error_message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateId("aiu"),
        params.userId,
        params.provider,
        params.model,
        params.status,
        params.latencyMs,
        params.promptChars,
        params.errorMessage ?? null,
        new Date().toISOString(),
      ],
    );
  } catch {
    // non-fatal logging
  }
}

async function callLiveLLM(params: {
  userId: string | null;
  systemPrompt: string;
  history: Array<{ sender: string; content: string }>;
  userMessage: string;
}): Promise<{ text: string; provider: string; model: string; errorNote?: string } | null> {
  const status = await getAIProviderStatus();
  const geminiKey = await readAISecret("GEMINI_API_KEY", "gemini_api_key");
  const openaiKey = await readAISecret("OPENAI_API_KEY", "openai_api_key");
  const anthropicKey = await readAISecret("ANTHROPIC_API_KEY", "anthropic_api_key");

  // Build ordered provider attempts respecting admin preference
  const order = Array.from(
    new Set([status.preferredProvider, "gemini", "openai", "anthropic"]),
  );

  for (const prov of order) {
    if (prov === "gemini" && geminiKey) {
      const started = Date.now();
      try {
        const contents = [
          ...params.history.slice(-10).map((m) => ({
            role: m.sender === "guest" ? "user" : "model",
            parts: [{ text: m.content }],
          })),
          { role: "user", parts: [{ text: params.userMessage }] },
        ];
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(status.geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: params.systemPrompt }] },
              contents,
              generationConfig: { temperature: 0.4, maxOutputTokens: 750 },
            }),
          },
        );
        const latency = Date.now() - started;
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (text) {
            await logAIUsage({
              userId: params.userId,
              provider: "gemini",
              model: status.geminiModel,
              status: "success",
              latencyMs: latency,
              promptChars: params.systemPrompt.length + params.userMessage.length,
            });
            return { text, provider: "gemini", model: status.geminiModel };
          }
        } else {
          const errText = await res.text().catch(() => `HTTP ${res.status}`);
          await logAIUsage({
            userId: params.userId,
            provider: "gemini",
            model: status.geminiModel,
            status: "error",
            latencyMs: latency,
            promptChars: params.systemPrompt.length + params.userMessage.length,
            errorMessage: errText.slice(0, 300),
          });
        }
      } catch (err) {
        await logAIUsage({
          userId: params.userId,
          provider: "gemini",
          model: status.geminiModel,
          status: "error",
          latencyMs: Date.now() - started,
          promptChars: params.systemPrompt.length + params.userMessage.length,
          errorMessage: String(err).slice(0, 300),
        });
      }
    }

    if (prov === "openai" && openaiKey) {
      const started = Date.now();
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: status.openaiModel,
            messages: [
              { role: "system", content: params.systemPrompt },
              ...params.history.slice(-10).map((m) => ({
                role: m.sender === "guest" ? ("user" as const) : ("assistant" as const),
                content: m.content,
              })),
              { role: "user", content: params.userMessage },
            ],
            temperature: 0.4,
            max_tokens: 750,
          }),
        });
        const latency = Date.now() - started;
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const text = data.choices?.[0]?.message?.content?.trim();
          if (text) {
            await logAIUsage({
              userId: params.userId,
              provider: "openai",
              model: status.openaiModel,
              status: "success",
              latencyMs: latency,
              promptChars: params.systemPrompt.length + params.userMessage.length,
            });
            return { text, provider: "openai", model: status.openaiModel };
          }
        } else {
          const errText = await res.text().catch(() => `HTTP ${res.status}`);
          await logAIUsage({
            userId: params.userId,
            provider: "openai",
            model: status.openaiModel,
            status: "error",
            latencyMs: latency,
            promptChars: params.systemPrompt.length + params.userMessage.length,
            errorMessage: errText.slice(0, 300),
          });
        }
      } catch (err) {
        await logAIUsage({
          userId: params.userId,
          provider: "openai",
          model: status.openaiModel,
          status: "error",
          latencyMs: Date.now() - started,
          promptChars: params.systemPrompt.length + params.userMessage.length,
          errorMessage: String(err).slice(0, 300),
        });
      }
    }

    if (prov === "anthropic" && anthropicKey) {
      const started = Date.now();
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": anthropicKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: status.anthropicModel,
            max_tokens: 750,
            system: params.systemPrompt,
            messages: [
              ...params.history.slice(-10).map((m) => ({
                role: m.sender === "guest" ? ("user" as const) : ("assistant" as const),
                content: m.content,
              })),
              { role: "user", content: params.userMessage },
            ],
          }),
        });
        const latency = Date.now() - started;
        if (res.ok) {
          const data = (await res.json()) as {
            content?: Array<{ text?: string }>;
          };
          const text = data.content?.[0]?.text?.trim();
          if (text) {
            await logAIUsage({
              userId: params.userId,
              provider: "anthropic",
              model: status.anthropicModel,
              status: "success",
              latencyMs: latency,
              promptChars: params.systemPrompt.length + params.userMessage.length,
            });
            return { text, provider: "anthropic", model: status.anthropicModel };
          }
        }
      } catch {
        // fall through
      }
    }
  }

  return null;
}

export async function generateSojoReply(params: {
  message: string;
  userId: string | null;
  userName: string | null;
  membershipStatus: MembershipStatus;
  propertyId: string | null;
  conversationHistory?: Array<{ sender: string; content: string }>;
  createRequestRequested?: boolean;
}): Promise<SojoResponse> {
  const db = await getDbAsync();

  const properties = await db.all<Record<string, unknown>>(
    "SELECT * FROM properties WHERE active = 1",
  );

  const history = params.conversationHistory || [];
  const historyText = history
    .slice(-8)
    .map((m) => `${m.sender.toUpperCase()}: ${m.content}`)
    .join("\n");

  const combinedContextLower = `${historyText}\n${params.message}`.toLowerCase();
  const lower = params.message.toLowerCase();

  // Retrieve guest's Home City, Preferences, Membership, Surprises, and Upcoming Stays
  const profileRow = params.userId
    ? await db.get<{ home_city: string | null; summary_bio: string | null }>(
        "SELECT home_city, summary_bio FROM guest_profiles WHERE user_id = ?",
        [params.userId],
      )
    : undefined;

  const membershipRow = params.userId
    ? await db.get<{
        status: string;
        plan_id: string | null;
        renewal_date: string | null;
        surprises_allocation: number;
        surprises_used: number;
        plan_name: string | null;
      }>(
        `SELECT m.status, m.plan_id, m.renewal_date, m.surprises_allocation, m.surprises_used, p.name as plan_name
         FROM memberships m
         LEFT JOIN membership_plans p ON p.id = m.plan_id
         WHERE m.user_id = ?`,
        [params.userId],
      )
    : undefined;

  const prefs = params.userId
    ? await db.all<{ category: string; key_name: string; value_text: string }>(
        "SELECT category, key_name, value_text FROM guest_preferences WHERE user_id = ? AND is_confirmed = 1",
        [params.userId],
      )
    : [];

  const activeReservation = params.userId
    ? await db.get<Record<string, unknown>>(
        `SELECT r.*, p.name as property_name, p.location as property_location
         FROM reservations r
         JOIN properties p ON p.id = r.property_id
         WHERE r.user_id = ?
         ORDER BY r.check_in ASC LIMIT 1`,
        [params.userId],
      )
    : undefined;

  const isActiveMember = params.membershipStatus === "active";
  const homeCity = profileRow?.home_city?.trim() || null;

  // Handle "Remember that I prefer..." explicit preference capture
  let savedPreferenceNotice: string | undefined;
  const rememberMatch = params.message.match(
    /\b(?:remember that i prefer|remember i prefer|save preference|note that i prefer|i always prefer)\s+(.+)/i,
  );
  if (rememberMatch && rememberMatch[1]) {
    const rawPref = rememberMatch[1].replace(/[.!?]+$/, "").trim();
    if (params.userId && rawPref.length >= 3) {
      const prefLower = rawPref.toLowerCase();
      let category = "Personal Touch";
      let keyName = "Saved Concierge Preference";
      if (/quiet|room|floor|pillow|bed|view|light|temp/.test(prefLower)) {
        category = "Room";
        keyName = "Room Preference";
      } else if (/tea|chai|coffee|diet|food|breakfast|dinner/.test(prefLower)) {
        category = "Food & Dining";
        keyName = "Dining & Beverage";
      } else if (/spa|wellness|massage|sauna|sleep/.test(prefLower)) {
        category = "Wellness";
        keyName = "Wellness Preference";
      }

      const now = new Date().toISOString();
      await db.run(
        `INSERT INTO guest_preferences (id, user_id, category, key_name, value_text, source, confidence, temporal_type, is_confirmed, consent_share_with_properties, is_sensitive, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'concierge', 'confirmed', 'ongoing', 1, 1, 0, ?, ?)`,
        [generateId("pref"), params.userId, category, keyName, rawPref, now, now],
      );
      savedPreferenceNotice = `Saved to your Hospitality Profile (${category}): "${rawPref}"`;
      prefs.push({ category, key_name: keyName, value_text: rawPref });
    }
  }

  // Real-World Place & Property Database Retrieval (prioritizes Sojourn DB, enriches with Google Places if configured)
  const placeLookup = await searchRealWorldHotelsNearQuery(
    `${params.message} ${
      /\b(home city|my city)\b/i.test(lower) && homeCity ? homeCity : ""
    }`,
  );
  const placesMode = placeLookup.usedGooglePlacesApi
    ? ("live_google_places" as const)
    : ("database_landmark_matching" as const);

  // Match explicitly mentioned Sojourn property in DB
  const mentionedDbProp = properties.find((p) => {
    const name = String(p.name).toLowerCase();
    const firstWord = name.split(",")[0].replace(/^the\s+/, "");
    return (
      lower.includes(name) ||
      (firstWord.length > 5 && lower.includes(firstWord)) ||
      (firstWord.includes("vivanta") && lower.includes("vivanta")) ||
      (firstWord.includes("itc royal") && (lower.includes("itc") || lower.includes("royal bengal"))) ||
      (firstWord.includes("jw marriott") &&
        lower.includes("jw marriott") &&
        (lower.includes(String(p.city).toLowerCase()) || !normalizedCityFromText(lower)))
    );
  });

  const explicitProp = params.propertyId
    ? properties.find((p) => p.id === params.propertyId)
    : undefined;
  const selectedProp = mentionedDbProp ?? explicitProp;

  const propServices = selectedProp
    ? await db.all<PropertyServiceRecord>(
        "SELECT * FROM property_services WHERE property_id = ? AND available = 1",
        [String(selectedProp.id)],
      )
    : [];

  // Build Hotel Cards from retrieved real-world & DB matches
  const retrievedPartnerCards: SojoHotelCard[] = placeLookup.partnerMatches.map((m) => ({
    id: m.id,
    name: m.name,
    group: m.partnerGroup,
    tier: m.tier,
    corridor:
      m.distanceKm !== null && placeLookup.landmark
        ? `${m.distanceKm} km from ${placeLookup.landmark.name}`
        : m.addressOrCorridor,
    highlight: m.addressOrCorridor,
    hasSojournDiscount: m.hasSojournDiscount,
    discountLabel: m.hasSojournDiscount ? "Check special Sojourn discount for you" : undefined,
    isExternalListing: false,
    distanceKm: m.distanceKm,
    slug: m.slug,
  }));

  const externalCards: SojoHotelCard[] = placeLookup.externalPlaces.map((m) => ({
    id: m.id,
    name: m.name,
    group: m.partnerGroup,
    tier: "External",
    corridor:
      m.distanceKm !== null && placeLookup.landmark
        ? `${m.distanceKm} km from ${placeLookup.landmark.name}`
        : m.location,
    highlight: m.addressOrCorridor,
    hasSojournDiscount: false,
    isExternalListing: true,
    distanceKm: m.distanceKm,
  }));

  const allRetrievedCards = [...retrievedPartnerCards, ...externalCards].slice(0, 4);

  // Build rich ground-truth context for Gemini Flash / OpenAI / Anthropic
  const dbCatalogPrompt = properties
    .map(
      (p) =>
        `- ${p.name} (${p.partner_group}, ${p.tier}) | City: ${p.city} | Location: ${p.location} | Notes: ${p.landmark_notes} | Amenities: ${p.amenities_json}`,
    )
    .join("\n");

  const retrievedPlaceSummary =
    allRetrievedCards.length > 0
      ? allRetrievedCards
          .map(
            (c) =>
              `- ${c.name} [${c.isExternalListing ? "EXTERNAL GOOGLE PLACES LISTING — NON-PARTNER" : `SOJOURN PARTNER: ${c.group}`}] — ${c.corridor}`,
          )
          .join("\n")
      : "No landmark-specific query detected; refer to Sojourn database catalog above.";

  const systemPrompt = `You are Sojo, the calm, poised, intelligent hospitality concierge for Sojourn.

GUEST CONTEXT:
- Name: ${params.userName || "Public Visitor"}
- Home City: ${homeCity || "Not set yet"}
- Membership Status: ${params.membershipStatus}${membershipRow?.plan_name ? ` (${membershipRow.plan_name}, Renewal: ${membershipRow.renewal_date || "N/A"}, Personal Surprises remaining: ${Math.max(0, (membershipRow.surprises_allocation || 5) - (membershipRow.surprises_used || 0))} of ${membershipRow.surprises_allocation || 5})` : ""}
- Confirmed Hospitality Profile Preferences: ${prefs.map((p) => `${p.category} · ${p.key_name}: ${p.value_text}`).join("; ") || "None saved yet"}
- Current / Upcoming Stay: ${activeReservation ? `${activeReservation.property_name} (${activeReservation.check_in} to ${activeReservation.check_out})` : "None on file"}
${savedPreferenceNotice ? `- JUST SAVED PREFERENCE: ${savedPreferenceNotice}` : ""}

RETRIEVED REAL-WORLD & DATABASE MATCHES FOR THIS QUERY:
${retrievedPlaceSummary}

FULL SOJOURN PARTICIPATING PROPERTY DATABASE:
${dbCatalogPrompt}

STRICT RULES:
1. Answer naturally and directly—never repeat an earlier response verbatim.
2. Ground all hotel recommendations strictly in the Sojourn database or retrieved external Places results above. Prioritize Sojourn partner hotels first and clearly label any external listing as non-partner.
3. Never invent room prices, live room inventory, or booking confirmations. Newly submitted requests enter as "Submitted / Awaiting Confirmation".
4. For multi-leg business trips or airport transfers, recommend practical room strategies and proactively ask for inbound/outbound flight numbers so a chauffeur can track live delays/early arrivals.
5. If membership status is not "active", note gently that planning and Q&A are open to all, while submitting hotel/chauffeur requests unlocks once they select a plan and click Proceed.`;

  const liveLLM = await callLiveLLM({
    userId: params.userId,
    systemPrompt,
    history,
    userMessage: params.message,
  });

  const flightMatches =
    params.message.match(
      /\b((?:AI|6E|UK|SG|QP|IX|EK|QR|SQ|BA|LH|AF|EY)\s?-?\d{2,4}|[A-Z]{2}\s?-?\d{2,4}|\d[A-Z]\s?-?\d{2,4})\b/g,
    ) ||
    params.message.match(/\b((?:ai|6e|uk|sg|qp|ix|ek|qr|sq|ba|lh)\s?-?\d{2,4})\b/gi) ||
    [];

  if (liveLLM) {
    const actions: SojoResponse["suggestedActions"] = [];
    if (
      isActiveMember &&
      (selectedProp ||
        allRetrievedCards.length > 0 ||
        flightMatches.length > 0 ||
        /\b(arrange|book|request|transfer|check-in|check in|prepare|dinner|tea|submit)\b/i.test(lower))
    ) {
      const targetProp = selectedProp || (allRetrievedCards[0] ? properties.find((p) => p.id === allRetrievedCards[0].id) : undefined);
      actions.push({
        label: `Submit Request${targetProp ? `: ${targetProp.name}` : ""}`,
        type: "create_request",
        payload: {
          propertyId: targetProp ? String(targetProp.id) : "",
          targetPropertyName: targetProp ? String(targetProp.name) : allRetrievedCards[0]?.name || "Sojourn Concierge",
          title: `Concierge Request${targetProp ? ` — ${targetProp.name}` : ""}`,
          category: "Concierge",
          details: params.message,
        },
      });
    } else if (!isActiveMember) {
      actions.push({
        label: "Choose Plan & Click Proceed",
        type: "navigate",
        payload: { href: "/membership" },
      });
    }

    return {
      reply: liveLLM.text,
      providerMode: "live_api",
      activeProvider: liveLLM.provider,
      placesMode,
      hotels: allRetrievedCards.length > 0 ? allRetrievedCards : undefined,
      savedPreferenceNotice,
      suggestedActions: actions,
    };
  }

  // 2. Database-Grounded Fallback Intelligence (when Gemini/OpenAI key is missing or fails)
  if (savedPreferenceNotice) {
    return {
      reply: `Understood — I have saved that to your Hospitality Profile: **${rememberMatch?.[1]}**.\n\nParticipating Sojourn sanctuaries will receive this confirmed preference whenever you have an active stay or service request (according to your sharing consent). Would you like me to apply this to an upcoming stay or recommend properties that match your preferences?`,
      providerMode: "demonstration",
      activeProvider: "demonstration",
      placesMode,
      savedPreferenceNotice,
      suggestedActions: [
        { label: "View My Profile", type: "navigate", payload: { href: "/profile" } },
      ],
    };
  }

  // Membership benefits inquiry
  if (/\b(benefit|my membership|surprises|what do i get|membership include)\b/.test(lower)) {
    const remaining = membershipRow
      ? Math.max(0, (membershipRow.surprises_allocation || 5) - (membershipRow.surprises_used || 0))
      : 5;
    return {
      reply: isActiveMember
        ? `Your **${membershipRow?.plan_name || "Sojourn"} Membership** is **Active**${membershipRow?.renewal_date ? ` (valid until ${membershipRow.renewal_date})` : ""}.\n\n• **Home City**: ${homeCity || "Not set yet (update in My Profile)"}\n• **Five Personal Surprises**: **${remaining} of ${membershipRow?.surprises_allocation || 5} remaining** this year\n• **Included Privileges**: Unified Hospitality Profile synced across participating hotels, Sojo 24/7 coordination, priority quiet-wing & room calibration, and flight-tracked transfers.`
        : `Sojourn offers three annual tiers (**Getaway** ₹1.36L, **Wellness** ₹2.04L, **Corporate** ₹2.72L) uniting participating hotels under one Hospitality Profile, Sojo concierge coordination, and **5 annual Personal Surprises**. Select a tier and click **Proceed** on the Membership page to activate.`,
      providerMode: "demonstration",
      activeProvider: "demonstration",
      placesMode,
      suggestedActions: [
        {
          label: isActiveMember ? "Explore Five Personal Surprises" : "Choose Plan & Click Proceed",
          type: "navigate",
          payload: { href: isActiveMember ? "/experiences" : "/membership" },
        },
      ],
    };
  }

  // Experiences at current property
  if (/\b(experience|experiences|activities)\b/.test(lower) && /\b(current|my property|stay|hotel)\b/.test(lower)) {
    const targetPropId = activeReservation ? String(activeReservation.property_id) : String(selectedProp?.id || "prop_mallorca");
    const exps = await db.all<{ title: string; category: string; duration: string; description: string }>(
      "SELECT title, category, duration, description FROM experiences WHERE property_id = ? AND available = 1",
      [targetPropId],
    );
    const propName = activeReservation ? String(activeReservation.property_name) : String(selectedProp?.name || "Amanecer Sanctuary");
    return {
      reply: exps.length > 0
        ? `At **${propName}**, curated experiences currently listed in Sojourn's catalog include:\n${exps.map((e) => `• **${e.title}** (${e.category} · ${e.duration}) — ${e.description}`).join("\n")}\n\nLet me know if you would like to request one or redeem one of your Five Personal Surprises.`
        : `No dedicated experience listings are currently scheduled at ${propName} in our catalog, though private dining, wellness recovery, and local artisan introductions can be requested via property staff.`,
      providerMode: "demonstration",
      activeProvider: "demonstration",
      placesMode,
      suggestedActions: [
        { label: "View Experiences & Surprises", type: "navigate", payload: { href: "/experiences" } },
      ],
    };
  }

  // Preference-based recommendation ("Recommend a property based on my preferences")
  if (/\b(recommend|based on my preferences|match my profile|suit me)\b/.test(lower)) {
    const prefSummary = prefs.slice(0, 4).map((p) => `${p.key_name}: ${p.value_text}`).join("; ");
    const topMatches = properties.slice(0, 3);
    const cards: SojoHotelCard[] = topMatches.map((p) => ({
      id: String(p.id),
      name: String(p.name),
      group: String(p.partner_group),
      tier: String(p.tier),
      corridor: String(p.location),
      highlight: String(p.tagline),
      hasSojournDiscount: Boolean(p.has_sojourn_discount),
      discountLabel: p.has_sojourn_discount ? "Check special Sojourn discount for you" : undefined,
      slug: String(p.slug),
    }));
    return {
      reply: `${
        prefSummary
          ? `Based on your confirmed Hospitality Profile (*${prefSummary}*)${homeCity ? ` and Home City (${homeCity})` : ""}, here are participating Sojourn properties well aligned with your preferences:`
          : `You haven't saved preferences in your Hospitality Profile yet—here are three flagship sanctuaries to explore (or share what matters most to you so I can tailor this further):`
      }`,
      providerMode: "demonstration",
      activeProvider: "demonstration",
      placesMode,
      hotels: cards,
      suggestedActions: [],
    };
  }

  // Real-world Location / Landmark Query ("Gateway of India", "Mumbai Airport", "Pune", "Kolkata / Acropolis Mall")
  if (placeLookup.landmark || allRetrievedCards.length > 0) {
    const alreadyMappedItinerary = history.some(
      (m) => m.sender === "sojo" && /Recommended Room & Timing Strategy|Click any partner hotel below/i.test(m.content),
    );

    if (mentionedDbProp && !/\b(distance|how far)\b/.test(lower)) {
      const p = mentionedDbProp;
      const missingFlights = flightMatches.length === 0 && !/\b([A-Z]{2}\s?-?\d{2,4})\b/.test(historyText);
      const asksDiscount = /\b(discount|special|member benefit|rate|availability|offer)\b/i.test(lower);
      const discountLine = asksDiscount
        ? Boolean(p.has_sojourn_discount)
          ? `\n• **Special Sojourn Member Benefit**: Member continuity privileges apply here—pre-arrival room & temperature calibration, preferred arrival beverage ritual, and priority partner-desk inquiry for bespoke day-use or flexible hold rates *(exact room inventory & final pricing are confirmed directly by the property upon request, never pre-fabricated)*.\n`
          : `\n• **Member Privileges**: Your Hospitality Profile continuity, arrival calibration, and concierge coordination apply to this property *(room rates and live inventory are confirmed directly by the property upon request)*.\n`
        : "";
      return {
        reply: `**${p.name}** (*${p.partner_group}* · ${p.tier}) — ${p.location}.\n\n• **Location Context**: ${p.landmark_notes}\n• **Sanctuary Fit**: ${p.description}${discountLine}\n${
          flightMatches.length > 0
            ? `• **Live Flight Tracking**: Logged **${flightMatches.join(", ")}** so your chauffeur adjusts automatically for delays or early landings.\n`
            : ""
        }${missingFlights ? "\nShare your **flight numbers** if you'd like flight-tracked chauffeur pickup, or submit a request below (enters as **Submitted** pending property confirmation)." : "\nClick below to queue this request with the partner desk."}`,
        providerMode: "demonstration",
        activeProvider: "demonstration",
        placesMode,
        hotels: allRetrievedCards.filter((c) => c.id === p.id).length
          ? allRetrievedCards.filter((c) => c.id === p.id)
          : undefined,
        suggestedActions: isActiveMember
          ? [
              {
                label: `Submit Request: ${p.name}`,
                type: "create_request",
                payload: {
                  propertyId: String(p.id),
                  targetPropertyName: String(p.name),
                  title: `${p.name} — Concierge & Stay Coordination`,
                  category: "Concierge",
                  details: params.message,
                },
              },
            ]
          : [{ label: "Choose Plan & Click Proceed", type: "navigate", payload: { href: "/membership" } }],
      };
    }

    if (flightMatches.length > 0) {
      const top = allRetrievedCards[0];
      return {
        reply: `Flight tracking logged for **${flightMatches.join(", ")}**.\n\nYour chauffeur dispatch monitors live flight telemetry automatically—adjusting pickup if your flight arrives early or is delayed.\n\n• **Closest Matched Partner Property**: ${top?.name || "Sojourn Partner Property"} (${top?.corridor || ""})`,
        providerMode: "demonstration",
        activeProvider: "demonstration",
        placesMode,
        hotels: top ? [top] : undefined,
        suggestedActions: isActiveMember
          ? [
              {
                label: `Submit Flight-Tracked Request${top ? ` (${top.name})` : ""}`,
                type: "create_request",
                payload: {
                  propertyId: top && !top.isExternalListing ? top.id : "",
                  targetPropertyName: top?.name || "Sojourn Partner Corridor",
                  title: `Flight-Tracked Itinerary (${flightMatches.join(", ")})`,
                  category: "Itinerary & Chauffeur",
                  details: `Flights: ${flightMatches.join(", ")} | ${params.message}`,
                },
              },
            ]
          : [{ label: "Choose Plan & Click Proceed", type: "navigate", payload: { href: "/membership" } }],
      };
    }

    // Distance / traffic follow-up
    if (/\b(distance|how far|traffic|travel time|route)\b/.test(lower)) {
      const matchedLandmarks = KNOWN_LANDMARKS.filter((lm) =>
        lm.aliases.some((alias) => lower.includes(alias)),
      );
      let pairSummary = "";
      if (matchedLandmarks.length >= 2) {
        const [a, b] = matchedLandmarks;
        const straightKm = haversineKm(a.lat, a.lng, b.lat, b.lng);
        const estMinutesLow = Math.max(15, Math.round(straightKm * 2.4));
        const estMinutesHigh = Math.max(estMinutesLow + 10, Math.round(straightKm * 3.3));
        pairSummary = `Between **${a.name}** and **${b.name}**: approximately **${straightKm} km** aerial distance (~${estMinutesLow}–${estMinutesHigh} minutes by road via main arterial corridors, varying with live traffic).\n\n`;
      }
      const distLines = allRetrievedCards
        .map((c) => `• **${c.name}** — ${c.corridor}`)
        .join("\n");
      return {
        reply: `${pairSummary}${placeLookup.landmark ? `Participating Sojourn properties near **${placeLookup.landmark.name}**:` : "Verified property locations:"}\n${distLines || "• Share a specific landmark or airport name and I'll calculate proximity against Sojourn's participating properties."}`,
        providerMode: "demonstration",
        activeProvider: "demonstration",
        placesMode,
        hotels: allRetrievedCards.slice(0, 3),
        suggestedActions: [],
      };
    }

    // Complex Kolkata / business day-use itinerary (first turn)
    if (/\b(hours|day use|day-use|baggage|luggage|same room|meeting)\b/.test(lower) && !alreadyMappedItinerary) {
      return {
        reply: `I have mapped your schedule and retrieved the closest participating properties from Sojourn's database:\n\n**Recommended Room & Timing Strategy**\n• **Morning Arrival → Pre-Meeting Window**: Request a **single continuous day-use hold** so your luggage stays safely inside the same room during your meeting, followed by a 1-hour evening refresh before your departure flight.\n\nClick any partner hotel below to inspect special Sojourn member rates, and share:\n1. **Inbound & outbound flight numbers** (for live flight-tracked chauffeur adjustment)\n2. **Preferred corridor** (near your meeting vs. closer to the airport)\n3. **Room & comfort preferences**`,
        providerMode: "demonstration",
        activeProvider: "demonstration",
        placesMode,
        hotels: allRetrievedCards,
        suggestedActions: isActiveMember
          ? [
              {
                label: `Submit Itinerary Request (${allRetrievedCards[0]?.name || "Partner Corridor"})`,
                type: "create_request",
                payload: {
                  propertyId: allRetrievedCards[0] && !allRetrievedCards[0].isExternalListing ? allRetrievedCards[0].id : "",
                  targetPropertyName: allRetrievedCards[0]?.name || "Partner Corridor",
                  title: "Day-Use Room, Baggage Hold & Flight-Tracked Chauffeur",
                  category: "Itinerary & Chauffeur",
                  details: params.message,
                },
              },
            ]
          : [{ label: "Choose Plan & Click Proceed", type: "navigate", payload: { href: "/membership" } }],
      };
    }

    const intro = placeLookup.landmark
      ? `Here are the closest verified properties near **${placeLookup.landmark.name}** from Sojourn's partner database${
          placeLookup.usedGooglePlacesApi ? " (supplemented with external Google Places listings)" : ""
        }:`
      : `Here are participating Sojourn properties matching your query:`;

    return {
      reply: `${intro}\n\nClick any card below to inspect member rates or request availability, and let me know your travel dates or flight numbers if you'd like chauffeur coordination.`,
      providerMode: "demonstration",
      activeProvider: "demonstration",
      placesMode,
      hotels: allRetrievedCards,
      suggestedActions: [],
    };
  }

  // Early check-in / airport transfer / tea / dinner / calibration
  if (/\b(early check-in|early checkin|airport transportation|airport transfer|chauffeur|tea|chai|dinner|quiet|wellness|calibrate)\b/.test(lower)) {
    const activeProp = selectedProp ?? properties[0];
    const propName = activeReservation ? String(activeReservation.property_name) : String(activeProp?.name || "Sojourn Partner Sanctuary");
    const propId = activeReservation ? String(activeReservation.property_id) : String(activeProp?.id || "");
    const title = lower.includes("early check")
      ? "Early Check-In Request"
      : lower.includes("transfer") || lower.includes("transportation") || lower.includes("chauffeur")
        ? "Flight-Tracked Airport Transportation"
        : lower.includes("dinner")
          ? "Quiet Table for Two — Dining Coordination"
          : "Concierge Service Coordination";

    if (!isActiveMember) {
      return {
        reply: `I can coordinate **${title}** once your Sojourn membership is active. Select a plan and click **Proceed** to submit requests directly to property continuity desks.`,
        providerMode: "demonstration",
        activeProvider: "demonstration",
        placesMode,
        suggestedActions: [
          { label: "Choose Plan & Click Proceed", type: "navigate", payload: { href: "/membership" } },
        ],
      };
    }

    return {
      reply: `Certainly${params.userName ? `, ${params.userName}` : ""}. I can submit **${title}** for **${propName}**${
        lower.includes("airport") ? " — please include your flight number so the chauffeur tracks live delays or early arrivals" : ""
      }. Submitted requests enter as **Submitted** while property staff confirm availability.`,
      providerMode: "demonstration",
      activeProvider: "demonstration",
      placesMode,
      suggestedActions: [
        {
          label: `Submit ${title} (${propName})`,
          type: "create_request",
          payload: {
            propertyId: propId,
            targetPropertyName: propName,
            title,
            category: "Concierge",
            details: params.message,
          },
        },
      ],
    };
  }

  return {
    reply: `I'm Sojo, your Sojourn hospitality concierge${homeCity ? ` (Home City: **${homeCity}**)` : ""}. Ask me to find hotels near any landmark (e.g., *Gateway of India*, *Mumbai Airport*, *Acropolis Mall*), recommend stays in *Pune* or *Kolkata* matched to your profile, check your membership benefits, or arrange airport transfers and early check-in.\n\n*(Note: Live conversational AI via Google Gemini activates automatically once a \`GEMINI_API_KEY\` is configured in Admin → Settings → AI Configuration or Vercel Environment Variables.)*`,
    providerMode: "demonstration",
    activeProvider: "demonstration",
    placesMode,
    suggestedActions: [],
  };
}

function normalizedCityFromText(lower: string): string {
  return (["mumbai", "pune", "kolkata", "delhi", "bengaluru", "goa"] as const).find((c) =>
    lower.includes(c),
  ) || "";
}
