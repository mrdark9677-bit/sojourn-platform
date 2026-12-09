"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Compass, Search, Sparkles } from "lucide-react";
import { PropertyRecord, PropertyServiceRecord } from "@/lib/types";

interface SearchResult {
  property: PropertyRecord;
  score: number;
  matchReasons: string[];
  matchingServices: PropertyServiceRecord[];
}

const EXAMPLE_CONCEPTS = [
  "I want a peaceful weekend away.",
  "Find a hotel with a good wellness experience.",
  "I want a quiet room with a sea view.",
  "Find a property suitable for a family vacation.",
  "I want somewhere with exceptional dining.",
];

export default function ConceptSearchPage() {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("All");
  const [category, setCategory] = useState("All");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [concepts, setConcepts] = useState<string[]>([]);
  const [personalized, setPersonalized] = useState(false);
  const [loading, setLoading] = useState(true);

  const runSearch = async (q = query, r = region, c = category) => {
    setLoading(true);
    try {
      const res = await fetch("/api/concept-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, region: r, category: c }),
      });
      const data = await res.json();
      setResults(data.results || []);
      setConcepts(data.interpretedConcepts || []);
      setPersonalized(Boolean(data.personalizedForUser));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch("", "All", "All");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-7xl space-y-12">
        <div className="max-w-3xl space-y-4">
          <div className="flex items-center gap-3">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              Concept Search &amp; Discovery
            </p>
            {personalized && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D6AC32]/40 bg-[#D6AC32]/10 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                <Sparkles className="h-3 w-3" strokeWidth={1.5} />
                Personalised From Profile
              </span>
            )}
          </div>
          <h1 className="font-serif-editorial text-4xl md:text-6xl text-[#F2F0E9]">
            Search by Feeling, Need, or Intention.
          </h1>
          <p className="text-base font-light text-[#F2F0E9]/72 leading-relaxed">
            Describe the stay you have in mind. Concept Search interprets your request against verified property data, room attributes, dining, wellness offerings, and available services.
          </p>
        </div>

        {/* Search Input + Filters */}
        <div className="rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.025] p-6 md:p-8 space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(query, region, category);
            }}
            className="flex flex-col md:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search
                className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#D6AC32]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='e.g., "I want a quiet room with a sea view"'
                className="w-full rounded-full border border-[#F2F0E9]/20 bg-[#080808] pl-11 pr-5 py-3.5 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/35 focus:border-[#D6AC32] focus:outline-none"
              />
            </div>

            <select
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                runSearch(query, e.target.value, category);
              }}
              aria-label="Filter by region"
              className="rounded-full border border-[#F2F0E9]/20 bg-[#080808] px-5 py-3.5 text-xs text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
            >
              <option value="All">All Regions</option>
              <option value="Mediterranean">Mediterranean</option>
              <option value="East Asia">East Asia</option>
            </select>

            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                runSearch(query, region, e.target.value);
              }}
              aria-label="Filter by sanctuary category"
              className="rounded-full border border-[#F2F0E9]/20 bg-[#080808] px-5 py-3.5 text-xs text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
            >
              <option value="All">All Sanctuary Types</option>
              <option value="Coastal Estate">Coastal Estate</option>
              <option value="Architectural Sanctuary">Architectural Sanctuary</option>
              <option value="Cliffside Villa">Cliffside Villa</option>
              <option value="Private Reserve">Private Reserve</option>
            </select>

            <button
              type="submit"
              className="rounded-full bg-[#D6AC32] px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] hover:bg-[#F2F0E9] transition-colors cursor-pointer"
            >
              Discover
            </button>
          </form>

          {/* Suggested Natural-Language Queries */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#F2F0E9]/45 mr-1">
              Try:
            </span>
            {EXAMPLE_CONCEPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setQuery(example);
                  runSearch(example, region, category);
                }}
                className="rounded-full border border-[#F2F0E9]/15 px-3.5 py-1.5 text-xs text-[#F2F0E9]/75 hover:border-[#D6AC32] hover:text-[#D6AC32] transition-colors cursor-pointer"
              >
                {example}
              </button>
            ))}
          </div>

          {concepts.length > 0 && (
            <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
              <Compass className="h-3.5 w-3.5 text-[#D6AC32]" strokeWidth={1.5} />
              <span className="text-[#F2F0E9]/55">Interpreted intentions:</span>
              {concepts.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-[#D6AC32]/35 bg-[#D6AC32]/10 px-3 py-0.5 text-[11px] text-[#D6AC32]"
                >
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Results */}
        {loading ? (
          <p className="text-sm text-[#F2F0E9]/55">
            Matching verified sanctuary attributes...
          </p>
        ) : results.length === 0 ? (
          <div className="rounded-2xl border border-[#F2F0E9]/12 p-10 text-center space-y-3">
            <p className="font-serif-editorial text-3xl text-[#F2F0E9]">
              No Exact Sanctuary Matches Found
            </p>
            <p className="text-sm text-[#F2F0E9]/60">
              Try broadening your natural-language phrase or resetting regional filters. Sojourn never fabricates amenities or availability.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setRegion("All");
                setCategory("All");
                runSearch("", "All", "All");
              }}
              className="mt-2 rounded-full border border-[#D6AC32] px-5 py-2 text-xs uppercase tracking-[0.16em] text-[#D6AC32] cursor-pointer"
            >
              Reset Search
            </button>
          </div>
        ) : (
          <div
            data-mobile-stack
            className="grid grid-cols-1 lg:grid-cols-2 gap-8"
          >
            {results.map(({ property, matchReasons, matchingServices }) => (
              <article
                key={property.id}
                className="overflow-hidden rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-60 overflow-hidden">
                    <img
                      src={property.image_url}
                      alt={property.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-transparent to-[#080808]/30" />
                    <div className="absolute top-4 left-4 flex gap-2">
                      <span className="rounded-full border border-[#F2F0E9]/25 bg-[#080808]/80 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]">
                        {property.region} · {property.category}
                      </span>
                      {property.is_demonstration && (
                        <span className="rounded-full border border-[#D6AC32]/40 bg-[#080808]/80 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                          Demonstration
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-7 space-y-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.2em] text-[#D6AC32]">
                        {property.location}
                      </p>
                      <h2 className="mt-1 font-serif-editorial text-3xl text-[#F2F0E9]">
                        {property.name}
                      </h2>
                      <p className="mt-2 text-sm text-[#F2F0E9]/70 font-light">
                        {property.tagline}
                      </p>
                    </div>

                    {matchReasons.length > 0 && (
                      <div className="rounded-xl border border-[#D6AC32]/25 bg-[#D6AC32]/[0.06] p-4 space-y-1.5">
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]">
                          Why It Matches
                        </p>
                        {matchReasons.map((reason) => (
                          <p
                            key={reason}
                            className="flex items-start gap-2 text-xs text-[#F2F0E9]/85"
                          >
                            <Check
                              className="h-3.5 w-3.5 text-[#D6AC32] shrink-0 mt-0.5"
                              strokeWidth={1.6}
                            />
                            {reason}
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {matchingServices.map((s) => (
                        <span
                          key={s.id}
                          className="rounded-full border border-[#F2F0E9]/15 px-2.5 py-1 text-[11px] text-[#F2F0E9]/70"
                        >
                          {s.title}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-7 pb-7 pt-2 flex items-center justify-between border-t border-[#F2F0E9]/10">
                  <Link
                    href={`/properties/${property.slug}`}
                    className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#D6AC32] hover:text-[#F2F0E9]"
                  >
                    View Sanctuary &amp; Availability
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                  <Link
                    href={`/concierge?property=${property.id}`}
                    className="text-xs text-[#F2F0E9]/60 hover:text-[#F2F0E9]"
                  >
                    Ask Sojo →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
