"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Gift, Sparkles } from "lucide-react";
import { ExperienceRecord, MembershipRecord, PropertyRecord } from "@/lib/types";
import { useSojourn } from "@/components/SojournProvider";

interface SurpriseItem {
  id: string;
  code: string;
  title: string;
  category: string;
  description: string;
}

interface RedemptionRow {
  id: string;
  surprise_title: string;
  property_name: string;
  status: string;
  notes: string;
  created_at: string;
}

export default function ExperiencesPage() {
  const { authenticated, effectiveMembershipStatus, refreshSession } = useSojourn();
  const [surprises, setSurprises] = useState<SurpriseItem[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionRow[]>([]);
  const [membership, setMembership] = useState<MembershipRecord | null>(null);
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [experiences, setExperiences] = useState<ExperienceRecord[]>([]);
  const [selectedPropId, setSelectedPropId] = useState("prop_mallorca");
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadAll = async () => {
    const [memRes, propRes] = await Promise.all([
      fetch("/api/membership", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/properties").then((r) => r.json()),
    ]);
    setSurprises(memRes.surprises || []);
    setRedemptions(memRes.redemptions || []);
    setMembership(memRes.membership ?? null);
    setProperties(propRes.properties || []);
    setExperiences(propRes.experiences || []);
  };

  useEffect(() => {
    loadAll();
  }, [authenticated]);

  const handleRedeem = async (surpriseId: string) => {
    setFeedback("");
    const res = await fetch("/api/surprises/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        surpriseId,
        propertyId: selectedPropId,
        notes: note,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || "Unable to redeem surprise.");
      return;
    }
    setNote("");
    setFeedback(
      `Personal Surprise requested (${data.remaining} remaining this cycle). Status: Awaiting Confirmation from property team.`,
    );
    await loadAll();
    await refreshSession();
  };

  const remaining = membership
    ? Math.max(0, membership.surprises_allocation - membership.surprises_used)
    : 0;

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-7xl space-y-14">
        <div className="max-w-3xl space-y-3">
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
            Five Personal Surprises &amp; Experiences
          </p>
          <h1 className="font-serif-editorial text-4xl md:text-6xl text-[#F2F0E9]">
            Thoughtful Gestures, Tailored to Your Stay.
          </h1>
          <p className="text-base font-light text-[#F2F0E9]/72 leading-relaxed">
            Active Sojourn members receive a configurable annual allocation of five Personal Surprises—fulfilled subject to property availability and staff confirmation.
          </p>
        </div>

        {/* Allocation Summary */}
        <div className="rounded-2xl border border-[#D6AC32]/35 bg-[#D6AC32]/[0.05] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#D6AC32]">
              Annual Surprise Allocation
            </p>
            {effectiveMembershipStatus === "active" && membership ? (
              <p className="font-serif-editorial text-3xl text-[#F2F0E9]">
                {remaining} of {membership.surprises_allocation} Surprises Remaining
              </p>
            ) : (
              <p className="font-serif-editorial text-3xl text-[#F2F0E9]">
                Active Membership Required for Redemption
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedPropId}
              onChange={(e) => setSelectedPropId(e.target.value)}
              aria-label="Target property for surprise"
              className="rounded-full border border-[#F2F0E9]/20 bg-[#080808] px-4 py-2.5 text-xs text-[#F2F0E9]"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.country})
                </option>
              ))}
            </select>
            {effectiveMembershipStatus !== "active" && (
              <Link
                href="/membership"
                className="rounded-full bg-metallic-gold px-5 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#080808]"
              >
                Choose Plan &amp; Click Proceed
              </Link>
            )}
          </div>
        </div>

        {feedback && (
          <div className="rounded-xl border border-[#D6AC32]/50 bg-[#D6AC32]/10 px-5 py-4 text-sm text-[#F2F0E9]">
            {feedback}
          </div>
        )}

        {/* Five Surprises Catalog */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
              Redeemable Personal Surprises
            </h2>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note (e.g., Gyokuro green tea at 16:00)"
              className="sm:w-80 rounded-full border border-[#F2F0E9]/18 bg-[#080808] px-4 py-2 text-xs text-[#F2F0E9]"
            />
          </div>

          <div
            data-mobile-stack
            className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4"
          >
            {surprises.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-5 flex flex-col justify-between space-y-4"
              >
                <div>
                  <Gift className="h-4 w-4 text-[#D6AC32] mb-3" strokeWidth={1.5} />
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                    {s.category}
                  </p>
                  <h3 className="mt-1 font-serif-editorial text-xl text-[#F2F0E9]">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-xs text-[#F2F0E9]/65 leading-relaxed">
                    {s.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={effectiveMembershipStatus !== "active" || remaining <= 0}
                  onClick={() => handleRedeem(s.id)}
                  className="w-full rounded-full border border-[#D6AC32]/55 py-2 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors disabled:opacity-35 cursor-pointer"
                >
                  Request Surprise
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Redemption History */}
        {authenticated && (
          <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 space-y-4">
            <h2 className="font-serif-editorial text-2xl text-[#F2F0E9]">
              Redemption History
            </h2>
            {redemptions.length === 0 ? (
              <p className="text-xs text-[#F2F0E9]/55">
                No Personal Surprises redeemed yet this year.
              </p>
            ) : (
              <div className="space-y-2.5">
                {redemptions.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#F2F0E9]/10 bg-[#080808] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#F2F0E9]">{r.surprise_title}</p>
                      <p className="text-[#F2F0E9]/55">
                        {r.property_name} · {r.created_at.slice(0, 10)}
                        {r.notes ? ` · "${r.notes}"` : ""}
                      </p>
                    </div>
                    <span className="self-start sm:self-center rounded-full border border-[#D6AC32]/40 px-3 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#D6AC32]">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Curated Member Experiences */}
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.5} />
            <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
              Curated Sanctuary Experiences
            </h2>
          </div>
          <div
            data-mobile-stack
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {experiences.map((exp) => (
              <div
                key={exp.id}
                className="overflow-hidden rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] flex flex-col justify-between"
              >
                <div>
                  <img
                    src={exp.image_url}
                    alt={exp.title}
                    className="h-48 w-full object-cover"
                  />
                  <div className="p-6 space-y-2">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]">
                      {exp.property_name} · {exp.duration}
                    </p>
                    <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                      {exp.title}
                    </h3>
                    <p className="text-xs text-[#F2F0E9]/65 leading-relaxed">
                      {exp.description}
                    </p>
                  </div>
                </div>
                <div className="px-6 pb-5 pt-2 flex items-center justify-between text-[11px]">
                  <span className="text-[#F2F0E9]/45">
                    {exp.member_exclusive ? "Member Exclusive" : "Open to Guests"}
                  </span>
                  <Link
                    href={`/concierge?property=${exp.property_id}`}
                    className="text-[#D6AC32] hover:underline"
                  >
                    Arrange via Sojo →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
