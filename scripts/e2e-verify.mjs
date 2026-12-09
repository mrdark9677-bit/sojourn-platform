import assert from "node:assert/strict";

const BASE = process.env.SOJOURN_BASE_URL || "http://127.0.0.1:3000";

function cookieJar() {
  const cookies = new Map();
  return {
    capture(res) {
      const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      for (const line of setCookies) {
        const [pair] = line.split(";");
        const idx = pair.indexOf("=");
        if (idx > 0) {
          const name = pair.slice(0, idx).trim();
          const val = pair.slice(idx + 1).trim();
          if (val === "" || /max-age=0/i.test(line)) cookies.delete(name);
          else cookies.set(name, val);
        }
      }
    },
    header() {
      return Array.from(cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    },
  };
}

async function req(jar, path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (jar) {
    const c = jar.header();
    if (c) headers.Cookie = c;
  }
  if (opts.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (jar) jar.capture(res);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, ok: res.ok };
}

async function main() {
  console.log("Running Sojourn End-to-End Verification against", BASE);

  // 1. Public pages & Concept Search
  const homeRes = await fetch(`${BASE}/`);
  assert.equal(homeRes.status, 200, "Homepage should return 200");
  const homeHtml = await homeRes.text();
  assert.ok(homeHtml.includes("Hospitality, Beyond the Ordinary."), "Hero headline present");

  const search1 = await req(null, "/api/concept-search", {
    method: "POST",
    body: { query: "I want a quiet room with a sea view" },
  });
  assert.equal(search1.status, 200);
  assert.ok(search1.json.results.length >= 1, "Concept Search finds sea-view quiet properties");

  const search2 = await req(null, "/api/concept-search", {
    method: "POST",
    body: { query: "Find a property suitable for a family vacation" },
  });
  assert.equal(search2.status, 200);
  assert.ok(search2.json.results.some((r) => r.property.id === "prop_menorca" || r.property.id === "prop_amalfi"));

  // 2. Public Visitor Concierge Rules
  const visitorAsk = await req(null, "/api/concierge", {
    method: "POST",
    body: { message: "Tell me about Amanecer Sanctuary", propertyId: "prop_mallorca" },
  });
  assert.equal(visitorAsk.status, 200);
  assert.ok(visitorAsk.json.reply.length > 20, "Public visitor receives informational answer");

  const visitorSubmit = await req(null, "/api/requests", {
    method: "POST",
    body: { propertyId: "prop_mallorca", title: "Green tea on arrival" },
  });
  assert.equal(visitorSubmit.status, 401, "Public visitor blocked from submitting service requests");

  // 3. Guest Registration + Manual Onboarding + Edit Preference
  const guestJar = cookieJar();
  const uniqueEmail = `e2e.guest.${Date.now()}@sojourn-test.com`;
  const reg = await req(guestJar, "/api/auth/register", {
    method: "POST",
    body: {
      email: uniqueEmail,
      password: "TestPassword!2026",
      fullName: "Aurelia Vance",
      homeCity: "Mumbai",
    },
  });
  assert.equal(reg.status, 201, "Guest registration with Home City succeeds");

  const updateCity = await req(guestJar, "/api/profile", {
    method: "PUT",
    body: { action: "update_home_city", homeCity: "Geneva" },
  });
  assert.equal(updateCity.status, 200, "Home City update succeeds");

  // Non-member blocked from service request
  const nonMemberSubmit = await req(guestJar, "/api/requests", {
    method: "POST",
    body: { propertyId: "prop_mallorca", title: "Private dinner" },
  });
  assert.equal(nonMemberSubmit.status, 403, "Registered non-member blocked from submitting service requests");

  // Manual Onboarding Save
  const saveManual = await req(guestJar, "/api/profile", {
    method: "PUT",
    body: {
      onboardingMethod: "manual",
      profile: {
        home_city: "Geneva",
        preferred_language: "English",
        travel_purpose: "Leisure",
        travel_companion: "Solo",
        share_profile_with_properties: true,
      },
      preferences: [
        { category: "Room", key_name: "Lighting", value_text: "Warm indirect 2700K" },
        { category: "Food & Dining", key_name: "Arrival Beverage", value_text: "Green tea" },
      ],
      memories: [{ memory_text: "Prefer quiet corner suites away from lifts" }],
    },
  });
  assert.equal(saveManual.status, 200, "Manual profile saved");

  // 4. AI-Assisted Onboarding (Prompt -> Parse -> Confirm) + AI Integration Revoke
  const promptRes = await req(guestJar, "/api/onboarding/prompt");
  assert.equal(promptRes.status, 200);
  assert.ok(promptRes.json.prompt.includes("SOJOURN HOSPITALITY PROFILE"));

  const parseRes = await req(guestJar, "/api/onboarding/parse", {
    method: "POST",
    body: {
      rawResponse: `- Room | View: Sea view [CONFIRMED]\n- Wellness | Spa: Aromatherapy massage [SUGGESTION]\n- Personal Touches | Anniversary: Roses on arrival [TEMPORARY]`,
    },
  });
  assert.equal(parseRes.status, 200);
  assert.equal(parseRes.json.candidates.length, 3);
  const suggestionCand = parseRes.json.candidates.find((c) => c.confidence === "suggestion");
  assert.equal(suggestionCand.include_by_default, false, "Suggestions are NOT auto-accepted as confirmed");

  const confirmRes = await req(guestJar, "/api/onboarding/confirm-import", {
    method: "POST",
    body: {
      sessionId: parseRes.json.sessionId,
      approvedItems: parseRes.json.candidates.filter((c) => c.include_by_default),
    },
  });
  assert.equal(confirmRes.status, 200);

  // Connect & Revoke AI provider
  const connectRes = await req(guestJar, "/api/ai-integrations", {
    method: "POST",
    body: {
      provider: "anthropic",
      consentGranted: true,
      sharedCategories: ["Room Preferences"],
    },
  });
  assert.equal(connectRes.status, 200);
  const revokeRes = await req(guestJar, "/api/ai-integrations?deleteImported=true", {
    method: "DELETE",
  });
  assert.equal(revokeRes.status, 200);

  // 5. Prototype Proceed Flow: Unauthenticated blocked -> Registered guest clicks Proceed -> Active
  const anonProceed = await req(null, "/api/membership/proceed", {
    method: "POST",
    body: { planId: "plan_wellness" },
  });
  assert.equal(anonProceed.status, 401, "Unauthenticated visitor must log in / provide email before Proceed");

  // Non-member blocked from registering a stay before clicking Proceed
  const nonMemberStay = await req(guestJar, "/api/reservations", {
    method: "POST",
    body: { propertyId: "prop_mallorca" },
  });
  assert.equal(nonMemberStay.status, 403, "Registered non-member blocked from stay services before Proceed");

  const proceedActivate = await req(guestJar, "/api/membership/proceed", {
    method: "POST",
    body: { planId: "plan_wellness" },
  });
  assert.equal(proceedActivate.status, 200);
  assert.equal(proceedActivate.json.membershipStatus, "active");

  const memberStay = await req(guestJar, "/api/reservations", {
    method: "POST",
    body: { propertyId: "prop_mallorca" },
  });
  assert.equal(memberStay.status, 201, "Active member can register stay after clicking Proceed");

  // 6. Active Member Submits Service Request & Redeems 1 Personal Surprise
  const memberReq = await req(guestJar, "/api/requests", {
    method: "POST",
    body: {
      propertyId: "prop_mallorca",
      serviceId: "svc_prop_mallorca_tea",
      title: "Arrival Gyokuro Green Tea",
      details: "Steep at 16:00 prior to arrival",
      category: "Arrival",
    },
  });
  assert.equal(memberReq.status, 201);
  assert.equal(memberReq.json.request.status, "Submitted");

  // Test Kolkata Acropolis Mall intelligent multi-turn Sojo planning + clickable Hotel Cards + non-repeating follow-ups
  const kolkataChat = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: {
      message:
        "I have a business trip planned to Kolkata on 21st December. For that I want you to book a hotel for a few hours, at least 4 hours. My flight is on the 21st, around 7 am, reaching Kolkata around 9 or 10 am. Meeting is at 4 pm at Acropolis Mall, done around 6:30 or 7 pm, flight around 10 pm. I need the same room to keep my baggage or an hour after work.",
    },
  });
  assert.equal(kolkataChat.status, 200);
  assert.ok(Array.isArray(kolkataChat.json.hotels) && kolkataChat.json.hotels.length >= 3, "Sojo returns clickable Hotel Cards");
  assert.ok(kolkataChat.json.hotels.some((h) => h.name.includes("Vivanta Kolkata")), "Sojo recommends Vivanta Kolkata near Acropolis Mall");
  assert.ok(kolkataChat.json.hotels.some((h) => h.hasSojournDiscount && h.discountLabel === "Check special Sojourn discount for you"), "Hotel cards show Check special Sojourn discount for you");
  assert.ok(/flight numbers/i.test(kolkataChat.json.reply), "Sojo asks for flight numbers for live chauffeur tracking");
  assert.ok(kolkataChat.json.suggestedActions.some((a) => a.type === "create_request"), "Active member can submit partner-corridor itinerary request");

  // Follow-up 1: corridor preference (must NOT repeat Turn 1!)
  const corridorTurn = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: {
      conversationId: kolkataChat.json.conversationId,
      message: "Near Acropolis Mall please",
    },
  });
  assert.equal(corridorTurn.status, 200);
  assert.notEqual(corridorTurn.json.reply, kolkataChat.json.reply, "Sojo never repeats the same reply on follow-up");
  assert.ok(corridorTurn.json.reply.includes("Acropolis Mall"), "Corridor follow-up addresses Acropolis Mall");

  // Follow-up 2: clicking hotel card to check special Sojourn discount
  const hotelClickTurn = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: {
      conversationId: kolkataChat.json.conversationId,
      message: "I'd like to check the special Sojourn discount and room availability for Vivanta Kolkata, EM Bypass.",
    },
  });
  assert.equal(hotelClickTurn.status, 200);
  assert.ok(hotelClickTurn.json.reply.includes("Special Sojourn Member Benefit"), "Hotel card click explains special Sojourn member discount");

  // Follow-up 3: open-ended general question
  const distanceTurn = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: {
      conversationId: kolkataChat.json.conversationId,
      message: "How far is Acropolis Mall from Kolkata Airport?",
    },
  });
  assert.equal(distanceTurn.status, 200);
  assert.ok(
    /\bkm\b/i.test(distanceTurn.json.reply) && /\bminutes\b/i.test(distanceTurn.json.reply),
    "Sojo computes genuine aerial distance & travel estimate between Acropolis Mall and Kolkata Airport",
  );

  // Follow-up 4: flight numbers
  const flightFollowUp = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: {
      conversationId: kolkataChat.json.conversationId,
      message: "My inbound flight is AI 764 and outbound is 6E 512. Vivanta Kolkata EM Bypass continuous room please.",
    },
  });
  assert.equal(flightFollowUp.status, 200);
  assert.ok(flightFollowUp.json.reply.includes("AI 764"), "Sojo tracks inbound flight number in follow-up");

  const partnerAction = flightFollowUp.json.suggestedActions.find((a) => a.type === "create_request");
  const partnerReq = await req(guestJar, "/api/requests", {
    method: "POST",
    body: partnerAction.payload,
  });
  assert.equal(partnerReq.status, 201, "Partner-corridor itinerary request stores cleanly without fixed property_id");

  // 6b. Real-World Landmark & Location Grounding + Memory Saving
  const gatewayChat = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: { message: "Find me a premium hotel near Gateway of India." },
  });
  assert.equal(gatewayChat.status, 200);
  assert.ok(
    gatewayChat.json.hotels.some((h) => h.name.includes("Taj Mahal Palace")),
    "Gateway of India query grounds against The Taj Mahal Palace, Mumbai",
  );

  const airportChat = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: { message: "Which Sojourn property is closest to Mumbai Airport?" },
  });
  assert.equal(airportChat.status, 200);
  assert.ok(
    airportChat.json.hotels.some((h) => h.name.includes("Sahar") || h.name.includes("Airport")),
    "Mumbai Airport query returns JW Marriott Mumbai Sahar",
  );

  const puneChat = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: { message: "I want a relaxing weekend in Pune." },
  });
  assert.equal(puneChat.status, 200);
  assert.ok(
    puneChat.json.hotels.some((h) => h.name.includes("Pune")),
    "Pune query retrieves JW Marriott Pune",
  );

  const prefRecChat = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: { message: "Recommend a property based on my preferences." },
  });
  assert.equal(prefRecChat.status, 200);
  assert.ok(prefRecChat.json.hotels.length >= 1, "Preference-based recommendation returns properties");

  const membershipChat = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: { message: "What benefits do I receive with my membership?" },
  });
  assert.equal(membershipChat.status, 200);
  assert.ok(/surprises/i.test(membershipChat.json.reply), "Membership query explains Five Surprises & benefits");

  const rememberChat = await req(guestJar, "/api/concierge", {
    method: "POST",
    body: { message: "Remember that I prefer a quiet room." },
  });
  assert.equal(rememberChat.status, 200);
  assert.ok(rememberChat.json.savedPreferenceNotice, "Remember preference returns savedPreferenceNotice");

  const profCheck = await req(guestJar, "/api/profile");
  assert.equal(profCheck.status, 200);
  assert.ok(
    profCheck.json.preferences.some((p) => /quiet room/i.test(p.value_text)),
    "Saved quiet room preference persists in guest_preferences",
  );

  const surpriseRes = await req(guestJar, "/api/surprises/redeem", {
    method: "POST",
    body: { surpriseId: "surp_beverage", propertyId: "prop_mallorca", notes: "E2E test tea surprise" },
  });
  assert.equal(surpriseRes.status, 200);
  assert.equal(surpriseRes.json.remaining, 4);

  // 7. Hotel Staff Reviews & Updates Request Status + Guest Sees Update
  const staffJar = cookieJar();
  const staffLogin = await req(staffJar, "/api/auth/login", {
    method: "POST",
    body: { email: "staff.mallorca@sojourn-demo.com", password: "SojournStaff!2026" },
  });
  assert.equal(staffLogin.status, 200);

  const staffUpdate = await req(staffJar, "/api/staff", {
    method: "PATCH",
    body: {
      requestId: memberReq.json.request.id,
      status: "Confirmed",
      staffNotes: "Confirmed by Mateo at Amanecer Continuity Desk.",
    },
  });
  assert.equal(staffUpdate.status, 200);

  const guestRequests = await req(guestJar, "/api/requests");
  const updated = guestRequests.json.requests.find((r) => r.id === memberReq.json.request.id);
  assert.equal(updated.status, "Confirmed", "Member sees updated Confirmed status from hotel staff");

  // 8. Admin Checks, Masked Secrets, AI Test & Extended Management Data
  const adminJar = cookieJar();
  const adminLogin = await req(adminJar, "/api/auth/login", {
    method: "POST",
    body: { email: "admin@sojourn-demo.com", password: "SojournAdmin!2026" },
  });
  assert.equal(adminLogin.status, 200);
  const adminData = await req(adminJar, "/api/admin");
  assert.equal(adminData.status, 200);
  assert.ok(adminData.json.members.length >= 4);
  assert.ok(Array.isArray(adminData.json.guestProfiles), "Admin sees guestProfiles");
  assert.ok(Array.isArray(adminData.json.reservations), "Admin sees reservations");
  assert.ok(Array.isArray(adminData.json.conversations), "Admin sees conversations");
  assert.ok(Array.isArray(adminData.json.aiUsageLogs), "Admin sees aiUsageLogs");

  // Missing Gemini API key handled gracefully without 500 crash
  const testGemini = await req(adminJar, "/api/admin", {
    method: "PATCH",
    body: { action: "test_gemini" },
  });
  assert.ok([200, 400].includes(testGemini.status), "Admin test_gemini handles missing/live key gracefully");

  // Save a dummy test key, ensure masked hint is returned (never raw secret)
  const rawDummy = "AIzaSyTESTMASKCHECK_1234567890";
  const saveCfg = await req(adminJar, "/api/admin", {
    method: "PATCH",
    body: {
      action: "update_ai_secret",
      secretKey: "gemini_api_key",
      secretValue: rawDummy,
    },
  });
  assert.equal(saveCfg.status, 200);
  const adminDataAfter = await req(adminJar, "/api/admin");
  const aiStatus = adminDataAfter.json.integrations?.ai;
  assert.ok(
    aiStatus?.geminiHint === "••••7890" && !JSON.stringify(adminDataAfter.json).includes(rawDummy),
    "Raw API key is never exposed in admin response",
  );

  // Clean up test dummy key
  await req(adminJar, "/api/admin", {
    method: "PATCH",
    body: { action: "update_ai_secret", secretKey: "gemini_api_key", secretValue: "" },
  });

  // Non-admin blocked from /api/admin
  const unauthAdmin = await req(guestJar, "/api/admin");
  assert.equal(unauthAdmin.status, 403, "Regular member cannot access /api/admin");

  console.log("ALL SOJOURN E2E VERIFICATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error("E2E FAILED:", err);
  process.exit(1);
});
