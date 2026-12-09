"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useSojourn } from "@/components/SojournProvider";
import { formatAnnualPrice } from "@/lib/format";
import { MembershipStatus } from "@/lib/types";

const MEMBERSHIP_STATES: MembershipStatus[] = [
  "visitor",
  "registered_non_member",
  "payment_pending",
  "active",
  "expired",
  "suspended",
];

type AdminTab = "members" | "hotels" | "records" | "profiles" | "plans" | "settings" | "audit";

export default function AdminPage() {
  const { authenticated, isAdmin } = useSojourn();
  const [tab, setTab] = useState<AdminTab>("members");
  const [data, setData] = useState<{
    members: Array<Record<string, unknown>>;
    guestProfiles: Array<Record<string, unknown>>;
    plans: Array<Record<string, unknown>>;
    properties: Array<Record<string, unknown>>;
    services: Array<Record<string, unknown>>;
    requests: Array<Record<string, unknown>>;
    reservations: Array<Record<string, unknown>>;
    conversations: Array<Record<string, unknown>>;
    aiUsageLogs: Array<Record<string, unknown>>;
    settings: Array<{ key: string; value_text: string }>;
    auditLogs: Array<Record<string, unknown>>;
    integrations: {
      ai?: Record<string, unknown>;
      places?: Record<string, unknown>;
      databaseDialect?: string;
      postgresConfigured?: boolean;
      stripeConfigured?: boolean;
      smtpConfigured?: boolean;
    };
  } | null>(null);
  const [feedback, setFeedback] = useState("");
  const [priceDraft, setPriceDraft] = useState<Record<string, string>>({});
  const [surpriseDraft, setSurpriseDraft] = useState<Record<string, string>>({});
  const [settingDraft, setSettingDraft] = useState<Record<string, string>>({});
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [openaiKeyInput, setOpenaiKeyInput] = useState("");
  const [mapsKeyInput, setMapsKeyInput] = useState("");

  // New Property draft
  const [newPropName, setNewPropName] = useState("");
  const [newPropCity, setNewPropCity] = useState("");
  const [newPropGroup, setNewPropGroup] = useState("IHCL");
  const [newPropNotes, setNewPropNotes] = useState("");

  const loadAdmin = async () => {
    const res = await fetch("/api/admin", { cache: "no-store" });
    if (!res.ok) return;
    const d = await res.json();
    setData(d);
    const pd: Record<string, string> = {};
    const sd: Record<string, string> = {};
    for (const p of d.plans || []) {
      pd[p.id] = String(Number(p.annual_price_cents) / 100);
      sd[p.id] = String(p.surprises_per_year);
    }
    setPriceDraft(pd);
    setSurpriseDraft(sd);

    const std: Record<string, string> = {};
    for (const s of d.settings || []) {
      std[s.key] = s.value_text;
    }
    setSettingDraft(std);
  };

  useEffect(() => {
    if (authenticated && isAdmin) {
      loadAdmin();
    }
  }, [authenticated, isAdmin]);

  const mutateAdmin = async (payload: Record<string, unknown>, msg: string) => {
    setFeedback("");
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const out = await res.json().catch(() => ({}));
    if (res.ok) {
      setFeedback(msg);
      await loadAdmin();
    } else {
      setFeedback(out.error || "Action failed.");
    }
  };

  if (!authenticated || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#080808] flex flex-col items-center justify-center px-6 text-center space-y-4">
        <ShieldCheck className="h-7 w-7 text-[#D6AC32]" strokeWidth={1.4} />
        <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
          Sojourn Administration
        </h1>
        <p className="text-sm text-[#F2F0E9]/65 max-w-md">
          Administrator credentials required (use Claire Laurent — Sojourn Administrator on the Login page to inspect).
        </p>
        <Link
          href="/login"
          className="rounded-full bg-metallic-gold px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const aiInfo = (data?.integrations?.ai || {}) as Record<string, unknown>;

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="border-b border-[#F2F0E9]/10 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              Sojourn Control Plane · {data?.integrations?.databaseDialect?.toUpperCase() || "DB"}
            </p>
            <h1 className="mt-2 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              Ecosystem Administration
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ["members", "Members"],
                ["hotels", "Hotels & Services"],
                ["records", "Bookings & Requests"],
                ["profiles", "Profiles & Chats"],
                ["plans", "Plans"],
                ["settings", "AI & Settings"],
                ["audit", "Audit & AI Logs"],
              ] as Array<[AdminTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                  tab === key
                    ? "bg-metallic-gold text-[#080808] font-medium"
                    : "border border-[#F2F0E9]/18 text-[#F2F0E9]/75 hover:border-[#D6AC32]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {feedback && (
          <div className="rounded-xl border border-[#D6AC32]/45 bg-[#D6AC32]/10 px-5 py-3.5 text-sm text-[#F2F0E9]">
            {feedback}
          </div>
        )}

        {!data ? (
          <p className="text-sm text-[#F2F0E9]/55">Loading administrative data...</p>
        ) : (
          <>
            {tab === "members" && (
              <div className="space-y-4">
                <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                  Members &amp; Accounts ({data.members.length})
                </h2>
                <div className="space-y-3">
                  {data.members.map((m) => (
                    <div
                      key={String(m.id)}
                      className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-medium text-[#F2F0E9]">
                          {String(m.full_name)}{" "}
                          <span className="text-xs text-[#F2F0E9]/50">
                            ({String(m.email)})
                          </span>
                        </p>
                        <p className="text-xs text-[#D6AC32] mt-1">
                          Role: {String(m.role)} · Home City: {String(m.home_city || "Unset")} · Plan:{" "}
                          {String(m.plan_name || "None")} · Surprises Used: {String(m.surprises_used ?? 0)}/
                          {String(m.surprises_allocation ?? 5)}
                        </p>
                      </div>

                      <select
                        value={String(m.membership_status || "registered_non_member")}
                        onChange={(e) =>
                          mutateAdmin(
                            {
                              action: "update_membership",
                              userId: m.id,
                              status: e.target.value,
                            },
                            `Updated ${String(m.full_name)} membership status to ${e.target.value}.`,
                          )
                        }
                        className="rounded-full border border-[#F2F0E9]/20 bg-[#080808] px-4 py-1.5 text-xs text-[#F2F0E9]"
                      >
                        {MEMBERSHIP_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "hotels" && (
              <div className="space-y-8">
                <div className="space-y-4">
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    Participating Hotels ({data.properties.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.properties.map((p) => (
                      <div
                        key={String(p.id)}
                        className="rounded-xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-5 flex items-start justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                            {String(p.partner_group)} · {String(p.city || p.country)}
                          </p>
                          <p className="font-serif-editorial text-2xl text-[#F2F0E9]">
                            {String(p.name)}
                          </p>
                          <p className="text-[#F2F0E9]/65">{String(p.landmark_notes || p.location)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            mutateAdmin(
                              {
                                action: "toggle_property",
                                propertyId: p.id,
                                available: !Boolean(p.active),
                              },
                              `Updated active state for ${String(p.name)}.`,
                            )
                          }
                          className={`shrink-0 rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.14em] cursor-pointer ${
                            p.active ? "border-[#D6AC32] text-[#D6AC32]" : "border-[#F2F0E9]/20 text-[#F2F0E9]/45"
                          }`}
                        >
                          {p.active ? "Active" : "Paused"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Add Participating Property */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newPropName.trim() || !newPropCity.trim()) return;
                    mutateAdmin(
                      {
                        action: "add_property",
                        name: newPropName,
                        city: newPropCity,
                        partnerGroup: newPropGroup,
                        landmarkNotes: newPropNotes,
                      },
                      `Added participating property ${newPropName} (${newPropCity}).`,
                    );
                    setNewPropName("");
                    setNewPropCity("");
                    setNewPropNotes("");
                  }}
                  className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-6 space-y-4"
                >
                  <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                    Add Participating Hotel
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={newPropName}
                      onChange={(e) => setNewPropName(e.target.value)}
                      placeholder="Hotel Name"
                      className="rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                    />
                    <input
                      type="text"
                      value={newPropCity}
                      onChange={(e) => setNewPropCity(e.target.value)}
                      placeholder="City (e.g., Pune)"
                      className="rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                    />
                    <input
                      type="text"
                      value={newPropGroup}
                      onChange={(e) => setNewPropGroup(e.target.value)}
                      placeholder="Partner Group (IHCL, ITC...)"
                      className="rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                    />
                    <input
                      type="text"
                      value={newPropNotes}
                      onChange={(e) => setNewPropNotes(e.target.value)}
                      placeholder="Landmark / Distance notes"
                      className="rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-full bg-metallic-gold px-5 py-2 text-xs font-medium uppercase tracking-[0.16em] text-[#080808] cursor-pointer"
                  >
                    Add Hotel to Catalog
                  </button>
                </form>
              </div>
            )}

            {tab === "records" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    Service Requests ({data.requests.length})
                  </h2>
                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                    {data.requests.map((r) => (
                      <div
                        key={String(r.id)}
                        className="rounded-xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-4 text-xs space-y-1.5"
                      >
                        <div className="flex justify-between gap-2">
                          <p className="font-medium text-[#F2F0E9]">{String(r.title)}</p>
                          <span className="text-[#D6AC32] uppercase">{String(r.status)}</span>
                        </div>
                        <p className="text-[#F2F0E9]/60">
                          {String(r.user_name)} · {String(r.property_name)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    Booking &amp; Stay Records ({data.reservations.length})
                  </h2>
                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                    {data.reservations.map((res) => (
                      <div
                        key={String(res.id)}
                        className="rounded-xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-4 text-xs space-y-1"
                      >
                        <div className="flex justify-between gap-2">
                          <p className="font-medium text-[#F2F0E9]">{String(res.property_name)}</p>
                          <span className="text-[#D6AC32]">{String(res.status)}</span>
                        </div>
                        <p className="text-[#F2F0E9]/65">
                          {String(res.guest_name)} · {String(res.room_type)}
                        </p>
                        <p className="text-[#F2F0E9]/45">
                          {String(res.check_in)} → {String(res.check_out)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "profiles" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    Guest Profiles ({data.guestProfiles.length})
                  </h2>
                  <div className="space-y-3">
                    {data.guestProfiles.map((gp) => (
                      <div
                        key={String(gp.id)}
                        className="rounded-xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-4 text-xs space-y-1.5"
                      >
                        <div className="flex justify-between">
                          <p className="font-medium text-[#F2F0E9]">
                            {String(gp.full_name)} ({String(gp.email)})
                          </p>
                          <span className="text-[#D6AC32]">{String(gp.pref_count)} prefs</span>
                        </div>
                        <p className="text-[#F2F0E9]/65">
                          Home City: {String(gp.home_city || "Unset")} · Method:{" "}
                          {String(gp.onboarding_method || "Pending")}
                        </p>
                        {Boolean(gp.summary_bio) && (
                          <p className="text-[#F2F0E9]/55">{String(gp.summary_bio)}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    Concierge Conversations ({data.conversations.length})
                  </h2>
                  <div className="space-y-3">
                    {data.conversations.map((c) => (
                      <div
                        key={String(c.id)}
                        className="rounded-xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-4 text-xs space-y-1"
                      >
                        <div className="flex justify-between">
                          <p className="font-medium text-[#F2F0E9]">{String(c.title)}</p>
                          <span className="text-[#D6AC32]">{String(c.message_count)} msgs</span>
                        </div>
                        <p className="text-[#F2F0E9]/55">
                          {String(c.user_name || "Guest")} · Updated {String(c.updated_at).slice(0, 16).replace("T", " ")}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "plans" && (
              <div className="space-y-6">
                <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                  Configurable Plans, Pricing &amp; Surprises
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {data.plans.map((p) => {
                    const id = String(p.id);
                    return (
                      <div
                        key={id}
                        className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-6 space-y-4"
                      >
                        <div>
                          <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                            {String(p.name)}
                          </h3>
                          <p className="text-xs text-[#D6AC32]">
                            {formatAnnualPrice(Number(p.annual_price_cents), String(p.currency || "INR"))} / year
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/50 mb-1">
                              Annual Price ({String(p.currency || "INR")})
                            </label>
                            <input
                              type="number"
                              value={priceDraft[id] || ""}
                              onChange={(e) =>
                                setPriceDraft((prev) => ({ ...prev, [id]: e.target.value }))
                              }
                              className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-sm text-[#F2F0E9]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/50 mb-1">
                              Surprises / Year
                            </label>
                            <input
                              type="number"
                              value={surpriseDraft[id] || ""}
                              onChange={(e) =>
                                setSurpriseDraft((prev) => ({ ...prev, [id]: e.target.value }))
                              }
                              className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-sm text-[#F2F0E9]"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            mutateAdmin(
                              {
                                action: "update_plan",
                                planId: id,
                                annualPriceCents: Math.round(Number(priceDraft[id] || 0) * 100),
                                surprisesPerYear: Number(surpriseDraft[id] || 5),
                              },
                              `Updated ${String(p.name)} pricing & surprise allocation.`,
                            )
                          }
                          className="rounded-full bg-metallic-gold px-5 py-2 text-xs font-medium uppercase tracking-[0.16em] text-[#080808] cursor-pointer"
                        >
                          Save Plan
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === "settings" && (
              <div className="space-y-8">
                {/* Admin -> Settings -> AI Configuration */}
                <div className="rounded-2xl border border-metallic-gold bg-[#D6AC32]/[0.04] p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F2F0E9]/10 pb-4">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#D6AC32]">
                        Admin → Settings → AI Configuration
                      </p>
                      <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                        Google Gemini, OpenAI &amp; Places Integration
                      </h2>
                      <p className="mt-1 text-xs text-[#F2F0E9]/65">
                        API keys are stored exclusively on the server and masked below. Or configure them in Vercel Environment Variables (`GEMINI_API_KEY`, `DATABASE_URL`, `GOOGLE_MAPS_API_KEY`).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        mutateAdmin(
                          { action: "test_gemini" },
                          "Google Gemini Flash connectivity verified!",
                        )
                      }
                      className="shrink-0 rounded-full border border-metallic-gold px-5 py-2 text-xs uppercase tracking-[0.16em] text-[#F4DB7D] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors cursor-pointer"
                    >
                      Test Gemini Connectivity
                    </button>
                  </div>

                  {/* Provider & Model Selection */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/55 mb-1.5">
                        Active AI Provider
                      </label>
                      <div className="flex gap-2">
                        <select
                          value={settingDraft.ai_active_provider || "gemini"}
                          onChange={(e) =>
                            setSettingDraft((prev) => ({
                              ...prev,
                              ai_active_provider: e.target.value,
                            }))
                          }
                          className="flex-1 rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                        >
                          <option value="gemini">Google Gemini</option>
                          <option value="openai">OpenAI GPT</option>
                          <option value="anthropic">Anthropic Claude</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            mutateAdmin(
                              {
                                action: "update_setting",
                                settingKey: "ai_active_provider",
                                settingValue: settingDraft.ai_active_provider || "gemini",
                              },
                              "Updated active AI provider.",
                            )
                          }
                          className="rounded-full bg-metallic-gold px-4 py-2 text-[10px] font-medium uppercase text-[#080808] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/55 mb-1.5">
                        Gemini Flash Model
                      </label>
                      <div className="flex gap-2">
                        <select
                          value={settingDraft.ai_gemini_model || "gemini-2.5-flash"}
                          onChange={(e) =>
                            setSettingDraft((prev) => ({
                              ...prev,
                              ai_gemini_model: e.target.value,
                            }))
                          }
                          className="flex-1 rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                        >
                          <option value="gemini-2.5-flash">gemini-2.5-flash (Recommended)</option>
                          <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                          <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            mutateAdmin(
                              {
                                action: "update_setting",
                                settingKey: "ai_gemini_model",
                                settingValue: settingDraft.ai_gemini_model || "gemini-2.5-flash",
                              },
                              "Updated Gemini model.",
                            )
                          }
                          className="rounded-full bg-metallic-gold px-4 py-2 text-[10px] font-medium uppercase text-[#080808] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Masked API Keys */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/55">
                        Google Gemini API Key{" "}
                        <span className="text-[#D6AC32]">
                          {aiInfo.geminiHint ? `(${String(aiInfo.geminiHint)})` : "(Not set)"}
                        </span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={geminiKeyInput}
                          onChange={(e) => setGeminiKeyInput(e.target.value)}
                          placeholder="AIza..."
                          className="flex-1 rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await mutateAdmin(
                              {
                                action: "update_ai_secret",
                                secretKey: "gemini_api_key",
                                secretValue: geminiKeyInput,
                              },
                              geminiKeyInput ? "Saved Google Gemini API key." : "Cleared Gemini key.",
                            );
                            setGeminiKeyInput("");
                          }}
                          className="rounded-full bg-metallic-gold px-4 py-2 text-[10px] font-medium uppercase text-[#080808] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/55">
                        OpenAI GPT API Key{" "}
                        <span className="text-[#D6AC32]">
                          {aiInfo.openaiHint ? `(${String(aiInfo.openaiHint)})` : "(Not set)"}
                        </span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={openaiKeyInput}
                          onChange={(e) => setOpenaiKeyInput(e.target.value)}
                          placeholder="sk-..."
                          className="flex-1 rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await mutateAdmin(
                              {
                                action: "update_ai_secret",
                                secretKey: "openai_api_key",
                                secretValue: openaiKeyInput,
                              },
                              openaiKeyInput ? "Saved OpenAI API key." : "Cleared OpenAI key.",
                            );
                            setOpenaiKeyInput("");
                          }}
                          className="rounded-full bg-metallic-gold px-4 py-2 text-[10px] font-medium uppercase text-[#080808] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/55">
                        Google Places / Maps Key{" "}
                        <span className="text-[#D6AC32]">
                          {aiInfo.googleMapsHint ? `(${String(aiInfo.googleMapsHint)})` : "(Not set)"}
                        </span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={mapsKeyInput}
                          onChange={(e) => setMapsKeyInput(e.target.value)}
                          placeholder="AIza..."
                          className="flex-1 rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await mutateAdmin(
                              {
                                action: "update_ai_secret",
                                secretKey: "google_maps_api_key",
                                secretValue: mapsKeyInput,
                              },
                              mapsKeyInput ? "Saved Google Places API key." : "Cleared Places key.",
                            );
                            setMapsKeyInput("");
                          }}
                          className="rounded-full bg-metallic-gold px-4 py-2 text-[10px] font-medium uppercase text-[#080808] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Site Content Settings */}
                <div className="space-y-3">
                  <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                    Application Copy &amp; Content Settings
                  </h3>
                  {data.settings
                    .filter((s) => !s.key.startsWith("ai_"))
                    .map((s) => (
                      <div
                        key={s.key}
                        className="rounded-xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-4 flex flex-col sm:flex-row gap-3 sm:items-center"
                      >
                        <span className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32] w-48 shrink-0">
                          {s.key}
                        </span>
                        <input
                          type="text"
                          value={settingDraft[s.key] ?? ""}
                          onChange={(e) =>
                            setSettingDraft((prev) => ({ ...prev, [s.key]: e.target.value }))
                          }
                          className="flex-1 rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-2 text-xs text-[#F2F0E9]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            mutateAdmin(
                              {
                                action: "update_setting",
                                settingKey: s.key,
                                settingValue: settingDraft[s.key],
                              },
                              `Updated "${s.key}".`,
                            )
                          }
                          className="rounded-full bg-metallic-gold px-4 py-2 text-[10px] font-medium uppercase text-[#080808] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {tab === "audit" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    AI Usage &amp; Errors ({data.aiUsageLogs.length})
                  </h2>
                  {data.aiUsageLogs.length === 0 ? (
                    <p className="text-xs text-[#F2F0E9]/55">
                      No live Gemini / OpenAI API calls logged yet. Add a key in AI &amp; Settings and send a message in Sojo or click Test Gemini Connectivity.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                      {data.aiUsageLogs.map((u) => (
                        <div
                          key={String(u.id)}
                          className="rounded-xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-3.5 text-xs space-y-1"
                        >
                          <div className="flex justify-between">
                            <span className="font-mono text-[#D6AC32]">
                              {String(u.provider)} · {String(u.model)}
                            </span>
                            <span className="uppercase text-[#F2F0E9]/70">
                              {String(u.status)} · {String(u.latency_ms)}ms
                            </span>
                          </div>
                          {Boolean(u.error_message) && (
                            <p className="text-[#F2F0E9]/65 break-words">{String(u.error_message)}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    System Audit Trail
                  </h2>
                  <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                    {data.auditLogs.map((log) => (
                      <div
                        key={String(log.id)}
                        className="rounded-xl border border-[#F2F0E9]/10 bg-[#F2F0E9]/[0.02] px-4 py-3 text-xs flex justify-between gap-2"
                      >
                        <div>
                          <span className="text-[#D6AC32] font-mono mr-2">{String(log.action)}</span>
                          <span className="text-[#F2F0E9]/70">{String(log.target_type)}</span>
                        </div>
                        <span className="text-[#F2F0E9]/45">
                          {String(log.created_at).slice(0, 16).replace("T", " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
