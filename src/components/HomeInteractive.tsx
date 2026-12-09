"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Compass,
  Send,
  Sparkles,
} from "lucide-react";
import {
  ExperienceRecord,
  MembershipPlan,
  PropertyRecord,
  PropertyServiceRecord,
} from "@/lib/types";
import { formatAnnualPrice } from "@/lib/format";
import { useSojourn } from "./SojournProvider";

const CORE_SERVICES = [
  {
    title: "Personalised stays",
    category: "Room Comfort",
    description:
      "Room temperature, pillow firmness, lighting warmth, and quiet-wing placement calibrated before you cross the threshold.",
  },
  {
    title: "Personal concierge",
    category: "Concierge",
    description:
      "Sojo coordinates directly with property continuity desks so every request reflects your saved context.",
  },
  {
    title: "Wellness and experiences",
    category: "Wellness",
    description:
      "Private thermal suites, recovery rituals, and movement sessions matched to your verified comfort preferences.",
  },
  {
    title: "Arrival and departure assistance",
    category: "Arrival & Departure",
    description:
      "Discreet tarmac or terminal transfers, effortless suite entry, and calm departure timing.",
  },
  {
    title: "Personal hospitality profile",
    category: "Hospitality",
    description:
      "One structured memory of what feels right—carried seamlessly from Mallorca to Kyoto with your consent.",
  },
  {
    title: "Exclusive member experiences",
    category: "Experiences",
    description:
      "Off-menu tasting tables, dawn courtyard rituals, and private coastal charters open exclusively to active members.",
  },
  {
    title: "Cross-property recognition",
    category: "Arrival",
    description:
      "Arrive as a known guest at every participating sanctuary without repeating yourself at reception.",
  },
  {
    title: "Personalised surprises",
    category: "Dining",
    description:
      "Five curated gestures each year—from single-cultivar arrival tea to private patisserie creations.",
  },
];

interface HomeInteractiveProps {
  properties: PropertyRecord[];
  services: PropertyServiceRecord[];
  experiences: ExperienceRecord[];
  plans: MembershipPlan[];
  settings: Record<string, string>;
}

export function HomeInteractive({
  properties,
  services,
  experiences,
  plans,
  settings,
}: HomeInteractiveProps) {
  const { authenticated } = useSojourn();
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    properties[0]?.id || "",
  );
  const [sojoPrompt, setSojoPrompt] = useState(
    "I would prefer green tea when I arrive.",
  );
  const [sojoReply, setSojoReply] = useState<string>(
    "I can guide you through our participating sanctuaries, verify available wellness and dining rituals, or—once your membership is active—queue your arrival tea and suite calibration directly with Amanecer Sanctuary's continuity desk.",
  );
  const [sojoLoading, setSojoLoading] = useState(false);

  const selectedProperty =
    properties.find((p) => p.id === selectedPropertyId) || properties[0];
  const verifiedServicesForSelected = services.filter(
    (s) => s.property_id === selectedProperty?.id && s.available,
  );

  const askSojoPreview = async (promptText: string) => {
    setSojoLoading(true);
    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: promptText,
          propertyId: selectedProperty?.id,
        }),
      });
      const data = await res.json();
      if (data.reply) setSojoReply(data.reply);
    } catch {
      setSojoReply(
        "Sojo is currently preparing your response. Open the full AI Concierge workspace to continue.",
      );
    } finally {
      setSojoLoading(false);
    }
  };

  return (
    <div className="bg-[#080808] text-[#F2F0E9]">
      {/* 1. CINEMATIC HERO */}
      <section className="relative min-h-[96vh] w-full flex items-end overflow-hidden">
        <img
          src="/images/hero-sanctuary.jpg"
          alt="Sojourn Cliffside Sanctuary overlooking the sea at twilight"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/55 to-[#080808]/35"
        />

        <div
          data-mobile-pad
          className="relative z-10 mx-auto w-full max-w-7xl px-8 md:px-14 pb-20 pt-36"
        >
          <p className="mb-4 text-[11px] uppercase tracking-[0.34em] text-metallic-gold">
            Explain Yourself Once · A Stay That Remembers You
          </p>
          <h1 className="font-serif-editorial max-w-4xl text-5xl md:text-7xl font-normal leading-[1.04] tracking-[-0.01em] text-[#F2F0E9]">
            {settings.hero_headline || "Hospitality, Beyond the Ordinary."}
          </h1>
          <p className="mt-6 max-w-xl text-base md:text-lg font-light leading-relaxed text-[#F2F0E9]/82">
            {settings.hero_subcopy ||
              "An invitation to experience a more personal way of travelling, staying and belonging."}
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a
              href="#about"
              className="inline-flex items-center gap-2.5 rounded-full bg-metallic-gold px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] transition-all"
            >
              Discover Sojourn
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </a>
            <Link
              href="/membership"
              className="inline-flex items-center gap-2.5 rounded-full border border-[#F2F0E9]/35 bg-[#080808]/55 px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#F2F0E9] backdrop-blur-sm hover:border-[#D6AC32] hover:text-[#D6AC32] transition-colors"
            >
              Explore Membership
            </Link>
            {authenticated && (
              <Link
                href="/member"
                className="inline-flex items-center gap-2 px-4 py-3 text-xs uppercase tracking-[0.2em] text-[#D6AC32] hover:text-[#F2F0E9] transition-colors"
              >
                Enter Member Sanctuary
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 2. INTRODUCTION */}
      <section
        id="about"
        data-mobile-pad
        className="mx-auto max-w-7xl px-8 md:px-14 py-24 md:py-32 border-b border-[#F2F0E9]/10"
      >
        <div
          data-mobile-stack
          className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center"
        >
          <div className="lg:col-span-6 space-y-6">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              01 · The Sojourn Idea
            </p>
            <h2 className="font-serif-editorial text-4xl md:text-5xl leading-[1.1] text-[#F2F0E9]">
              A Different Way to Experience Hospitality.
            </h2>
            <p className="text-base leading-relaxed text-[#F2F0E9]/75 font-light">
              Even at the world&apos;s finest hotels, every new check-in asks you to start from zero—the quiet room away from the lift, how you take your morning tea, the pillow that lets you sleep.
            </p>
            <p className="text-base leading-relaxed text-[#F2F0E9]/75 font-light">
              Explain yourself once. We&apos;ve got you covered the rest of the year—your living Hospitality Profile arrives before you do, so every participating sanctuary already knows.
            </p>
            <div className="pt-2 flex flex-wrap gap-6 text-xs uppercase tracking-[0.18em] text-[#F2F0E9]/60">
              <span className="border-l border-[#D6AC32] pl-3">
                Shared Guest Memory
              </span>
              <span className="border-l border-[#D6AC32] pl-3">
                Consent-Led Privacy
              </span>
              <span className="border-l border-[#D6AC32] pl-3">
                Verified Property Services
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-[#F2F0E9]/12">
              <img
                src="/images/philosophy-detail.jpg"
                alt="Handcrafted stoneware tea ritual in a travertine sanctuary suite"
                className="w-full h-[420px] object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#080808] via-[#080808]/65 to-transparent p-6">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#D6AC32]">
                  Pre-Arrival Calibration
                </p>
                <p className="mt-1 text-sm text-[#F2F0E9]/85">
                  Warm morning light, travertine stillness, and your preferred tea prepared fifteen minutes prior to check-in.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. PHILOSOPHY */}
      <section
        id="philosophy"
        data-mobile-pad
        className="mx-auto max-w-7xl px-8 md:px-14 py-24 border-b border-[#F2F0E9]/10"
      >
        <div className="max-w-2xl mb-14">
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
            02 · Our Philosophy
          </p>
          <h2 className="mt-3 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
            Three Quiet Principles.
          </h2>
        </div>

        <div
          data-mobile-stack
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {[
            {
              num: "I",
              title: "Recognition",
              copy: "Being recognised without having to introduce yourself again.",
              detail:
                "Your preferences travel discreetly ahead of your arrival, allowing hosts to welcome you with quiet precision rather than intake forms.",
            },
            {
              num: "II",
              title: "Continuity",
              copy: "A familiar experience across participating properties.",
              detail:
                "Whether checking into a limestone sanctuary in Mallorca or a cedar pavilion in Kyoto, the essentials you care about remain constant.",
            },
            {
              num: "III",
              title: "Personalisation",
              copy: "Hospitality that adapts to the individual.",
              detail:
                "Built around confirmed preferences, seasonal or temporary notes, and explicit permission—never assumptions.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="group rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-8 transition-all duration-300 hover:border-[#D6AC32]/50 hover:bg-[#F2F0E9]/[0.04]"
            >
              <span className="font-serif-editorial text-2xl text-[#D6AC32]">
                {item.num}
              </span>
              <h3 className="mt-4 font-serif-editorial text-3xl text-[#F2F0E9]">
                {item.title}
              </h3>
              <p className="mt-3 text-sm font-medium text-[#F2F0E9]/90 leading-relaxed">
                {item.copy}
              </p>
              <p className="mt-3 text-sm font-light text-[#F2F0E9]/60 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. HOTEL PARTNERSHIPS */}
      <section
        id="partnerships"
        data-mobile-pad
        className="mx-auto max-w-7xl px-8 md:px-14 py-24 border-b border-[#F2F0E9]/10"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <div className="flex items-center gap-3">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
                03 · Hotel Partnerships
              </p>
              <span className="rounded-full border border-[#D6AC32]/35 bg-[#D6AC32]/10 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                Demonstration Collection
              </span>
            </div>
            <h2 className="mt-3 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              Exceptional Stays. Connected by Sojourn.
            </h2>
          </div>
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#D6AC32] hover:text-[#F2F0E9] transition-colors"
          >
            <Compass className="h-4 w-4" strokeWidth={1.4} />
            Open Concept Search
          </Link>
        </div>

        <div
          data-mobile-stack
          className="grid grid-cols-1 md:grid-cols-2 gap-8"
        >
          {properties.map((prop) => {
            const propSvcs = services.filter(
              (s) => s.property_id === prop.id && s.available,
            );
            const propExps = experiences.filter(
              (e) => e.property_id === prop.id && e.available,
            );

            return (
              <article
                key={prop.id}
                className="group overflow-hidden rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] transition-all duration-300 hover:border-[#D6AC32]/50"
              >
                <div className="relative h-64 overflow-hidden">
                  <img
                    src={prop.image_url}
                    alt={`${prop.name} in ${prop.location}`}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-transparent to-[#080808]/35" />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="rounded-full border border-[#F2F0E9]/25 bg-[#080808]/80 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-[#F2F0E9] backdrop-blur-sm">
                      {prop.category}
                    </span>
                    {prop.is_demonstration && (
                      <span className="rounded-full border border-[#D6AC32]/40 bg-[#080808]/80 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32] backdrop-blur-sm">
                        Demo Partner
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-7 space-y-5">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#D6AC32]">
                      {prop.location}
                    </p>
                    <h3 className="mt-1 font-serif-editorial text-3xl text-[#F2F0E9]">
                      {prop.name}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#F2F0E9]/70 font-light">
                      {prop.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#F2F0E9]/10 text-xs">
                    <div>
                      <p className="uppercase tracking-[0.16em] text-[#F2F0E9]/45 mb-2">
                        Key Amenities
                      </p>
                      <ul className="space-y-1 text-[#F2F0E9]/80">
                        {prop.amenities.slice(0, 3).map((a) => (
                          <li key={a} className="truncate">
                            · {a}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="uppercase tracking-[0.16em] text-[#F2F0E9]/45 mb-2">
                        Verified Continuity
                      </p>
                      <p className="text-[#F2F0E9]/80">
                        {propSvcs.length} active services
                      </p>
                      <p className="text-[#D6AC32]/85 mt-1">
                        {propExps.length} curated experiences
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between">
                    <Link
                      href={`/properties/${prop.slug}`}
                      className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#F2F0E9] group-hover:text-[#D6AC32] transition-colors"
                    >
                      Explore Sanctuary & Services
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 5. SERVICES WITH VERIFIED PROPERTY ELIGIBILITY */}
      <section
        id="services"
        data-mobile-pad
        className="mx-auto max-w-7xl px-8 md:px-14 py-24 border-b border-[#F2F0E9]/10"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              04 · Services
            </p>
            <h2 className="mt-3 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              Everything Considered. Every Detail Personal.
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label
              htmlFor="verify-property-select"
              className="text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55"
            >
              Verify availability at:
            </label>
            <select
              id="verify-property-select"
              value={selectedProperty?.id || ""}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="rounded-full border border-[#F2F0E9]/20 bg-[#080808] px-4 py-2 text-xs text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.country})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          data-mobile-stack
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"
        >
          {CORE_SERVICES.map((svc) => {
            const matchingPropServices = verifiedServicesForSelected.filter(
              (ps) =>
                ps.category.toLowerCase().includes(svc.category.toLowerCase()) ||
                svc.category === "Hospitality" ||
                svc.category === "Concierge",
            );
            const isVerifiedAtProp = matchingPropServices.length > 0;

            return (
              <div
                key={svc.title}
                className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 flex flex-col justify-between"
              >
                <div>
                  <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                    {svc.title}
                  </h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#F2F0E9]/65 font-light">
                    {svc.description}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-[#F2F0E9]/10 flex items-center justify-between text-[10px] uppercase tracking-[0.16em]">
                  <span className="text-[#F2F0E9]/45">
                    {selectedProperty?.name}
                  </span>
                  <span
                    className={
                      isVerifiedAtProp ? "text-[#D6AC32]" : "text-[#F2F0E9]/40"
                    }
                  >
                    {isVerifiedAtProp ? "Verified Available" : "On Request"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. SOJO AI CONCIERGE PREVIEW */}
      <section
        id="concierge"
        data-mobile-pad
        className="mx-auto max-w-7xl px-8 md:px-14 py-24 border-b border-[#F2F0E9]/10"
      >
        <div
          data-mobile-stack
          className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center"
        >
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              05 · AI Concierge
            </p>
            <h2 className="font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              Consider It Taken Care Of.
            </h2>
            <p className="text-base leading-relaxed text-[#F2F0E9]/72 font-light">
              Meet <span className="text-[#F2F0E9] font-normal">Sojo</span>—your intelligent hospitality concierge. Sojo draws on your approved Hospitality Profile, current sanctuary, and verified property services to coordinate thoughtful details without friction.
            </p>
            <div className="pt-2">
              <Link
                href="/concierge"
                className="inline-flex items-center gap-2 rounded-full border border-[#D6AC32]/50 bg-[#D6AC32]/10 px-6 py-3 text-xs uppercase tracking-[0.2em] text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                Open Full Sojo Workspace
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.025] p-6 md:p-8 space-y-5">
              <div className="flex items-center justify-between border-b border-[#F2F0E9]/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full border border-[#D6AC32]/50 bg-[#D6AC32]/12 flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.4} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#F2F0E9]">
                      Sojo Interactive Preview
                    </p>
                    <p className="text-[11px] text-[#F2F0E9]/50">
                      Context: {selectedProperty?.name || "Sojourn Collection"}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]/85">
                  Live Assistant
                </span>
              </div>

              <div className="rounded-xl border border-[#F2F0E9]/10 bg-[#080808] p-4 min-h-[112px] text-sm leading-relaxed text-[#F2F0E9]/85 whitespace-pre-line">
                {sojoLoading ? "Sojo is reviewing property availability..." : sojoReply}
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  "I would prefer green tea when I arrive.",
                  "Find wellness experiences available at my hotel.",
                  "Can you arrange a quiet dinner for two?",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setSojoPrompt(sample);
                      askSojoPreview(sample);
                    }}
                    className="rounded-full border border-[#F2F0E9]/15 px-3 py-1.5 text-[11px] text-[#F2F0E9]/75 hover:border-[#D6AC32]/60 hover:text-[#D6AC32] transition-colors cursor-pointer"
                  >
                    “{sample}”
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  askSojoPreview(sojoPrompt);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={sojoPrompt}
                  onChange={(e) => setSojoPrompt(e.target.value)}
                  placeholder="Ask Sojo about an upcoming stay or service..."
                  className="flex-1 rounded-full border border-[#F2F0E9]/20 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/35 focus:border-[#D6AC32] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sojoLoading}
                  className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#080808] hover:bg-[#F2F0E9] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Ask
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* 7. MEMBERSHIP OVERVIEW */}
      <section
        id="membership"
        data-mobile-pad
        className="mx-auto max-w-7xl px-8 md:px-14 py-24 border-b border-[#F2F0E9]/10"
      >
        <div className="max-w-3xl mb-14">
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
            06 · Membership
          </p>
          <h2 className="mt-3 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
            {settings.membership_headline ||
              "More Than a Membership. A More Personal Way to Stay."}
          </h2>
          <p className="mt-4 text-base text-[#F2F0E9]/70 font-light">
            Annual membership structure with configurable tiers, verified payment activation, and five personalised surprises each membership year.
          </p>
        </div>

        <div
          data-mobile-stack
          className="grid grid-cols-1 md:grid-cols-3 gap-7"
        >
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.02] p-8 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    {plan.name}
                  </h3>
                  <span className="rounded-full border border-[#D6AC32]/35 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                    {plan.surprises_per_year} Surprises / Yr
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#F2F0E9]/65">{plan.tagline}</p>

                <div className="mt-6 pb-6 border-b border-[#F2F0E9]/10">
                  <span className="font-serif-editorial text-4xl text-metallic-gold">
                    {formatAnnualPrice(plan.annual_price_cents, plan.currency)}
                  </span>
                  <span className="text-xs uppercase tracking-[0.18em] text-[#F2F0E9]/50 ml-2">
                    / year
                  </span>
                </div>

                <ul className="mt-6 space-y-3">
                  {plan.benefits.map((b) => (
                    <li
                      key={b}
                      className="flex items-start gap-3 text-sm text-[#F2F0E9]/82 font-light"
                    >
                      <Check
                        className="h-4 w-4 text-[#D6AC32] shrink-0 mt-0.5"
                        strokeWidth={1.6}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-5 border-t border-[#F2F0E9]/10 flex items-center justify-between gap-4">
                <p className="text-xs text-[#F2F0E9]/50">
                  {plan.eligibility_notes}
                </p>
                <Link
                  href="/membership"
                  className="shrink-0 rounded-full bg-metallic-gold px-6 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[#080808] transition-all"
                >
                  Proceed
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. CLOSING CTA */}
      <section
        data-mobile-pad
        className="mx-auto max-w-5xl px-8 md:px-14 py-28 text-center"
      >
        <p className="text-[11px] uppercase tracking-[0.3em] text-[#D6AC32]">
          Begin Your Continuity
        </p>
        <h2 className="mt-4 font-serif-editorial text-4xl md:text-6xl text-[#F2F0E9]">
          Wherever You Go, Familiarity Follows.
        </h2>
        <p className="mt-5 text-base text-[#F2F0E9]/70 font-light max-w-xl mx-auto">
          Create your Hospitality Profile manually or through a guided AI conversation—then carry that recognition across every stay.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            href={authenticated ? "/member" : "/register"}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#D6AC32] px-8 py-4 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] hover:bg-[#F2F0E9] transition-colors"
          >
            Your Next Stay Starts Here
            <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
          </Link>
        </div>
      </section>
    </div>
  );
}
