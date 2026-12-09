"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlink,
} from "lucide-react";
import { ParsedPreferenceCandidate } from "@/lib/ai-engine";

interface AIOnboardingWizardProps {
  onSwitchMethod: () => void;
  onComplete: () => void;
}

const SAMPLE_AI_OUTPUT = `### SOJOURN HOSPITALITY PROFILE
- Travel Habits | Purpose: Leisure & quiet architectural retreats | [CONFIRMED]
- Travel Habits | Companions: Couple | [CONFIRMED]
- Room | Floor & Quietness: Upper floor, quiet wing away from lifts | [CONFIRMED]
- Room | View & Atmosphere: Sea or moss garden view, warm indirect lighting | [CONFIRMED]
- Room | Temperature & Lighting: 20°C sleep temperature, blackout curtains | [CONFIRMED]
- Room | Bed & Pillow: Medium-firm hypoallergenic pillow | [CONFIRMED]
- Food & Dining | Arrival Beverage: Warm Japanese green tea on arrival | [CONFIRMED]
- Food & Dining | Dietary Preferences: Pescatarian, avoids shellfish | [CONFIRMED]
- Wellness | Thermal & Relaxation: Evening sauna or hydrotherapy recovery | [SUGGESTION]
- Hospitality | Service & Communication Style: Discreet recognition without scripted greetings | [CONFIRMED]
- Personal Touches | Temporary Note: Quiet corner table for anniversary dinner next stay | [TEMPORARY]`;

export function AIOnboardingWizard({
  onSwitchMethod,
  onComplete,
}: AIOnboardingWizardProps) {
  const [aiTab, setAiTab] = useState<"prompt_import" | "connect_assistant">(
    "prompt_import",
  );
  const [prompt, setPrompt] = useState("");
  const [copied, setCopied] = useState(false);
  const [rawResponse, setRawResponse] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<
    Array<ParsedPreferenceCandidate & { selected: boolean }>
  >([]);
  const [shareWithProperties, setShareWithProperties] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Method B: Connect AI Assistant state
  const [providerStatus, setProviderStatus] = useState<{
    openaiConfigured: boolean;
    anthropicConfigured: boolean;
    mode: string;
  } | null>(null);
  const [connectedIntegrations, setConnectedIntegrations] = useState<
    Array<{ id: string; provider: string; connection_mode: string; status: string }>
  >([]);
  const [selectedProvider, setSelectedProvider] = useState<"openai" | "anthropic">("openai");
  const [consentChecked, setConsentChecked] = useState(false);
  const [sharedCategories, setSharedCategories] = useState<string[]>([
    "Travel Habits",
    "Room Preferences",
    "Food & Dining",
    "Service Style",
  ]);
  const [authContextNotes, setAuthContextNotes] = useState("");
  const [sourceType, setSourceType] = useState<"ai_import" | "ai_connected">("ai_import");

  useEffect(() => {
    fetch("/api/ai-integrations")
      .then((r) => r.json())
      .then((d) => {
        setProviderStatus(d.providerStatus ?? null);
        setConnectedIntegrations(d.integrations ?? []);
      })
      .catch(() => {});
  }, []);

  const handleGeneratePrompt = async () => {
    setError("");
    const res = await fetch("/api/onboarding/prompt");
    const data = await res.json();
    setPrompt(data.prompt || "");
  };

  const handleCopyPrompt = async () => {
    if (!prompt) return;
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleParseImport = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/onboarding/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawResponse, method: "copy_paste" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to parse response.");
        return;
      }
      setSessionId(data.sessionId);
      setSourceType("ai_import");
      setCandidates(
        (data.candidates as ParsedPreferenceCandidate[]).map((c) => ({
          ...c,
          selected: c.include_by_default,
        })),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConnectProvider = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ai-integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: selectedProvider,
          consentGranted: consentChecked,
          sharedCategories,
          sampleContextInput: authContextNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to connect integration.");
        return;
      }
      setSourceType("ai_connected");
      setCandidates(
        (data.candidates as ParsedPreferenceCandidate[]).map((c) => ({
          ...c,
          selected: c.include_by_default,
        })),
      );
      const refresh = await fetch("/api/ai-integrations").then((r) => r.json());
      setConnectedIntegrations(refresh.integrations ?? []);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async (deleteImported: boolean) => {
    setLoading(true);
    await fetch(`/api/ai-integrations?deleteImported=${deleteImported}`, {
      method: "DELETE",
    });
    const refresh = await fetch("/api/ai-integrations").then((r) => r.json());
    setConnectedIntegrations(refresh.integrations ?? []);
    if (deleteImported) setCandidates([]);
    setLoading(false);
  };

  const handleConfirmSave = async () => {
    const approved = candidates.filter((c) => c.selected && c.value_text.trim());
    if (approved.length === 0) {
      setError("Please confirm at least one preference before saving.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/onboarding/confirm-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          source: sourceType,
          shareWithProperties,
          approvedItems: approved,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save imported profile.");
        return;
      }
      onComplete();
    } finally {
      setLoading(false);
    }
  };

  const toggleCategory = (cat: string) => {
    setSharedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const activeConnections = connectedIntegrations.filter(
    (i) => i.status === "connected",
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F2F0E9]/10 pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#D6AC32]">
            AI-Assisted Onboarding
          </p>
          <h2 className="mt-1 font-serif-editorial text-3xl md:text-4xl text-[#F2F0E9]">
            Let AI Get to Know Your Hospitality Preferences.
          </h2>
          <p className="mt-2 text-sm text-[#F2F0E9]/70 font-light">
            Your preferences, habits and expectations can be understood through a conversation. Let AI help you build your personal hospitality profile.
          </p>
        </div>
        <button
          type="button"
          onClick={onSwitchMethod}
          className="self-start shrink-0 text-xs uppercase tracking-[0.16em] text-[#F2F0E9]/60 hover:text-[#D6AC32] cursor-pointer"
        >
          Switch to Manual Form →
        </button>
      </div>

      {/* Sub-method Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setAiTab("prompt_import")}
          className={`rounded-2xl border p-5 text-left transition-all cursor-pointer ${
            aiTab === "prompt_import"
              ? "border-[#D6AC32] bg-[#D6AC32]/10"
              : "border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.02] hover:border-[#F2F0E9]/35"
          }`}
        >
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#D6AC32]">
            Method A · Zero-Account Setup
          </p>
          <p className="mt-1 font-serif-editorial text-2xl text-[#F2F0E9]">
            Copy Prompt &amp; Import Response
          </p>
          <p className="mt-1 text-xs text-[#F2F0E9]/65">
            Works immediately with ChatGPT or Claude without connecting any account.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setAiTab("connect_assistant")}
          className={`rounded-2xl border p-5 text-left transition-all cursor-pointer ${
            aiTab === "connect_assistant"
              ? "border-[#D6AC32] bg-[#D6AC32]/10"
              : "border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.02] hover:border-[#F2F0E9]/35"
          }`}
        >
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#D6AC32]">
            Method B · Authorised Integration
          </p>
          <p className="mt-1 font-serif-editorial text-2xl text-[#F2F0E9]">
            Connect My AI Assistant
          </p>
          <p className="mt-1 text-xs text-[#F2F0E9]/65">
            Explore supported API integrations with explicit category consent.
          </p>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#D6AC32]/50 bg-[#D6AC32]/10 p-4 text-sm text-[#F2F0E9]">
          {error}
        </div>
      )}

      {/* METHOD A: COPY PROMPT & IMPORT */}
      {aiTab === "prompt_import" && candidates.length === 0 && (
        <div className="space-y-8">
          {/* Step 1 & 2 */}
          <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 md:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#D6AC32]">
                  Step 1 &amp; 2
                </p>
                <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                  Generate &amp; Copy Your Sojourn Prompt
                </h3>
              </div>
              <button
                type="button"
                onClick={handleGeneratePrompt}
                className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[#080808] hover:bg-[#F2F0E9] transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
                Generate My Sojourn Prompt
              </button>
            </div>

            {prompt && (
              <div className="space-y-4">
                <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#F2F0E9]/15 bg-[#080808] p-4 text-xs leading-relaxed text-[#F2F0E9]/85 font-mono">
                  {prompt}
                </pre>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex items-center gap-2 rounded-full border border-[#D6AC32] px-5 py-2 text-xs uppercase tracking-[0.16em] text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {copied ? "Copied to Clipboard" : "Copy Prompt"}
                  </button>
                  <a
                    href="https://chatgpt.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F2F0E9]/20 px-4 py-2 text-xs text-[#F2F0E9]/85 hover:border-[#D6AC32] hover:text-[#D6AC32]"
                  >
                    Open ChatGPT
                    <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                  </a>
                  <a
                    href="https://claude.ai"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F2F0E9]/20 px-4 py-2 text-xs text-[#F2F0E9]/85 hover:border-[#D6AC32] hover:text-[#D6AC32]"
                  >
                    Open Claude
                    <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                  </a>
                </div>
                <p className="text-xs text-[#F2F0E9]/55">
                  Copy the prompt above, paste it into ChatGPT or Claude, answer its follow-up questions, and paste the final structured profile below.
                </p>
              </div>
            )}
          </div>

          {/* Step 3 */}
          <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 md:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#D6AC32]">
                  Step 3
                </p>
                <h3 className="font-serif-editorial text-2xl text-[#F2F0E9]">
                  Paste Your AI-Generated Hospitality Profile
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRawResponse(SAMPLE_AI_OUTPUT)}
                className="text-[11px] uppercase tracking-[0.16em] text-[#D6AC32]/85 hover:text-[#F2F0E9] cursor-pointer"
              >
                Load Sample AI Output
              </button>
            </div>

            <textarea
              rows={8}
              value={rawResponse}
              onChange={(e) => setRawResponse(e.target.value)}
              placeholder="Paste the structured response from ChatGPT or Claude here..."
              className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] p-4 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/30 focus:border-[#D6AC32] focus:outline-none"
            />

            <button
              type="button"
              disabled={loading || !rawResponse.trim()}
              onClick={handleParseImport}
              className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808] hover:bg-[#F2F0E9] transition-colors disabled:opacity-45 cursor-pointer"
            >
              {loading ? "Parsing Structured Profile..." : "Import My Profile"}
            </button>
          </div>
        </div>
      )}

      {/* METHOD B: CONNECT AN AI ASSISTANT */}
      {aiTab === "connect_assistant" && candidates.length === 0 && (
        <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 md:p-8 space-y-6">
          <div className="flex items-start gap-3 rounded-xl border border-[#D6AC32]/30 bg-[#D6AC32]/8 p-4 text-xs text-[#F2F0E9]/85 leading-relaxed">
            <AlertCircle className="h-4 w-4 text-[#D6AC32] shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="space-y-1">
              <p className="font-medium text-[#F2F0E9]">
                Authorised Provider Scope &amp; Availability
              </p>
              <p>
                Connecting an AI provider does <strong>not</strong> grant Sojourn unrestricted access to your private ChatGPT or Claude conversation history. Only information explicitly shared through the authorised API session is processed.
              </p>
              <p className="text-[#D6AC32]">
                Server Status: OpenAI API{" "}
                {providerStatus?.openaiConfigured ? "Configured" : "Demonstration Sandbox"} ·
                Anthropic API{" "}
                {providerStatus?.anthropicConfigured ? "Configured" : "Demonstration Sandbox"}.
                If you prefer zero integration, Method A (Copy Prompt) works immediately.
              </p>
            </div>
          </div>

          {activeConnections.length > 0 && (
            <div className="rounded-xl border border-[#F2F0E9]/15 bg-[#080808] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#D6AC32]">
                  Active Integration
                </p>
                <p className="text-sm text-[#F2F0E9]">
                  {activeConnections[0].provider.toUpperCase()} ({activeConnections[0].connection_mode.replace("_", " ")})
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleDisconnect(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F2F0E9]/20 px-4 py-1.5 text-xs text-[#F2F0E9]/80 hover:border-[#D6AC32] cursor-pointer"
                >
                  <Unlink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Disconnect
                </button>
                <button
                  type="button"
                  onClick={() => handleDisconnect(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AC32]/40 px-4 py-1.5 text-xs text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Revoke &amp; Delete Imported Data
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(["openai", "anthropic"] as const).map((prov) => (
              <button
                key={prov}
                type="button"
                onClick={() => setSelectedProvider(prov)}
                className={`rounded-xl border p-4 text-left cursor-pointer transition-colors ${
                  selectedProvider === prov
                    ? "border-[#D6AC32] bg-[#D6AC32]/10"
                    : "border-[#F2F0E9]/15 bg-[#080808]"
                }`}
              >
                <p className="text-sm font-medium text-[#F2F0E9]">
                  {prov === "openai" ? "OpenAI / ChatGPT Integration" : "Anthropic / Claude Integration"}
                </p>
                <p className="mt-1 text-xs text-[#F2F0E9]/55">
                  {(prov === "openai" && providerStatus?.openaiConfigured) ||
                  (prov === "anthropic" && providerStatus?.anthropicConfigured)
                    ? "Live API key configured on server"
                    : "Runs in clearly labelled authorised demonstration mode"}
                </p>
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55">
              Choose Categories You Consent to Extract
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                "Travel Habits",
                "Room Preferences",
                "Food & Dining",
                "Wellness & Comfort",
                "Service Style",
              ].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs cursor-pointer ${
                    sharedCategories.includes(cat)
                      ? "border-[#D6AC32] bg-[#D6AC32]/15 text-[#D6AC32]"
                      : "border-[#F2F0E9]/15 text-[#F2F0E9]/60"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-2">
              Authorised Context to Analyse (Optional)
            </label>
            <textarea
              rows={3}
              value={authContextNotes}
              onChange={(e) => setAuthContextNotes(e.target.value)}
              placeholder="Paste or summarise only the travel preferences you wish the authorised assistant to structure (leave blank to inspect a sample extraction)..."
              className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] p-4 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-3 text-xs text-[#F2F0E9]/80 cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="accent-[#D6AC32] h-4 w-4 mt-0.5"
            />
            <span>
              I grant explicit consent for Sojourn to extract hospitality preferences for the selected categories only. Nothing will be saved until I review and approve each field.
            </span>
          </label>

          <button
            type="button"
            disabled={loading || !consentChecked}
            onClick={handleConnectProvider}
            className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808] hover:bg-[#F2F0E9] transition-colors disabled:opacity-45 cursor-pointer"
          >
            <Link2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            {loading ? "Extracting Authorised Profile..." : "Extract & Review Preferences"}
          </button>
        </div>
      )}

      {/* STEP 4 & 5: REVIEW & APPROVE PARSED PREFERENCES */}
      {candidates.length > 0 && (
        <div className="rounded-2xl border border-[#D6AC32]/35 bg-[#F2F0E9]/[0.025] p-6 md:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F2F0E9]/10 pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#D6AC32]">
                Guest Approval Required
              </p>
              <h3 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                Review Your Sojourn Profile
              </h3>
              <p className="mt-1 text-xs text-[#F2F0E9]/65">
                Edit values, remove items, mark preferences as temporary or ongoing, and explicitly confirm what to save. Unconfirmed suggestions are disabled by default.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCandidates([])}
              className="text-xs uppercase tracking-[0.16em] text-[#F2F0E9]/55 hover:text-[#D6AC32] cursor-pointer"
            >
              Start Over
            </button>
          </div>

          <div className="space-y-3">
            {candidates.map((cand, index) => (
              <div
                key={cand.id}
                className={`rounded-xl border p-4 transition-colors ${
                  cand.selected
                    ? "border-[#D6AC32]/45 bg-[#080808]"
                    : "border-[#F2F0E9]/10 bg-[#080808]/50 opacity-70"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <input
                      type="checkbox"
                      checked={cand.selected}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setCandidates((prev) =>
                          prev.map((item, i) =>
                            i === index ? { ...item, selected: checked } : item,
                          ),
                        );
                      }}
                      className="accent-[#D6AC32] h-4 w-4 mt-1 cursor-pointer"
                    />
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                          {cand.category} · {cand.key_name}
                        </span>
                        <span className="rounded-full border border-[#F2F0E9]/20 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#F2F0E9]/70">
                          {cand.confidence}
                        </span>
                        {cand.is_sensitive && (
                          <span className="rounded-full border border-[#D6AC32]/45 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#D6AC32]">
                            Sensitive Comfort Note
                          </span>
                        )}
                      </div>

                      <input
                        type="text"
                        value={cand.value_text}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCandidates((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, value_text: v } : item,
                            ),
                          );
                        }}
                        className="w-full rounded-lg border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.03] px-3 py-1.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
                      />
                      <p className="text-[11px] text-[#F2F0E9]/45">
                        {cand.rationale}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end lg:self-center">
                    <select
                      value={cand.temporal_type}
                      onChange={(e) => {
                        const t = e.target.value as "ongoing" | "temporary";
                        setCandidates((prev) =>
                          prev.map((item, i) =>
                            i === index ? { ...item, temporal_type: t } : item,
                          ),
                        );
                      }}
                      className="rounded-full border border-[#F2F0E9]/20 bg-[#080808] px-3 py-1 text-[11px] text-[#F2F0E9]"
                    >
                      <option value="ongoing">Ongoing</option>
                      <option value="temporary">Temporary</option>
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        setCandidates((prev) => prev.filter((_, i) => i !== index))
                      }
                      aria-label="Remove extracted item"
                      className="p-1.5 text-[#F2F0E9]/45 hover:text-[#D6AC32] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.4} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-3 text-xs text-[#F2F0E9]/85 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={shareWithProperties}
              onChange={(e) => setShareWithProperties(e.target.checked)}
              className="accent-[#D6AC32] h-4 w-4"
            />
            <ShieldCheck className="h-4 w-4 text-[#D6AC32]" strokeWidth={1.5} />
            Consent to share confirmed preferences with participating properties where I stay.
          </label>

          <button
            type="button"
            disabled={loading}
            onClick={handleConfirmSave}
            className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-8 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] hover:bg-[#F2F0E9] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Check className="h-4 w-4" strokeWidth={1.6} />
            {loading ? "Saving Confirmed Profile..." : "Confirm & Save Hospitality Profile"}
          </button>
        </div>
      )}
    </div>
  );
}
