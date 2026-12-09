"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Check, Shield } from "lucide-react";
import { ServiceRequestRecord, ServiceRequestStatus } from "@/lib/types";
import { useSojourn } from "@/components/SojournProvider";

const STATUS_OPTIONS: ServiceRequestStatus[] = [
  "Submitted",
  "Awaiting Confirmation",
  "Confirmed",
  "In Progress",
  "Completed",
  "Unavailable",
];

interface ConsentedGuest {
  guestName: string;
  summaryBio: string;
  preferences: Array<{
    category: string;
    key_name: string;
    value_text: string;
    temporal_type: string;
  }>;
  memories: Array<{ memory_text: string; category: string }>;
}

export default function HotelStaffPage() {
  const { authenticated, staffPropertyId, isAdmin } = useSojourn();
  const [property, setProperty] = useState<{ name: string; location: string } | null>(null);
  const [staffTitle, setStaffTitle] = useState("");
  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [reservations, setReservations] = useState<Array<Record<string, unknown>>>([]);
  const [consentedProfiles, setConsentedProfiles] = useState<Record<string, ConsentedGuest>>({});
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [statusDraft, setStatusDraft] = useState<Record<string, ServiceRequestStatus>>({});
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(true);

  const loadStaffWorkspace = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/staff", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setProperty(data.property ?? null);
      setStaffTitle(data.staffTitle || "");
      setRequests(data.requests || []);
      setReservations(data.reservations || []);
      setConsentedProfiles(data.consentedProfiles || {});

      const nd: Record<string, string> = {};
      const sd: Record<string, ServiceRequestStatus> = {};
      for (const r of data.requests || []) {
        nd[r.id] = r.staff_notes || "";
        sd[r.id] = r.status;
      }
      setNotesDraft(nd);
      setStatusDraft(sd);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authenticated && (staffPropertyId || isAdmin)) {
      loadStaffWorkspace();
    } else {
      setLoading(false);
    }
  }, [authenticated, staffPropertyId, isAdmin]);

  const handleUpdateRequest = async (requestId: string) => {
    setFeedback("");
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId,
        status: statusDraft[requestId],
        staffNotes: notesDraft[requestId],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || "Update failed.");
      return;
    }
    setFeedback(`Request updated to "${statusDraft[requestId]}" and member notified.`);
    await loadStaffWorkspace();
  };

  if (!authenticated || (!staffPropertyId && !isAdmin)) {
    return (
      <div className="min-h-screen bg-[#080808] flex flex-col items-center justify-center px-6 text-center space-y-4">
        <Building2 className="h-7 w-7 text-[#D6AC32]" strokeWidth={1.4} />
        <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
          Hotel Staff Continuity Desk
        </h1>
        <p className="text-sm text-[#F2F0E9]/65 max-w-md">
          Sign in with an authorised property staff account (e.g., Mateo Ferrer — Amanecer Sanctuary on the Login page) to access property-scoped guest continuity.
        </p>
        <Link
          href="/login"
          className="rounded-full bg-[#D6AC32] px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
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
      <div className="mx-auto max-w-7xl space-y-12">
        <div className="border-b border-[#F2F0E9]/10 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              Property-Scoped Continuity Portal
            </p>
            <h1 className="mt-2 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              {property?.name || "Property Desk"}
            </h1>
            <p className="mt-1 text-sm text-[#F2F0E9]/65">
              {staffTitle} · {property?.location}
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#D6AC32]/40 bg-[#D6AC32]/10 px-4 py-1.5 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
            <Shield className="h-3.5 w-3.5" strokeWidth={1.5} />
            Consented Property View Only
          </span>
        </div>

        {feedback && (
          <div className="rounded-xl border border-[#D6AC32]/45 bg-[#D6AC32]/10 px-5 py-3.5 text-sm text-[#F2F0E9]">
            {feedback}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-[#F2F0E9]/55">Loading property queue...</p>
        ) : (
          <div
            data-mobile-stack
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Property Service Requests */}
            <div className="lg:col-span-7 space-y-5">
              <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                Service Requests ({requests.length})
              </h2>
              {requests.length === 0 ? (
                <p className="text-sm text-[#F2F0E9]/55">
                  No requests currently queued for this property.
                </p>
              ) : (
                <div className="space-y-4">
                  {requests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]">
                            {req.user_name} · {req.category} · {req.source}
                          </p>
                          <h3 className="mt-1 font-serif-editorial text-2xl text-[#F2F0E9]">
                            {req.title}
                          </h3>
                        </div>
                        <span className="rounded-full border border-[#D6AC32]/40 px-3 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#D6AC32]">
                          {req.status}
                        </span>
                      </div>

                      <p className="text-sm text-[#F2F0E9]/75 font-light">
                        {req.details}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[#F2F0E9]/10 items-end">
                        <div className="sm:col-span-4">
                          <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/45 mb-1">
                            Status
                          </label>
                          <select
                            value={statusDraft[req.id] || req.status}
                            onChange={(e) =>
                              setStatusDraft((prev) => ({
                                ...prev,
                                [req.id]: e.target.value as ServiceRequestStatus,
                              }))
                            }
                            className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-5">
                          <label className="block text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/45 mb-1">
                            Operational Note
                          </label>
                          <input
                            type="text"
                            value={notesDraft[req.id] ?? ""}
                            onChange={(e) =>
                              setNotesDraft((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-3 py-2 text-xs text-[#F2F0E9]"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleUpdateRequest(req.id)}
                          className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#D6AC32] py-2 px-4 text-xs font-medium uppercase tracking-[0.14em] text-[#080808] hover:bg-[#F2F0E9] transition-colors cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                          Save
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Consented Guest Continuity & Reservations */}
            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 space-y-4">
                <h2 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                  Upcoming Property Stays ({reservations.length})
                </h2>
                {reservations.map((r) => (
                  <div
                    key={String(r.id)}
                    className="rounded-xl border border-[#F2F0E9]/10 bg-[#080808] p-4 text-xs space-y-1"
                  >
                    <p className="font-medium text-[#F2F0E9]">
                      {String(r.guest_name)} · {String(r.room_type)}
                    </p>
                    <p className="text-[#D6AC32]">
                      {String(r.check_in)} → {String(r.check_out)} ({String(r.status)})
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 space-y-4">
                <h2 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                  Consented Guest Preferences
                </h2>
                {Object.entries(consentedProfiles).map(([gid, guest]) => (
                  <div
                    key={gid}
                    className="rounded-xl border border-[#F2F0E9]/10 bg-[#080808] p-4 space-y-3"
                  >
                    <div>
                      <p className="font-serif-editorial text-xl text-[#F2F0E9]">
                        {guest.guestName}
                      </p>
                      <p className="text-[11px] text-[#F2F0E9]/60 mt-0.5">
                        {guest.summaryBio}
                      </p>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {guest.preferences.map((p, idx) => (
                        <div key={idx} className="flex justify-between gap-2 border-b border-[#F2F0E9]/6 pb-1">
                          <span className="text-[#D6AC32]/85">{p.key_name}</span>
                          <span className="text-[#F2F0E9]/85 text-right">{p.value_text}</span>
                        </div>
                      ))}
                    </div>
                    {guest.memories.length > 0 && (
                      <div className="pt-1 text-[11px] text-[#F2F0E9]/70">
                        <p className="uppercase tracking-[0.14em] text-[#F2F0E9]/45 mb-1">
                          Guest Notes
                        </p>
                        {guest.memories.map((m, i) => (
                          <p key={i}>· {m.memory_text}</p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
