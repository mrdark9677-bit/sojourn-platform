import { getDbAsync } from "./db";
import {
  GuestPreferenceItem,
  PreferenceConfidence,
  PropertyRecord,
  PropertyServiceRecord,
  TemporalType,
} from "./types";

export interface ParsedPreferenceCandidate {
  id: string;
  category: string;
  key_name: string;
  value_text: string;
  confidence: PreferenceConfidence;
  temporal_type: TemporalType;
  is_sensitive: boolean;
  include_by_default: boolean;
  rationale: string;
}

export async function readAISecret(envName: string, dbKey: string): Promise<string> {
  const fromEnv = process.env[envName]?.trim();
  if (fromEnv) return fromEnv;
  try {
    const db = await getDbAsync();
    const row = await db.get<{ value_text: string }>(
      "SELECT value_text FROM server_secrets WHERE key = ?",
      [dbKey],
    );
    return row?.value_text?.trim() || "";
  } catch {
    return "";
  }
}

function maskKey(val: string): string | null {
  if (!val) return null;
  if (val.length <= 6) return "••••";
  return `••••${val.slice(-4)}`;
}

export async function getAIProviderStatus() {
  const geminiKey = await readAISecret("GEMINI_API_KEY", "gemini_api_key");
  const openaiKey = await readAISecret("OPENAI_API_KEY", "openai_api_key");
  const anthropicKey = await readAISecret("ANTHROPIC_API_KEY", "anthropic_api_key");
  const googleMapsKey = await readAISecret("GOOGLE_MAPS_API_KEY", "google_maps_api_key");

  let preferredProvider = "gemini";
  let geminiModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  let openaiModel = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const anthropicModel = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest";

  try {
    const db = await getDbAsync();
    const rows = await db.all<{ key: string; value_text: string }>(
      "SELECT key, value_text FROM site_settings WHERE key IN ('ai_active_provider', 'ai_gemini_model', 'ai_openai_model')",
    );
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value_text]));
    if (map.ai_active_provider) preferredProvider = map.ai_active_provider;
    if (map.ai_gemini_model) geminiModel = map.ai_gemini_model;
    if (map.ai_openai_model) openaiModel = map.ai_openai_model;
  } catch {
    // ignore
  }

  let activeProvider = "demonstration";
  if (preferredProvider === "gemini" && geminiKey) activeProvider = "gemini";
  else if (preferredProvider === "openai" && openaiKey) activeProvider = "openai";
  else if (preferredProvider === "anthropic" && anthropicKey) activeProvider = "anthropic";
  else if (geminiKey) activeProvider = "gemini";
  else if (openaiKey) activeProvider = "openai";
  else if (anthropicKey) activeProvider = "anthropic";

  return {
    geminiConfigured: Boolean(geminiKey),
    openaiConfigured: Boolean(openaiKey),
    anthropicConfigured: Boolean(anthropicKey),
    googleMapsConfigured: Boolean(googleMapsKey),
    geminiHint: maskKey(geminiKey),
    openaiHint: maskKey(openaiKey),
    anthropicHint: maskKey(anthropicKey),
    googleMapsHint: maskKey(googleMapsKey),
    preferredProvider,
    geminiModel,
    openaiModel,
    anthropicModel,
    activeProvider,
    mode:
      geminiKey || openaiKey || anthropicKey
        ? ("live_api" as const)
        : ("demonstration" as const),
  };
}

export function buildSojournPrompt(guestName?: string): string {
  const greeting = guestName ? `for ${guestName}` : "for me";
  return `You are helping me create my personal Sojourn Hospitality Profile ${greeting}.

Sojourn connects exceptional hotels through one shared understanding of the guest so I never have to repeat my preferences across stays.

INSTRUCTIONS FOR YOU:
1. Conduct a brief, thoughtful conversation with me to understand my hospitality preferences across these areas:
   - Travel habits (leisure/business, solo/couple/family/group, typical stay length, preferred regions)
   - Hotel & room preferences (floor level, view, bed & pillow firmness, lighting warmth, room temperature, noise sensitivity, workspace needs)
   - Food & dining (preferred cuisines, breakfast habits, arrival beverage, dining atmosphere, voluntary dietary notes)
   - Wellness & comfort (spa or thermal interests, fitness, sleep & relaxation rituals, optional accessibility or comfort notes)
   - Communication & service style (formal vs relaxed, discreet vs high-interaction, preferred channel)
   - Arrival, departure & special occasion preferences
   - Personal touches (what makes a stay memorable, small details I value, things I dislike in typical hotels)

2. STRICT ACCURACY RULES:
   - Ask follow-up questions whenever important information is missing instead of guessing.
   - NEVER invent personal details or assume unstated preferences.
   - Leave unknown items blank or explicitly mark them as "Unknown".
   - Do NOT request unnecessary medical or sensitive personal data; only record comfort or dietary notes I explicitly choose to share.
   - Clearly distinguish between:
     * CONFIRMED (explicitly stated by me)
     * PATTERN (repeatedly implied, needs my confirmation)
     * TEMPORARY (applies only to an upcoming trip)
     * SUGGESTION (helpful idea you propose, not yet confirmed)

3. When we finish, output my final profile in this exact structured format so I can import it into Sojourn:

### SOJOURN HOSPITALITY PROFILE
- Travel Habits | Purpose: [value or Unknown] | [CONFIRMED]
- Travel Habits | Companions: [value or Unknown] | [CONFIRMED]
- Room | Floor & Quietness: [value or Unknown] | [CONFIRMED]
- Room | View & Atmosphere: [value or Unknown] | [CONFIRMED]
- Room | Temperature & Lighting: [value or Unknown] | [CONFIRMED]
- Room | Bed & Pillow: [value or Unknown] | [CONFIRMED]
- Room | Workspace: [value or Unknown] | [CONFIRMED]
- Food & Dining | Arrival Beverage: [value or Unknown] | [CONFIRMED]
- Food & Dining | Dietary Preferences: [value or Unknown] | [CONFIRMED]
- Food & Dining | Dining Environment: [value or Unknown] | [CONFIRMED]
- Wellness | Thermal & Relaxation: [value or Unknown] | [CONFIRMED]
- Hospitality | Service & Communication Style: [value or Unknown] | [CONFIRMED]
- Arrival & Departure | Transfer & Timing: [value or Unknown] | [CONFIRMED]
- Personal Touches | Memorable Details & Dislikes: [value or Unknown] | [CONFIRMED]

Start by asking me your first 3–4 focused questions.`;
}

function classifyConfidence(raw: string): {
  confidence: PreferenceConfidence;
  temporal: TemporalType;
  cleaned: string;
} {
  const upper = raw.toUpperCase();
  let confidence: PreferenceConfidence = "confirmed";
  let temporal: TemporalType = "ongoing";

  if (upper.includes("[TEMPORARY]") || /\b(this trip|upcoming stay|temporarily|next weekend)\b/i.test(raw)) {
    confidence = "temporary";
    temporal = "temporary";
  } else if (upper.includes("[SUGGESTION]") || /\b(suggest|recommended|perhaps|might enjoy|consider)\b/i.test(raw)) {
    confidence = "suggestion";
  } else if (upper.includes("[PATTERN]") || /\b(pattern|seems|often|likely)\b/i.test(raw)) {
    confidence = "pattern";
  } else if (upper.includes("[UNKNOWN]") || /^(unknown|n\/a|none specified|not mentioned|tbd|-)$/i.test(raw.trim())) {
    confidence = "unknown";
  }

  const cleaned = raw
    .replace(/\[(CONFIRMED|SUGGESTION|TEMPORARY|PATTERN|UNKNOWN)\]/gi, "")
    .replace(/^[-*•\s]+/, "")
    .trim();

  return { confidence, temporal, cleaned };
}

function detectSensitivity(category: string, key: string, value: string): boolean {
  const joined = `${category} ${key} ${value}`.toLowerCase();
  return /\b(allerg|celiac|gluten|nut|shellfish|dairy|accessib|wheelchair|mobility|medical|health|sleep apnea|anxiety)\b/.test(
    joined,
  );
}

export async function parseAIProfileResponse(rawInput: string): Promise<ParsedPreferenceCandidate[]> {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  // 1. Try JSON input directly if the external AI produced JSON
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : parsed.preferences || [];
      if (Array.isArray(arr) && arr.length > 0) {
        return arr
          .filter((item) => item && (item.value || item.value_text))
          .map((item, idx) => {
            const val = String(item.value_text ?? item.value ?? "").trim();
            const conf = (item.confidence || "confirmed") as PreferenceConfidence;
            const temp = (item.temporal_type || (conf === "temporary" ? "temporary" : "ongoing")) as TemporalType;
            const cat = String(item.category || "Hospitality");
            const key = String(item.key_name || item.key || `Preference ${idx + 1}`);
            return {
              id: `cand_${idx}_${Date.now()}`,
              category: cat,
              key_name: key,
              value_text: val,
              confidence: conf,
              temporal_type: temp,
              is_sensitive: detectSensitivity(cat, key, val),
              include_by_default: conf === "confirmed" || conf === "temporary",
              rationale:
                conf === "confirmed"
                  ? "Explicitly stated in imported profile"
                  : conf === "temporary"
                    ? "Marked as temporary stay requirement"
                    : "Flagged for your confirmation before saving",
            };
          });
      }
    } catch {
      // fall through to structured line parser
    }
  }

  // 2. Parse structured pipe / colon lines: "- Room | Lighting: Warm dim lighting | [CONFIRMED]"
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !l.startsWith("#"));

  const candidates: ParsedPreferenceCandidate[] = [];
  let idx = 0;

  for (const line of lines) {
    // Pipe-delimited format from Sojourn prompt
    if (line.includes("|")) {
      const parts = line.split("|").map((p) => p.trim());
      if (parts.length >= 2) {
        const category = parts[0].replace(/^[-*•\s]+/, "").trim() || "Hospitality";
        const middle = parts[1];
        const tagPart = parts.slice(2).join(" ");
        const colonIdx = middle.indexOf(":");
        const keyName =
          colonIdx > -1 ? middle.slice(0, colonIdx).trim() : "Preference";
        const rawVal =
          colonIdx > -1 ? middle.slice(colonIdx + 1).trim() : middle;
        const { confidence, temporal, cleaned } = classifyConfidence(
          `${rawVal} ${tagPart}`,
        );

        if (!cleaned || confidence === "unknown" || /^unknown$/i.test(cleaned)) {
          continue;
        }

        candidates.push({
          id: `cand_${idx++}`,
          category,
          key_name: keyName,
          value_text: cleaned,
          confidence,
          temporal_type: temporal,
          is_sensitive: detectSensitivity(category, keyName, cleaned),
          include_by_default: confidence === "confirmed" || confidence === "temporary",
          rationale:
            confidence === "confirmed"
              ? "Explicitly confirmed in AI summary"
              : confidence === "temporary"
                ? "Temporary preference for upcoming stay"
                : confidence === "pattern"
                  ? "Inferred pattern — verify before saving"
                  : "AI suggestion — disabled until you approve",
        });
        continue;
      }
    }

    // Standard "Key: Value" format
    const colonMatch = line.match(/^[-*•]?\s*([^:]{2,42}):\s*(.+)$/);
    if (colonMatch) {
      const rawKey = colonMatch[1].trim();
      const rawVal = colonMatch[2].trim();
      const { confidence, temporal, cleaned } = classifyConfidence(rawVal);
      if (!cleaned || confidence === "unknown" || /^unknown$/i.test(cleaned)) {
        continue;
      }

      const lower = `${rawKey} ${cleaned}`.toLowerCase();
      let category = "Personal Touch";
      if (/room|bed|pillow|floor|view|light|temp|noise|desk|workspace/.test(lower)) category = "Room";
      else if (/tea|coffee|drink|food|diet|allerg|breakfast|dinner|wine|cuisine/.test(lower)) category = "Food & Dining";
      else if (/spa|wellness|massage|sauna|onsen|sleep|fitness|accessib/.test(lower)) category = "Wellness";
      else if (/travel|solo|couple|family|business|leisure|destination|stay/.test(lower)) category = "Travel Habits";
      else if (/service|comm|arrival|departure|check|transfer|discreet/.test(lower)) category = "Hospitality";

      candidates.push({
        id: `cand_${idx++}`,
        category,
        key_name: rawKey,
        value_text: cleaned,
        confidence,
        temporal_type: temporal,
        is_sensitive: detectSensitivity(category, rawKey, cleaned),
        include_by_default: confidence === "confirmed" || confidence === "temporary",
        rationale:
          confidence === "confirmed"
            ? "Parsed as stated preference"
            : confidence === "temporary"
              ? "Marked temporary"
              : "Needs explicit guest confirmation",
      });
    }
  }

  // 3. Fallback heuristic sentence extraction if prose paragraph was pasted
  if (candidates.length === 0) {
    const sentences = trimmed
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8);

    for (const s of sentences.slice(0, 10)) {
      const { confidence, temporal, cleaned } = classifyConfidence(s);
      const lower = cleaned.toLowerCase();
      let category = "Personal Touch";
      let keyName = "Hospitality Note";

      if (/tea|coffee|wine|diet|vegetarian|vegan|pescatarian|allerg|breakfast|dining/.test(lower)) {
        category = "Food & Dining";
        keyName = /tea|coffee|drink/.test(lower) ? "Beverage Preference" : "Dining & Dietary";
      } else if (/quiet|floor|view|sea|pillow|bed|temp|light|desk|room/.test(lower)) {
        category = "Room";
        keyName = /pillow|bed/.test(lower) ? "Sleep & Bedding" : /view|sea|garden/.test(lower) ? "View & Location" : "Room Environment";
      } else if (/spa|massage|wellness|thermal|sauna|yoga|gym/.test(lower)) {
        category = "Wellness";
        keyName = "Wellness Interest";
      } else if (/discreet|arrival|transfer|check|family|couple|solo/.test(lower)) {
        category = "Hospitality";
        keyName = "Stay & Service Style";
      }

      candidates.push({
        id: `cand_${idx++}`,
        category,
        key_name: keyName,
        value_text: cleaned,
        confidence,
        temporal_type: temporal,
        is_sensitive: detectSensitivity(category, keyName, cleaned),
        include_by_default: confidence === "confirmed",
        rationale: "Extracted from free-text narrative — please verify",
      });
    }
  }

  return candidates;
}

export interface ConceptSearchResult {
  property: PropertyRecord;
  score: number;
  matchReasons: string[];
  matchingServices: PropertyServiceRecord[];
}

export async function runConceptSearch(params: {
  query: string;
  region?: string;
  category?: string;
  userId?: string | null;
}): Promise<{
  results: ConceptSearchResult[];
  interpretedConcepts: string[];
  personalizedForUser: boolean;
}> {
  const db = await getDbAsync();
  const rawProps = await db.all<Record<string, unknown>>(
    "SELECT * FROM properties WHERE active = 1",
  );

  const allServices = await db.all<Record<string, unknown>>(
    "SELECT * FROM property_services WHERE available = 1",
  );

  let guestPrefs: GuestPreferenceItem[] = [];
  if (params.userId) {
    guestPrefs = await db.all<GuestPreferenceItem>(
      "SELECT * FROM guest_preferences WHERE user_id = ? AND is_confirmed = 1 AND consent_share_with_properties = 1",
      [params.userId],
    );
  }

  const q = params.query.trim().toLowerCase();
  const conceptMatchers: Array<{ label: string; regex: RegExp; boostTags: string[] }> = [
    { label: "Peaceful & Quiet Wing", regex: /\b(peaceful|quiet|calm|silent|still|solitude|retreat|weekend away)\b/, boostTags: ["peaceful", "quiet", "zen", "retreat"] },
    { label: "Sea View & Coastal", regex: /\b(sea|ocean|coast|cliff|water|view|mediterranean)\b/, boostTags: ["sea view", "cliffside", "mediterranean"] },
    { label: "Wellness & Thermal", regex: /\b(wellness|spa|thermal|onsen|massage|recovery|rest|sleep|yoga)\b/, boostTags: ["wellness", "sleep"] },
    { label: "Exceptional Dining", regex: /\b(dining|food|culinary|restaurant|chef|wine|tea|breakfast|gastronomy)\b/, boostTags: ["exceptional dining", "culinary", "tea"] },
    { label: "Family & Group Friendly", regex: /\b(family|kids|children|group|multi-bedroom|connected|vacation)\b/, boostTags: ["family", "group"] },
    { label: "Romantic & Couple", regex: /\b(romantic|couple|anniversary|honeymoon|two|intimate)\b/, boostTags: ["romantic", "couple"] },
    { label: "Workspace & Sabbatical", regex: /\b(work|desk|workspace|remote|sabbatical|focus)\b/, boostTags: ["workspace"] },
  ];

  const interpretedConcepts: string[] = [];
  const queryTokens = q.split(/\s+/).filter((t) => t.length > 2);

  for (const cm of conceptMatchers) {
    if (cm.regex.test(q)) {
      interpretedConcepts.push(cm.label);
    }
  }

  const results: ConceptSearchResult[] = [];

  for (const row of rawProps) {
    const property: PropertyRecord = {
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      location: String(row.location),
      country: String(row.country),
      region: String(row.region),
      category: String(row.category),
      is_demonstration: Boolean(row.is_demonstration),
      tagline: String(row.tagline),
      description: String(row.description),
      image_url: String(row.image_url),
      gallery_urls: JSON.parse(String(row.gallery_urls_json || "[]")),
      amenities: JSON.parse(String(row.amenities_json || "[]")),
      room_features: JSON.parse(String(row.room_features_json || "[]")),
      dining_highlights: JSON.parse(String(row.dining_highlights_json || "[]")),
      wellness_highlights: JSON.parse(String(row.wellness_highlights_json || "[]")),
      tags: JSON.parse(String(row.tags_json || "[]")),
      active: Boolean(row.active),
    };

    if (params.region && params.region !== "All" && property.region !== params.region) {
      continue;
    }
    if (params.category && params.category !== "All" && property.category !== params.category) {
      continue;
    }

    const propServices: PropertyServiceRecord[] = allServices
      .filter((s) => String(s.property_id) === property.id)
      .map((s) => ({
        id: String(s.id),
        property_id: String(s.property_id),
        title: String(s.title),
        category: String(s.category),
        description: String(s.description),
        member_only: Boolean(s.member_only),
        available: Boolean(s.available),
        lead_time_hours: Number(s.lead_time_hours),
      }));

    const searchableText = [
      property.name,
      property.location,
      property.country,
      property.region,
      property.category,
      property.tagline,
      property.description,
      ...property.amenities,
      ...property.room_features,
      ...property.dining_highlights,
      ...property.wellness_highlights,
      ...property.tags,
      ...propServices.map((s) => `${s.title} ${s.category} ${s.description}`),
    ]
      .join(" ")
      .toLowerCase();

    let score = q ? 0 : 10;
    const matchReasons = new Set<string>();

    for (const cm of conceptMatchers) {
      if (cm.regex.test(q)) {
        const hit = cm.boostTags.some(
          (tag) => property.tags.includes(tag) || searchableText.includes(tag),
        );
        if (hit) {
          score += 22;
          matchReasons.add(`Verified match for ${cm.label}`);
        }
      }
    }

    for (const tok of queryTokens) {
      if (searchableText.includes(tok)) {
        score += 6;
      }
    }

    // Check specific feature hits for crystal clear reasons
    if (/sea view|ocean|coast/.test(q) && property.room_features.some((f) => /sea/i.test(f))) {
      matchReasons.add("Sea-facing rooms & terraces in verified catalog");
    }
    if (/quiet|peaceful/.test(q) && property.room_features.some((f) => /quiet|acoustic|garden/i.test(f))) {
      matchReasons.add("Acoustic & quiet-wing room configurations available");
    }
    if (/wellness|spa|thermal/.test(q) && property.wellness_highlights.length > 0) {
      matchReasons.add(`Wellness: ${property.wellness_highlights[0]}`);
    }
    if (/dining|food|culinary/.test(q) && property.dining_highlights.length > 0) {
      matchReasons.add(`Dining: ${property.dining_highlights[0]}`);
    }
    if (/family|group/.test(q) && property.room_features.some((f) => /family|interconnecting|connected/i.test(f))) {
      matchReasons.add("Interconnecting family residences verified");
    }

    // Personalisation boost from guest's confirmed & consented profile
    let personalized = false;
    for (const pref of guestPrefs) {
      const prefWords = pref.value_text.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      const overlap = prefWords.some((w) => searchableText.includes(w));
      if (overlap) {
        score += 8;
        personalized = true;
        matchReasons.add(`Aligned with your saved ${pref.key_name}: "${pref.value_text}"`);
      }
    }

    if (!q || score > 0) {
      results.push({
        property,
        score: Math.max(score, 1),
        matchReasons: Array.from(matchReasons).slice(0, 4),
        matchingServices: propServices.slice(0, 4),
      });
    } else if (personalized) {
      results.push({
        property,
        score: 4,
        matchReasons: Array.from(matchReasons).slice(0, 3),
        matchingServices: propServices.slice(0, 3),
      });
    }
  }

  results.sort((a, b) => b.score - a.score);

  return {
    results,
    interpretedConcepts,
    personalizedForUser: guestPrefs.length > 0,
  };
}
