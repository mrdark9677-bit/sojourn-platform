"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  Sparkles,
  Utensils,
  Waves,
} from "lucide-react";
import {
  ExperienceRecord,
  PropertyRecord,
  PropertyServiceRecord,
} from "@/lib/types";
import { useSojourn } from "@/components/SojournProvider";

export default function PropertyDetailPage() {
  const params = useParams<{ slug: string }>();
  const { authenticated, effectiveMembershipStatus } = useSojourn();
  const [property, setProperty] = useState<PropertyRecord | null>(null);
  const [services, setServices] = useState<PropertyServiceRecord[]>([]);
  const [experiences, setExperiences] = useState<ExperienceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string>("");
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDetails, setRequestDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/properties?slug=${encodeURIComponent(params.slug)}`)
      .then((r) => r.json())
      .then((d) => {
        setProperty(d.property ?? null);
        setServices(d.services ?? []);
        setExperiences(d.experiences ?? []);
      })
      .finally(() => setLoading(false));
  }, [params.slug]);

  const handleRequestService = async (svc: PropertyServiceRecord) => {
    if (!property) return;
    setSubmitting(true);
    setFeedback("");
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          serviceId: svc.id,
          title: svc.title,
          category: svc.category,
          details: `Requested from ${property.name} sanctuary page (${svc.description})`,
          source: "property",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Unable to submit request.");
      } else {
        setFeedback(
          `Request submitted ("${svc.title}") — Status: Submitted, awaiting confirmation by ${property.name}.`,
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterDemoStay = async () => {
    if (!property) return;
    setSubmitting(true);
    setFeedback("");
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          roomType: property.room_features[0] || "Sanctuary Suite",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Sign in to register a demonstration stay.");
      } else {
        setFeedback(
          `Demonstration stay registered at ${property.name}. View it in your Member Area or share preferences with Sojo.`,
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property || !requestTitle.trim()) return;
    setSubmitting(true);
    setFeedback("");
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          title: requestTitle,
          details: requestDetails || requestTitle,
          category: "Property Request",
          source: "property",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Unable to submit request.");
      } else {
        setRequestTitle("");
        setRequestDetails("");
        setFeedback(
          `Custom request submitted to ${property.name}. Track status under My Requests.`,
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080808] flex items-center justify-center text-sm text-[#F2F0E9]/60">
        Loading sanctuary details...
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-[#080808] flex flex-col items-center justify-center px-6 text-center">
        <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
          Sanctuary Not Found
        </h1>
        <Link
          href="/discover"
          className="mt-6 rounded-full border border-[#D6AC32] px-6 py-2.5 text-xs uppercase tracking-[0.2em] text-[#D6AC32]"
        >
          Return to Concept Search
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0E9] pb-24">
      {/* Hero Banner */}
      <div className="relative h-[58vh] min-h-[420px] w-full overflow-hidden">
        <img
          src={property.image_url}
          alt={property.name}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/45 to-[#080808]/35" />

        <div
          data-mobile-pad
          className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-8 md:px-14 pb-12"
        >
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#F2F0E9]/70 hover:text-[#D6AC32] mb-5"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            All Participating Sanctuaries
          </Link>
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <span className="text-[11px] uppercase tracking-[0.24em] text-[#D6AC32]">
              {property.location}
            </span>
            {property.is_demonstration && (
              <span className="rounded-full border border-[#D6AC32]/40 bg-[#080808]/80 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                Demonstration Property
              </span>
            )}
          </div>
          <h1 className="font-serif-editorial text-4xl md:text-6xl text-[#F2F0E9]">
            {property.name}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-[#F2F0E9]/80 font-light">
            {property.tagline}
          </p>
        </div>
      </div>

      <div
        data-mobile-pad
        className="mx-auto max-w-7xl px-8 md:px-14 pt-12 space-y-16"
      >
        {feedback && (
          <div className="rounded-xl border border-[#D6AC32]/45 bg-[#D6AC32]/10 px-5 py-4 text-sm text-[#F2F0E9]">
            {feedback}
          </div>
        )}

        {/* Overview + Actions */}
        <div
          data-mobile-stack
          className="grid grid-cols-1 lg:grid-cols-12 gap-12"
        >
          <div className="lg:col-span-7 space-y-6">
            <p className="text-base leading-relaxed text-[#F2F0E9]/80 font-light">
              {property.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
              <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6">
                <h2 className="font-serif-editorial text-2xl text-[#F2F0E9] mb-4">
                  Room Features
                </h2>
                <ul className="space-y-2 text-sm text-[#F2F0E9]/75 font-light">
                  {property.room_features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5">
                      <Check className="h-3.5 w-3.5 text-[#D6AC32]" strokeWidth={1.6} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6">
                <h2 className="font-serif-editorial text-2xl text-[#F2F0E9] mb-4">
                  Amenities
                </h2>
                <ul className="space-y-2 text-sm text-[#F2F0E9]/75 font-light">
                  {property.amenities.map((a) => (
                    <li key={a} className="flex items-center gap-2.5">
                      <Check className="h-3.5 w-3.5 text-[#D6AC32]" strokeWidth={1.6} />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6">
                <h3 className="flex items-center gap-2 font-serif-editorial text-2xl text-[#F2F0E9] mb-3">
                  <Utensils className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.4} />
                  Dining Highlights
                </h3>
                <ul className="space-y-1.5 text-sm text-[#F2F0E9]/70 font-light">
                  {property.dining_highlights.map((d) => (
                    <li key={d}>· {d}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6">
                <h3 className="flex items-center gap-2 font-serif-editorial text-2xl text-[#F2F0E9] mb-3">
                  <Waves className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.4} />
                  Wellness Sanctuary
                </h3>
                <ul className="space-y-1.5 text-sm text-[#F2F0E9]/70 font-light">
                  {property.wellness_highlights.map((w) => (
                    <li key={w}>· {w}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Right Column: Verified Services & Stay Actions */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-[#D6AC32]/30 bg-[#F2F0E9]/[0.025] p-6 space-y-4">
              <h2 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                Coordinate With {property.name}
              </h2>
              <p className="text-xs text-[#F2F0E9]/65 leading-relaxed">
                {effectiveMembershipStatus === "active"
                  ? "Your Active Membership enables direct continuity service requests and pre-arrival calibration."
                  : authenticated
                    ? "Your account is signed in. Select a membership plan and click Proceed to unlock property services and stay coordination."
                    : "Sign in, select a membership plan, and click Proceed to unlock property services and stay coordination."}
              </p>
              <div className="flex flex-wrap gap-3">
                {effectiveMembershipStatus !== "active" && (
                  <Link
                    href="/membership"
                    className="inline-flex items-center gap-2 rounded-full bg-metallic-gold px-5 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#080808]"
                  >
                    Activate via Proceed
                  </Link>
                )}
                <button
                  type="button"
                  disabled={submitting || effectiveMembershipStatus !== "active"}
                  onClick={handleRegisterDemoStay}
                  className="inline-flex items-center gap-2 rounded-full border border-[#F2F0E9]/25 px-4 py-2.5 text-xs uppercase tracking-[0.16em] text-[#F2F0E9] hover:border-[#D6AC32] hover:text-[#D6AC32] transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <CalendarCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Add Demonstration Stay
                </button>
                <Link
                  href={`/concierge?property=${property.id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-metallic-gold px-5 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#080808]"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Ask Sojo About Here
                </Link>
              </div>
            </div>

            {/* Verified Services List */}
            <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 space-y-4">
              <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                Verified Property Services
              </h3>
              <div className="space-y-3">
                {services.map((svc) => (
                  <div
                    key={svc.id}
                    className="rounded-xl border border-[#F2F0E9]/10 bg-[#080808] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#F2F0E9]">
                          {svc.title}
                        </p>
                        <p className="text-[11px] text-[#D6AC32]/85">
                          {svc.category} · Lead time {svc.lead_time_hours}h
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleRequestService(svc)}
                        className="shrink-0 rounded-full border border-[#D6AC32]/45 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors cursor-pointer"
                      >
                        Request
                      </button>
                    </div>
                    <p className="text-xs text-[#F2F0E9]/60">{svc.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Custom Request Form */}
            <form
              onSubmit={handleCustomRequest}
              className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 space-y-3"
            >
              <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                Custom Continuity Request
              </h3>
              <input
                type="text"
                value={requestTitle}
                onChange={(e) => setRequestTitle(e.target.value)}
                placeholder="e.g., Quiet upper-floor suite away from lifts"
                className="w-full rounded-xl border border-[#F2F0E9]/15 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/35 focus:border-[#D6AC32] focus:outline-none"
              />
              <textarea
                rows={2}
                value={requestDetails}
                onChange={(e) => setRequestDetails(e.target.value)}
                placeholder="Additional timing or context for the property host..."
                className="w-full rounded-xl border border-[#F2F0E9]/15 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/35 focus:border-[#D6AC32] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !requestTitle.trim()}
                className="w-full rounded-full bg-[#D6AC32] py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[#080808] hover:bg-[#F2F0E9] transition-colors disabled:opacity-45 cursor-pointer"
              >
                Submit to Property Desk
              </button>
            </form>
          </div>
        </div>

        {/* Experiences at this property */}
        {experiences.length > 0 && (
          <section className="space-y-6 pt-6 border-t border-[#F2F0E9]/10">
            <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
              Curated Experiences at {property.name}
            </h2>
            <div
              data-mobile-stack
              className="grid grid-cols-1 md:grid-cols-2 gap-6"
            >
              {experiences.map((exp) => (
                <div
                  key={exp.id}
                  className="flex flex-col sm:flex-row overflow-hidden rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02]"
                >
                  <img
                    src={exp.image_url}
                    alt={exp.title}
                    className="h-48 sm:h-auto sm:w-44 object-cover"
                  />
                  <div className="p-5 flex flex-col justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]">
                        {exp.category} · {exp.duration}
                      </p>
                      <h3 className="mt-1 font-serif-editorial text-2xl text-[#F2F0E9]">
                        {exp.title}
                      </h3>
                      <p className="mt-2 text-xs text-[#F2F0E9]/65 leading-relaxed">
                        {exp.description}
                      </p>
                    </div>
                    <Link
                      href="/experiences"
                      className="mt-4 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#D6AC32] hover:text-[#F2F0E9]"
                    >
                      Explore Member Surprises →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
