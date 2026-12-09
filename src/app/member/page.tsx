"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Compass,
  CreditCard,
  Gift,
  ListChecks,
  Sparkles,
  User,
} from "lucide-react";
import { useSojourn } from "@/components/SojournProvider";
import { ServiceRequestRecord } from "@/lib/types";

interface ReservationRow {
  id: string;
  property_id: string;
  property_name: string;
  property_location: string;
  property_slug: string;
  room_type: string;
  check_in: string;
  check_out: string;
  guests_count: number;
  status: string;
  image_url: string;
}

export default function MemberAreaPage() {
  const { authenticated, user, membership, effectiveMembershipStatus, onboardingCompleted } =
    useSojourn();
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [prefCount, setPrefCount] = useState(0);

  useEffect(() => {
    if (!authenticated) return;
    Promise.all([
      fetch("/api/profile").then((r) => r.json()),
      fetch("/api/requests").then((r) => r.json()),
    ]).then(([profData, reqData]) => {
      setReservations(profData.reservations || []);
      setPrefCount((profData.preferences || []).length);
      setRequests(reqData.requests || []);
    });
  }, [authenticated]);

  if (!authenticated) {
    return (
      <div
        data-mobile-pad
        className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-20 flex items-center justify-center"
      >
        <div className="max-w-md rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.02] p-8 text-center space-y-5">
          <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
            Member Sanctuary
          </h1>
          <p className="text-sm text-[#F2F0E9]/65">
            Sign in to access your stays, Hospitality Profile, Sojo concierge, and Personal Surprises.
          </p>
          <Link
            href="/login"
            className="inline-block rounded-full bg-[#D6AC32] px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const remainingSurprises = membership
    ? Math.max(0, membership.surprises_allocation - membership.surprises_used)
    : 0;

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-7xl space-y-12">
        {/* Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#F2F0E9]/10 pb-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              Member Sanctuary · Home
            </p>
            <h1 className="mt-2 font-serif-editorial text-4xl md:text-6xl text-[#F2F0E9]">
              Welcome Back, {user?.full_name}.
            </h1>
            <p className="mt-2 text-sm text-[#F2F0E9]/65">
              Membership Status:{" "}
              <span className="text-[#D6AC32] capitalize">
                {effectiveMembershipStatus.replace(/_/g, " ")}
              </span>
              {membership?.plan_name ? ` · ${membership.plan_name}` : ""}
            </p>
          </div>

          {effectiveMembershipStatus !== "active" ? (
            <Link
              href="/membership"
              className="rounded-full bg-metallic-gold px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
            >
              Choose Plan &amp; Click Proceed →
            </Link>
          ) : (
            !onboardingCompleted && (
              <Link
                href="/onboarding"
                className="rounded-full bg-metallic-gold px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
              >
                Complete Hospitality Profile →
              </Link>
            )
          )}
        </div>

        {effectiveMembershipStatus !== "active" && (
          <div className="rounded-2xl border border-metallic-gold bg-[#D6AC32]/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#F4DB7D]">
                Membership Activation Required for Services
              </p>
              <p className="text-sm text-[#F2F0E9]/85">
                Sojourn&apos;s concierge requests, stay coordination, and Personal Surprises unlock once you select a membership plan and click Proceed.
              </p>
            </div>
            <Link
              href="/membership"
              className="shrink-0 rounded-full bg-metallic-gold px-6 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
            >
              Go to Membership
            </Link>
          </div>
        )}

        {/* Member Quick Grid (All 9 Member Sections) */}
        <div
          data-mobile-stack
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
        >
          <Link
            href="/profile"
            className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.025] p-6 hover:border-[#D6AC32] transition-colors space-y-3"
          >
            <User className="h-5 w-5 text-[#D6AC32]" strokeWidth={1.4} />
            <p className="font-serif-editorial text-2xl text-[#F2F0E9]">
              My Profile
            </p>
            <p className="text-xs text-[#F2F0E9]/65">
              {prefCount} confirmed preferences &amp; sharing controls
            </p>
          </Link>

          <Link
            href="/concierge"
            className="rounded-2xl border border-[#D6AC32]/35 bg-[#D6AC32]/[0.06] p-6 hover:border-[#D6AC32] transition-colors space-y-3"
          >
            <Sparkles className="h-5 w-5 text-[#D6AC32]" strokeWidth={1.4} />
            <p className="font-serif-editorial text-2xl text-[#F2F0E9]">
              Sojo Concierge
            </p>
            <p className="text-xs text-[#F2F0E9]/70">
              Coordinate arrivals, rooms, dining &amp; wellness
            </p>
          </Link>

          <Link
            href="/experiences"
            className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.025] p-6 hover:border-[#D6AC32] transition-colors space-y-3"
          >
            <Gift className="h-5 w-5 text-[#D6AC32]" strokeWidth={1.4} />
            <p className="font-serif-editorial text-2xl text-[#F2F0E9]">
              Experiences &amp; Surprises
            </p>
            <p className="text-xs text-[#F2F0E9]/65">
              {remainingSurprises} of {membership?.surprises_allocation || 5} personal surprises remaining
            </p>
          </Link>

          <Link
            href="/requests"
            className="rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.025] p-6 hover:border-[#D6AC32] transition-colors space-y-3"
          >
            <ListChecks className="h-5 w-5 text-[#D6AC32]" strokeWidth={1.4} />
            <p className="font-serif-editorial text-2xl text-[#F2F0E9]">
              My Requests
            </p>
            <p className="text-xs text-[#F2F0E9]/65">
              {requests.length} tracked stay &amp; concierge requests
            </p>
          </Link>
        </div>

        {/* Stays + Discover */}
        <div
          data-mobile-stack
          className="grid grid-cols-1 lg:grid-cols-12 gap-8"
        >
          <div className="lg:col-span-7 rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-7 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Calendar className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.5} />
                <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                  Your Stays
                </h2>
              </div>
              <Link
                href="/discover"
                className="text-xs uppercase tracking-[0.16em] text-[#D6AC32]"
              >
                Explore Sanctuaries →
              </Link>
            </div>

            {reservations.length === 0 ? (
              <div className="rounded-xl border border-[#F2F0E9]/10 bg-[#080808] p-6 space-y-3">
                <p className="text-sm text-[#F2F0E9]/70">
                  No reservations are currently linked to your profile. Explore participating sanctuaries to register a demonstration stay.
                </p>
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#D6AC32]"
                >
                  Open Concept Search
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {reservations.map((res) => (
                  <div
                    key={res.id}
                    className="flex flex-col sm:flex-row gap-4 rounded-xl border border-[#F2F0E9]/12 bg-[#080808] overflow-hidden"
                  >
                    <img
                      src={res.image_url}
                      alt={res.property_name}
                      className="h-36 sm:h-auto sm:w-44 object-cover"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]">
                            {res.status}
                          </p>
                          <p className="text-[11px] text-[#F2F0E9]/55">
                            {res.check_in} → {res.check_out}
                          </p>
                        </div>
                        <h3 className="mt-1 font-serif-editorial text-2xl text-[#F2F0E9]">
                          {res.property_name}
                        </h3>
                        <p className="text-xs text-[#F2F0E9]/65">
                          {res.room_type} · {res.property_location}
                        </p>
                      </div>
                      <div className="mt-3 flex gap-4 text-xs">
                        <Link
                          href={`/properties/${res.property_slug}`}
                          className="text-[#D6AC32] hover:underline"
                        >
                          Property Details
                        </Link>
                        <Link
                          href={`/concierge?property=${res.property_id}`}
                          className="text-[#F2F0E9]/80 hover:text-[#D6AC32]"
                        >
                          Prepare Stay With Sojo
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Concept Search & Membership Shortcuts */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-7 space-y-4">
              <div className="flex items-center gap-2.5">
                <Compass className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.5} />
                <h2 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                  Concept Search
                </h2>
              </div>
              <p className="text-xs text-[#F2F0E9]/65 leading-relaxed">
                Search naturally by atmosphere or requirement—automatically matched against your confirmed Hospitality Profile.
              </p>
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 rounded-full border border-[#D6AC32]/50 px-5 py-2.5 text-xs uppercase tracking-[0.16em] text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors"
              >
                Launch Concept Search
              </Link>
            </div>

            <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-7 space-y-4">
              <div className="flex items-center gap-2.5">
                <CreditCard className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.5} />
                <h2 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                  Membership &amp; Renewal
                </h2>
              </div>
              <p className="text-xs text-[#F2F0E9]/65 leading-relaxed">
                {effectiveMembershipStatus === "active"
                  ? `Active through ${membership?.renewal_date || "Annual Cycle"}. Manage plan details and activity.`
                  : "Select an annual plan and click Proceed to activate your membership and unlock all Sojourn services."}
              </p>
              <Link
                href="/membership"
                className="inline-flex items-center gap-2 rounded-full bg-metallic-gold px-5 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#080808]"
              >
                {effectiveMembershipStatus === "active" ? "Manage Membership" : "Choose Plan & Proceed"}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
