"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { GuestPreferenceItem } from "@/lib/types";
import { useSojourn } from "@/components/SojournProvider";

interface ProfileRow {
  home_city?: string;
  preferred_language?: string;
  travel_purpose?: string;
  travel_companion?: string;
  preferred_category?: string;
  summary_bio?: string;
  onboarding_method?: string;
  sensitive_wellness_consent?: number;
  share_profile_with_properties?: number;
}

interface MemoryRow {
  id: string;
  memory_text: string;
  category: string;
  source: string;
  consent_share: number;
  created_at: string;
}

export default function ProfilePage() {
  const { authenticated, user } = useSojourn();
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [preferences, setPreferences] = useState<GuestPreferenceItem[]>([]);
  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [newCategory, setNewCategory] = useState("Room");
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newTemporal, setNewTemporal] = useState<"ongoing" | "temporary">("ongoing");
  const [newMemory, setNewMemory] = useState("");
  const [homeCityInput, setHomeCityInput] = useState("");
  const [homeCitySaved, setHomeCitySaved] = useState("");

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setProfile(data.profile ?? null);
      setHomeCityInput(data.profile?.home_city || "");
      setPreferences(data.preferences ?? []);
      setMemories(data.memories ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authenticated) loadProfile();
  }, [authenticated]);

  const saveHomeCity = async (e: React.FormEvent) => {
    e.preventDefault();
    setHomeCitySaved("");
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_home_city",
        homeCity: homeCityInput.trim(),
      }),
    });
    if (res.ok) {
      setHomeCitySaved("Home City updated across Sojourn & Sojo.");
      await loadProfile();
    }
  };

  const togglePrefSharing = async (prefId: string, current: boolean) => {
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_preference_share",
        preferenceId: prefId,
        consentShare: !current,
      }),
    });
    await loadProfile();
  };

  const deletePreference = async (prefId: string) => {
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_preference", preferenceId: prefId }),
    });
    await loadProfile();
  };

  const handleAddPreference = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_preference",
        preferences: [
          {
            category: newCategory,
            key_name: newKey,
            value_text: newValue,
            temporal_type: newTemporal,
            source: "manual",
            confidence: "confirmed",
          },
        ],
      }),
    });
    setNewKey("");
    setNewValue("");
    await loadProfile();
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemory.trim()) return;
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_memory",
        memories: [{ memory_text: newMemory, category: "Personal Touch" }],
      }),
    });
    setNewMemory("");
    await loadProfile();
  };

  const toggleGlobalSharing = async (
    shareAll: boolean,
    sensitiveConsent: boolean,
  ) => {
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_global_sharing",
        shareAllWithProperties: shareAll,
        sensitiveWellnessConsent: sensitiveConsent,
      }),
    });
    await loadProfile();
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#080808] flex flex-col items-center justify-center px-6 text-center">
        <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
          Sign In to View Your Hospitality Profile
        </h1>
        <Link
          href="/login"
          className="mt-6 rounded-full bg-[#D6AC32] px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-6xl space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#F2F0E9]/10 pb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              Unified Guest Identity
            </p>
            <h1 className="mt-2 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              {user?.full_name}&apos;s Hospitality Profile
            </h1>
            <p className="mt-2 text-sm text-[#F2F0E9]/65">
              {profile?.summary_bio ||
                "Complete your manual or AI-assisted onboarding to populate your continuity profile."}
            </p>
          </div>
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-2 rounded-full border border-[#D6AC32]/50 px-5 py-2.5 text-xs uppercase tracking-[0.16em] text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
            Update via Onboarding / AI
          </Link>
        </div>

        {/* Home City & Continuity Anchor */}
        <form
          onSubmit={saveHomeCity}
          className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.025] p-6 flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div className="flex-1 space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#D6AC32]">
              Home City Foundation
            </p>
            <p className="text-xs text-[#F2F0E9]/68">
              Your primary city anchors Sojo&apos;s recommendations, airport corridors, and nearby sanctuary suggestions.
            </p>
            <input
              type="text"
              value={homeCityInput}
              onChange={(e) => setHomeCityInput(e.target.value)}
              placeholder="e.g., Mumbai, Pune, Kolkata, Delhi"
              className="mt-2 w-full max-w-md rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
            />
            {homeCitySaved && (
              <p className="text-xs text-[#F4DB7D] pt-1">{homeCitySaved}</p>
            )}
          </div>
          <button
            type="submit"
            className="rounded-full bg-metallic-gold px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#080808] hover:opacity-90 cursor-pointer shrink-0"
          >
            Save Home City
          </button>
        </form>

        {/* Consent & Property Sharing Controls */}
        <div className="rounded-2xl border border-[#D6AC32]/30 bg-[#D6AC32]/[0.05] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#D6AC32]" strokeWidth={1.5} />
            <h2 className="font-serif-editorial text-2xl text-[#F2F0E9]">
              Privacy &amp; Property Sharing Consent
            </h2>
          </div>
          <p className="text-xs text-[#F2F0E9]/70 leading-relaxed">
            Sojourn never exposes your entire profile automatically to every hotel. Only confirmed preferences with sharing enabled are visible to properties where you hold a stay or active request.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 pt-1 text-xs">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(profile?.share_profile_with_properties)}
                onChange={(e) =>
                  toggleGlobalSharing(
                    e.target.checked,
                    Boolean(profile?.sensitive_wellness_consent),
                  )
                }
                className="accent-[#D6AC32] h-4 w-4"
              />
              Share approved preferences with staying properties
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(profile?.sensitive_wellness_consent)}
                onChange={(e) =>
                  toggleGlobalSharing(
                    Boolean(profile?.share_profile_with_properties),
                    e.target.checked,
                  )
                }
                className="accent-[#D6AC32] h-4 w-4"
              />
              Consent to share sensitive allergy / accessibility comfort notes
            </label>
          </div>
        </div>

        {/* Preferences List + Provenance */}
        <div className="space-y-5">
          <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
            Saved Hospitality Preferences ({preferences.length})
          </h2>

          {loading ? (
            <p className="text-sm text-[#F2F0E9]/55">Loading preferences...</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {preferences.map((pref) => (
                <div
                  key={pref.id}
                  className="rounded-xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]">
                        {pref.category} · {pref.key_name}
                      </span>
                      <button
                        type="button"
                        onClick={() => deletePreference(pref.id)}
                        aria-label="Delete preference"
                        className="text-[#F2F0E9]/40 hover:text-[#D6AC32] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                    <p className="mt-1.5 text-sm text-[#F2F0E9]">{pref.value_text}</p>
                  </div>

                  <div className="pt-3 border-t border-[#F2F0E9]/10 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em] text-[#F2F0E9]/50">
                    <span>
                      {pref.source.replace("_", " ")} · {pref.temporal_type} ·{" "}
                      {pref.created_at.slice(0, 10)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        togglePrefSharing(
                          pref.id,
                          Boolean(pref.consent_share_with_properties),
                        )
                      }
                      className={`rounded-full border px-2.5 py-0.5 cursor-pointer ${
                        pref.consent_share_with_properties
                          ? "border-[#D6AC32]/50 text-[#D6AC32]"
                          : "border-[#F2F0E9]/20 text-[#F2F0E9]/45"
                      }`}
                    >
                      {pref.consent_share_with_properties
                        ? "Shared With Property"
                        : "Private Only"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add New Preference */}
          <form
            onSubmit={handleAddPreference}
            className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/50 mb-1.5">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-3 py-2.5 text-xs text-[#F2F0E9]"
              >
                <option>Room</option>
                <option>Food &amp; Dining</option>
                <option>Wellness</option>
                <option>Hospitality</option>
                <option>Travel Habits</option>
                <option>Personal Touch</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/50 mb-1.5">
                Preference Label
              </label>
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="e.g., Tea Ritual"
                className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-3 py-2.5 text-xs text-[#F2F0E9]"
              />
            </div>
            <div className="md:col-span-4">
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/50 mb-1.5">
                Preference Detail
              </label>
              <input
                type="text"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="e.g., Jasmine silver needle tea at 17:00"
                className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-3 py-2.5 text-xs text-[#F2F0E9]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/50 mb-1.5">
                Duration
              </label>
              <select
                value={newTemporal}
                onChange={(e) =>
                  setNewTemporal(e.target.value as "ongoing" | "temporary")
                }
                className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-3 py-2.5 text-xs text-[#F2F0E9]"
              >
                <option value="ongoing">Ongoing</option>
                <option value="temporary">Temporary</option>
              </select>
            </div>
            <button
              type="submit"
              className="md:col-span-1 inline-flex items-center justify-center rounded-xl bg-[#D6AC32] py-2.5 px-3 text-xs font-medium text-[#080808] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </form>
        </div>

        {/* Approved Guest Memories */}
        <div className="space-y-4">
          <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
            Approved Guest Memories
          </h2>
          <div className="space-y-2.5">
            {memories.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] px-5 py-3.5 text-sm"
              >
                <div>
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#D6AC32] mr-3">
                    {m.category}
                  </span>
                  <span className="text-[#F2F0E9]/85">{m.memory_text}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/profile", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "delete_memory", memoryId: m.id }),
                    });
                    await loadProfile();
                  }}
                  className="text-[#F2F0E9]/40 hover:text-[#D6AC32] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddMemory} className="flex gap-3">
            <input
              type="text"
              value={newMemory}
              onChange={(e) => setNewMemory(e.target.value)}
              placeholder="Add an explicit personal touch or detail you wish properties knew..."
              className="flex-1 rounded-full border border-[#F2F0E9]/18 bg-[#080808] px-5 py-2.5 text-sm text-[#F2F0E9]"
            />
            <button
              type="submit"
              className="rounded-full border border-[#D6AC32] px-6 py-2.5 text-xs uppercase tracking-[0.18em] text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors cursor-pointer"
            >
              Add Note
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
