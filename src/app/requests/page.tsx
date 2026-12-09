"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Sparkles } from "lucide-react";
import { ServiceRequestRecord } from "@/lib/types";
import { useSojourn } from "@/components/SojournProvider";

export default function MyRequestsPage() {
  const { authenticated } = useSojourn();
  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authenticated) {
      setLoading(false);
      return;
    }
    fetch("/api/requests", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setRequests(d.requests || []))
      .finally(() => setLoading(false));
  }, [authenticated]);

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#080808] flex flex-col items-center justify-center px-6 text-center">
        <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
          My Service Requests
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
      <div className="mx-auto max-w-5xl space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#F2F0E9]/10 pb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              Continuity Tracking
            </p>
            <h1 className="mt-2 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              My Requests
            </h1>
          </div>
          <Link
            href="/concierge"
            className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#080808]"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
            New Request via Sojo
          </Link>
        </div>

        {loading ? (
          <p className="text-sm text-[#F2F0E9]/55">Loading requests...</p>
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-[#F2F0E9]/12 p-10 text-center space-y-3">
            <p className="font-serif-editorial text-3xl text-[#F2F0E9]">
              No Requests Yet
            </p>
            <p className="text-sm text-[#F2F0E9]/60">
              Ask Sojo to prepare your room, arrange dining, or coordinate an arrival transfer.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {requests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-6 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]">
                      {req.property_name} · {req.category}
                    </p>
                    <h2 className="mt-1 font-serif-editorial text-2xl text-[#F2F0E9]">
                      {req.title}
                    </h2>
                  </div>
                  <span className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-full border border-[#D6AC32]/45 bg-[#D6AC32]/12 px-3.5 py-1 text-[11px] uppercase tracking-[0.14em] text-[#D6AC32]">
                    <Clock className="h-3 w-3" strokeWidth={1.5} />
                    {req.status}
                  </span>
                </div>

                <p className="text-sm text-[#F2F0E9]/75 font-light">
                  {req.details}
                </p>

                <div className="pt-3 border-t border-[#F2F0E9]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#F2F0E9]/55">
                  <span>
                    Property Staff Notes: {req.staff_notes || "Pending review"}
                  </span>
                  <span>Updated {req.updated_at.slice(0, 16).replace("T", " ")}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
