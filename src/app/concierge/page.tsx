"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Clock,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Tag,
} from "lucide-react";
import { ServiceRequestRecord } from "@/lib/types";
import { SojoHotelCard } from "@/lib/sojo-concierge";
import { useSojourn } from "@/components/SojournProvider";

interface ChatMessage {
  id: string;
  sender: "guest" | "sojo";
  content: string;
  hotels?: SojoHotelCard[];
  suggestedActions?: Array<{
    label: string;
    type: "create_request" | "navigate" | "prompt";
    payload?: Record<string, string>;
  }>;
  providerMode?: string;
  activeProvider?: string;
}

const SUGGESTED_PROMPTS = [
  "I have a business trip to Kolkata on 21st December near Acropolis Mall — landing 9–10 AM, meeting at 4 PM, 10 PM flight. Need a room for 4+ hours and baggage hold.",
  "Find me a premium hotel near Gateway of India.",
  "Which Sojourn property is closest to Mumbai Airport?",
  "I want a relaxing weekend in Pune.",
  "What benefits do I receive with my membership?",
  "Remember that I prefer a quiet room.",
];

/**
 * Lightweight safe inline formatter for **bold** and *italic* without HTML injection.
 */
function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5">
      {lines.map((line, lineIdx) => {
        if (!line.trim()) return <div key={lineIdx} className="h-1.5" />;
        const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
        return (
          <p key={lineIdx} className="leading-relaxed">
            {tokens.map((tok, i) => {
              if (tok.startsWith("**") && tok.endsWith("**")) {
                return (
                  <strong key={i} className="font-semibold text-[#F2F0E9]">
                    {tok.slice(2, -2)}
                  </strong>
                );
              }
              if (tok.startsWith("*") && tok.endsWith("*")) {
                return (
                  <em key={i} className="italic text-[#F2F0E9]/85">
                    {tok.slice(1, -1)}
                  </em>
                );
              }
              return <React.Fragment key={i}>{tok}</React.Fragment>;
            })}
          </p>
        );
      })}
    </div>
  );
}

function ConciergeInner() {
  const searchParams = useSearchParams();
  const initialProp = searchParams.get("property");
  const { authenticated, user, effectiveMembershipStatus } = useSojourn();

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusNotice, setStatusNotice] = useState("");
  const [providerLabel, setProviderLabel] = useState("5 Partner Groups · Smart Concierge");
  const chatEndRef = useRef<HTMLDivElement>(null);

  const welcomeMessage = (name?: string | null): ChatMessage => ({
    id: "welcome",
    sender: "sojo",
    content: authenticated
      ? `Good evening, ${name || "Guest"}. I am **Sojo**, your Sojourn concierge. Ask me anything—plan a complex business trip, compare partner hotels near a meeting, check special Sojourn discounts, or arrange flight-tracked chauffeur transfers.`
      : "Welcome to Sojourn. I am **Sojo**. Ask me any travel, hotel, timing, or membership question—and I will match options across our 5 partner hotel groups. Select a membership plan and click **Proceed** whenever you're ready to submit requests.",
  });

  const loadData = async () => {
    const concRes = await fetch("/api/concierge", { cache: "no-store" }).then((r) =>
      r.json(),
    );
    const ps = concRes.providerStatus;
    if (ps?.activeProvider === "gemini") setProviderLabel("Connected · Google Gemini");
    else if (ps?.activeProvider === "openai") setProviderLabel("Connected · OpenAI GPT");
    else if (ps?.activeProvider === "anthropic") setProviderLabel("Connected · Anthropic Claude");
    else setProviderLabel("5 Partner Groups · Smart Concierge");

    if (concRes.activeConversationId) {
      setConversationId(concRes.activeConversationId);
    }
    if (Array.isArray(concRes.messages) && concRes.messages.length > 0) {
      setMessages(
        concRes.messages.map((m: Record<string, unknown>) => {
          const meta = m.metadata_json
            ? JSON.parse(String(m.metadata_json))
            : {};
          return {
            id: String(m.id),
            sender: m.sender === "guest" ? "guest" : "sojo",
            content: String(m.content),
            hotels: meta.hotels || [],
            suggestedActions: meta.suggestedActions || [],
            providerMode: meta.providerMode,
            activeProvider: meta.activeProvider,
          };
        }),
      );
    } else {
      setMessages([welcomeMessage(user?.full_name)]);
    }

    if (authenticated) {
      const reqRes = await fetch("/api/requests", { cache: "no-store" }).then((r) =>
        r.json(),
      );
      setRequests(reqRes.requests || []);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setLoading(true);
    setStatusNotice("");

    const guestMsg: ChatMessage = {
      id: `local_${Date.now()}`,
      sender: "guest",
      content: trimmed,
    };
    setMessages((prev) => [...prev, guestMsg]);
    setInput("");

    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          propertyId: initialProp || null,
          conversationId,
        }),
      });
      const data = await res.json();
      if (data.conversationId) setConversationId(data.conversationId);
      if (data.savedPreferenceNotice) setStatusNotice(data.savedPreferenceNotice);
      if (data.placesMode === "google-places-v1") {
        setProviderLabel((prev) =>
          prev.includes("Maps") ? prev : `${prev} · Live Google Maps`,
        );
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `sojo_${Date.now()}`,
          sender: "sojo",
          content: data.reply || data.error || "Unable to respond right now.",
          hotels: data.hotels || [],
          suggestedActions: data.suggestedActions || [],
          providerMode: data.providerMode,
          activeProvider: data.activeProvider,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleStartNewChat = () => {
    setConversationId(null);
    setMessages([welcomeMessage(user?.full_name)]);
    setStatusNotice("");
  };

  const handleCreateRequestAction = async (payload: Record<string, string>) => {
    setStatusNotice("");
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: payload.propertyId || null,
        targetPropertyName: payload.targetPropertyName || null,
        serviceId: payload.serviceId || null,
        title: payload.title,
        category: payload.category || "Concierge",
        details: payload.details,
        source: "concierge",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusNotice(data.error || "Unable to submit request.");
      return;
    }
    setStatusNotice(
      `Request created: "${data.request.title}" — Status: ${data.request.status} (awaiting partner confirmation).`,
    );
    const reqRes = await fetch("/api/requests", { cache: "no-store" }).then((r) =>
      r.json(),
    );
    setRequests(reqRes.requests || []);
  };

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#F2F0E9]/10 pb-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
                Sojo · Intelligent Concierge
              </p>
              <span className="rounded-full border border-[#D6AC32]/35 bg-[#D6AC32]/10 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#D6AC32]">
                {providerLabel}
              </span>
            </div>
            <h1 className="mt-2 font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              Consider It Taken Care Of.
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleStartNewChat}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F2F0E9]/20 px-4 py-2 text-[11px] uppercase tracking-[0.16em] text-[#F2F0E9]/80 hover:border-[#D6AC32] hover:text-[#D6AC32] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              New Chat
            </button>
          </div>
        </div>

        {effectiveMembershipStatus !== "active" && (
          <div className="rounded-xl border border-metallic-gold bg-[#D6AC32]/8 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-[#F2F0E9]/85">
              <ShieldAlert className="h-4 w-4 text-[#D6AC32] shrink-0" strokeWidth={1.5} />
              <span>
                {authenticated
                  ? `Membership status: "${effectiveMembershipStatus.replace(/_/g, " ")}". Select a membership plan and click Proceed to activate and unlock Sojo service requests.`
                  : "Public Visitor Mode: Ask anything freely. Sign in and click Proceed on a Membership plan to unlock Sojo service requests."}
              </span>
            </div>
            <Link
              href="/membership"
              className="shrink-0 rounded-full bg-metallic-gold px-5 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#080808]"
            >
              Choose Plan &amp; Proceed
            </Link>
          </div>
        )}

        {statusNotice && (
          <div className="rounded-xl border border-[#D6AC32]/50 bg-[#D6AC32]/12 px-5 py-3.5 text-sm text-[#F2F0E9]">
            {statusNotice}
          </div>
        )}

        <div
          data-mobile-stack
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* Chat Workspace */}
          <div className="lg:col-span-8 rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] flex flex-col h-[680px]">
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === "guest" ? "items-end" : "items-start"
                  }`}
                >
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#F2F0E9]/40 mb-1.5">
                    {msg.sender === "guest" ? user?.full_name || "You" : "Sojo"}
                  </span>

                  {msg.sender === "guest" ? (
                    <div className="max-w-[85%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed whitespace-pre-line bg-[#D6AC32] text-[#080808]">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="max-w-[92%] space-y-3">
                      <div className="rounded-2xl border border-[#F2F0E9]/14 bg-[#080808] px-5 py-4 text-sm text-[#F2F0E9]/90">
                        <FormattedMessageText text={msg.content} />
                      </div>

                      {/* Clickable Visual Hotel Cards with Hotel Icon + Special Sojourn Discount */}
                      {msg.hotels && msg.hotels.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          {msg.hotels.map((hotel) => (
                            <button
                              key={hotel.id}
                              type="button"
                              onClick={() =>
                                sendMessage(
                                  hotel.hasSojournDiscount
                                    ? `I'd like to check the special Sojourn discount and room availability for ${hotel.name}.`
                                    : `I'd like to proceed with ${hotel.name} — please check room availability.`,
                                )
                              }
                              className="group text-left rounded-xl border border-[#F2F0E9]/15 bg-[#080808] hover:border-metallic-gold transition-all overflow-hidden flex flex-col justify-between cursor-pointer"
                            >
                              <div className="p-4 space-y-2.5">
                                <div className="flex items-start gap-3">
                                  <div className="h-11 w-11 shrink-0 rounded-xl border border-[#D6AC32]/40 bg-[#D6AC32]/10 flex items-center justify-center group-hover:bg-metallic-gold group-hover:text-[#080808] transition-colors">
                                    <Building2
                                      className="h-5 w-5 text-[#D6AC32] group-hover:text-[#080808]"
                                      strokeWidth={1.4}
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                                      {hotel.isExternalListing
                                        ? `External Listing · ${hotel.group}`
                                        : `${hotel.group} · ${hotel.tier}`}
                                      {typeof hotel.distanceKm === "number"
                                        ? ` · ~${hotel.distanceKm} km`
                                        : ""}
                                    </p>
                                    <p className="font-serif-editorial text-xl text-[#F2F0E9] leading-tight group-hover:text-[#F4DB7D]">
                                      {hotel.name}
                                    </p>
                                  </div>
                                </div>
                                <p className="text-[11px] text-[#F2F0E9]/60">
                                  {hotel.corridor}
                                </p>
                                <p className="text-xs text-[#F2F0E9]/80 font-light leading-relaxed">
                                  {hotel.highlight}
                                </p>
                              </div>

                              {hotel.hasSojournDiscount ? (
                                <div className="border-t border-[#D6AC32]/25 bg-[#D6AC32]/[0.08] px-4 py-2 flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em] text-[#F4DB7D] group-hover:bg-metallic-gold group-hover:text-[#080808] transition-colors">
                                  <span className="inline-flex items-center gap-1.5">
                                    <Tag className="h-3 w-3" strokeWidth={1.6} />
                                    {hotel.discountLabel || "Check special Sojourn discount for you"}
                                  </span>
                                  <span>→</span>
                                </div>
                              ) : (
                                <div className="border-t border-[#F2F0E9]/10 px-4 py-2 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#F2F0E9]/55 group-hover:text-[#D6AC32]">
                                  <span>Select Partner Property</span>
                                  <span>→</span>
                                </div>
                              )}
                            </button>
                          ))}
                        </div>
                      )}

                      {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {msg.suggestedActions.map((act) =>
                            act.type === "create_request" && act.payload ? (
                              <button
                                key={act.label}
                                type="button"
                                onClick={() => handleCreateRequestAction(act.payload!)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AC32] bg-[#D6AC32]/12 px-4 py-1.5 text-xs text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                {act.label}
                              </button>
                            ) : act.type === "navigate" && act.payload?.href ? (
                              <Link
                                key={act.label}
                                href={act.payload.href}
                                className="rounded-full border border-[#F2F0E9]/25 px-4 py-1.5 text-xs text-[#F2F0E9] hover:border-[#D6AC32] hover:text-[#D6AC32]"
                              >
                                {act.label} →
                              </Link>
                            ) : null,
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <p className="text-xs text-[#D6AC32]">
                  Sojo is checking partner hotel corridors, flight logistics, and your Hospitality Profile...
                </p>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Suggested Prompts */}
            <div className="border-t border-[#F2F0E9]/10 px-5 py-3 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendMessage(p)}
                  className="rounded-full border border-[#F2F0E9]/14 px-3 py-1 text-[11px] text-[#F2F0E9]/70 hover:border-[#D6AC32] hover:text-[#D6AC32] transition-colors cursor-pointer text-left truncate max-w-[260px]"
                  title={p}
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="border-t border-[#F2F0E9]/10 p-4 flex gap-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything or describe your trip, flight window, office landmark, or preferences..."
                className="flex-1 rounded-full border border-[#F2F0E9]/20 bg-[#080808] px-5 py-3 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/35 focus:border-[#D6AC32] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-metallic-gold px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808] transition-all disabled:opacity-45 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.6} />
                Send
              </button>
            </form>
          </div>

          {/* Right Panel: Live Request Tracking */}
          <div className="lg:col-span-4 rounded-2xl border border-[#F2F0E9]/14 bg-[#F2F0E9]/[0.02] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#F2F0E9]/10 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.4} />
                <h2 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                  Request Tracking
                </h2>
              </div>
              <Link
                href="/requests"
                className="text-[11px] uppercase tracking-[0.16em] text-[#D6AC32]"
              >
                View All
              </Link>
            </div>

            {!authenticated ? (
              <p className="text-xs text-[#F2F0E9]/60 leading-relaxed">
                Sign in, select a plan, and click Proceed to submit and track partner hotel &amp; chauffeur requests.
              </p>
            ) : requests.length === 0 ? (
              <p className="text-xs text-[#F2F0E9]/60 leading-relaxed">
                No service requests yet. Describe your trip or stay preference to Sojo to coordinate a partner property request.
              </p>
            ) : (
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {requests.slice(0, 6).map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-[#F2F0E9]/12 bg-[#080808] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-[#F2F0E9]">
                        {req.title}
                      </p>
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#D6AC32]/40 bg-[#D6AC32]/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-[#D6AC32]">
                        <Clock className="h-2.5 w-2.5" strokeWidth={1.5} />
                        {req.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#F2F0E9]/55">
                      {req.property_name} · {req.category}
                    </p>
                    {req.staff_notes && (
                      <p className="text-[11px] text-[#F2F0E9]/70 border-t border-[#F2F0E9]/10 pt-2">
                        Note: {req.staff_notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ConciergePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#080808] flex items-center justify-center text-sm text-[#F2F0E9]/60">
          Opening Sojo workspace...
        </div>
      }
    >
      <ConciergeInner />
    </Suspense>
  );
}
