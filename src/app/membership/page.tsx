"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Lock, Sparkles, X } from "lucide-react";
import { MembershipPlan, MembershipRecord } from "@/lib/types";
import { formatAnnualPrice } from "@/lib/format";
import { useSojourn } from "@/components/SojournProvider";

interface PaymentRow {
  id: string;
  plan_name: string;
  amount_cents: number;
  currency: string;
  status: string;
  description: string;
  created_at: string;
  verified_at: string | null;
}

export default function MembershipPage() {
  const { authenticated, user, refreshSession } = useSojourn();
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [membership, setMembership] = useState<MembershipRecord | null>(null);
  const [effectiveStatus, setEffectiveStatus] = useState("visitor");
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activatingPlanId, setActivatingPlanId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  // Inline Login / Register gate when clicking Proceed while unauthenticated
  const [authModalPlan, setAuthModalPlan] = useState<MembershipPlan | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const loadMembership = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/membership", { cache: "no-store" });
      const data = await res.json();
      setPlans(data.plans || []);
      setMembership(data.membership ?? null);
      setEffectiveStatus(data.effectiveStatus || "visitor");
      setPayments(data.payments || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembership();
  }, [authenticated]);

  const activatePlan = async (planId: string) => {
    setActivatingPlanId(planId);
    setFeedback("");
    try {
      const res = await fetch("/api/membership/proceed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Unable to begin membership.");
        return;
      }
      setFeedback(
        `Your ${data.planName} membership is now active through ${data.renewalDate}. All Sojourn services are unlocked.`,
      );
      await loadMembership();
      await refreshSession();
    } finally {
      setActivatingPlanId(null);
    }
  };

  const handleProceedClick = async (plan: MembershipPlan) => {
    if (!authenticated) {
      setAuthError("");
      setAuthModalPlan(plan);
      return;
    }
    await activatePlan(plan.id);
  };

  const handleAuthAndProceed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authModalPlan) return;
    setAuthBusy(true);
    setAuthError("");
    try {
      const endpoint =
        authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        authMode === "register"
          ? { fullName, email, password }
          : { email, password };

      const authRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const authData = await authRes.json();
      if (!authRes.ok) {
        setAuthError(authData.error || "Authentication failed.");
        return;
      }

      const planId = authModalPlan.id;
      setAuthModalPlan(null);
      await refreshSession();
      await activatePlan(planId);
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-6xl space-y-14">
        {/* Header */}
        <div className="max-w-3xl space-y-3">
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
            One Annual Membership · Every Hotel You Love
          </p>
          <h1 className="font-serif-editorial text-4xl md:text-6xl text-[#F2F0E9]">
            More Than a Membership. A More Personal Way to Stay.
          </h1>
          <p className="text-base font-light text-[#F2F0E9]/72 leading-relaxed">
            Explain yourself once. One annual membership carries your living Hospitality Profile, Sojo concierge, and five annual personalised surprises across every participating stay. Select your tier and click Proceed to begin.
          </p>
        </div>

        {/* Current Membership Status Banner */}
        <div className="rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.025] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#F2F0E9]/50">
              Current Membership State
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-serif-editorial text-3xl text-[#F2F0E9] capitalize">
                {effectiveStatus.replace(/_/g, " ")}
              </span>
              {membership?.plan_name && (
                <span className="rounded-full border border-metallic-gold bg-[#D6AC32]/12 px-3.5 py-1 text-[11px] uppercase tracking-[0.16em] text-[#F4DB7D]">
                  {membership.plan_name}
                </span>
              )}
            </div>
            {effectiveStatus === "active" && membership?.renewal_date ? (
              <p className="text-xs text-[#F2F0E9]/65">
                Active for {user?.email} · Renewal Date: {membership.renewal_date} · Personal Surprises:{" "}
                {membership.surprises_allocation - membership.surprises_used} of{" "}
                {membership.surprises_allocation} remaining
              </p>
            ) : (
              <p className="text-xs text-[#F2F0E9]/60">
                Application services (Sojo requests, stay coordination, and Personal Surprises) unlock once you select a plan below and click Proceed.
              </p>
            )}
          </div>

          {effectiveStatus === "active" ? (
            <div className="flex flex-wrap gap-3">
              <Link
                href="/concierge"
                className="inline-flex items-center gap-2 rounded-full bg-metallic-gold px-6 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
                Open Sojo Concierge
              </Link>
              <Link
                href="/experiences"
                className="inline-flex items-center gap-2 rounded-full border border-metallic-gold px-5 py-2.5 text-xs uppercase tracking-[0.18em] text-[#D6AC32] hover:bg-[#D6AC32] hover:text-[#080808] transition-colors"
              >
                Five Surprises
              </Link>
            </div>
          ) : !authenticated ? (
            <div className="flex gap-3">
              <Link
                href="/register"
                className="rounded-full bg-metallic-gold px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
              >
                Create Account
              </Link>
              <Link
                href="/login?next=/membership"
                className="rounded-full border border-[#F2F0E9]/25 px-6 py-3 text-xs uppercase tracking-[0.18em] text-[#F2F0E9]"
              >
                Sign In
              </Link>
            </div>
          ) : null}
        </div>

        {feedback && (
          <div className="rounded-xl border border-metallic-gold bg-[#D6AC32]/12 px-5 py-4 text-sm text-[#F2F0E9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>{feedback}</span>
            <Link
              href="/member"
              className="shrink-0 text-xs uppercase tracking-[0.18em] text-[#F4DB7D] hover:underline"
            >
              Enter Member Sanctuary →
            </Link>
          </div>
        )}

        {/* Inline Email + Login Gate Modal when clicking Proceed unauthenticated */}
        {authModalPlan && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#080808]/85 backdrop-blur-md p-4"
            role="dialog"
            aria-label="Sign in to Proceed with Membership"
          >
            <div className="w-full max-w-md rounded-2xl border border-metallic-gold bg-[#080808] p-7 space-y-5 shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
              <div className="flex items-start justify-between gap-3 border-b border-[#F2F0E9]/10 pb-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#D6AC32]">
                    {authModalPlan.name} · {formatAnnualPrice(authModalPlan.annual_price_cents, authModalPlan.currency)} / Year
                  </p>
                  <h2 className="mt-1 font-serif-editorial text-3xl text-[#F2F0E9]">
                    Enter Your Email to Proceed
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthModalPlan(null)}
                  aria-label="Close"
                  className="text-[#F2F0E9]/55 hover:text-[#F2F0E9] cursor-pointer"
                >
                  <X className="h-5 w-5" strokeWidth={1.5} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-full border border-[#F2F0E9]/15 p-1">
                <button
                  type="button"
                  onClick={() => setAuthMode("register")}
                  className={`rounded-full py-1.5 text-xs uppercase tracking-[0.16em] cursor-pointer ${
                    authMode === "register"
                      ? "bg-metallic-gold text-[#080808] font-medium"
                      : "text-[#F2F0E9]/65"
                  }`}
                >
                  New Account
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("login")}
                  className={`rounded-full py-1.5 text-xs uppercase tracking-[0.16em] cursor-pointer ${
                    authMode === "login"
                      ? "bg-metallic-gold text-[#080808] font-medium"
                      : "text-[#F2F0E9]/65"
                  }`}
                >
                  Sign In
                </button>
              </div>

              {authError && (
                <div className="rounded-xl border border-[#D6AC32]/50 bg-[#D6AC32]/10 px-4 py-2.5 text-xs text-[#F2F0E9]">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthAndProceed} className="space-y-4">
                {authMode === "register" && (
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-1.5">
                    Password (8+ characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-metallic-gold py-3 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] cursor-pointer disabled:opacity-50"
                >
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.6} />
                  {authBusy ? "Activating Membership..." : "Proceed"}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Plans Grid */}
        {loading ? (
          <p className="text-sm text-[#F2F0E9]/55">Loading membership tiers...</p>
        ) : (
          <div
            data-mobile-stack
            className="grid grid-cols-1 md:grid-cols-3 gap-7"
          >
            {plans.map((plan) => {
              const isCurrent =
                membership?.plan_id === plan.id && effectiveStatus === "active";

              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl border p-8 flex flex-col justify-between transition-all ${
                    isCurrent
                      ? "border-metallic-gold bg-[#D6AC32]/[0.05]"
                      : "border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.02]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                        {plan.name}
                      </h2>
                      <span className="rounded-full border border-[#D6AC32]/40 px-3 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#D6AC32]">
                        {plan.surprises_per_year} Surprises / Yr
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[#F2F0E9]/68 font-light">
                      {plan.tagline}
                    </p>

                    <div className="mt-6 pb-6 border-b border-[#F2F0E9]/10">
                      <span className="font-serif-editorial text-4xl text-metallic-gold">
                        {formatAnnualPrice(plan.annual_price_cents, plan.currency)}
                      </span>
                      <span className="text-xs uppercase tracking-[0.16em] text-[#F2F0E9]/50 ml-2">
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

                  <div className="mt-8 pt-5 border-t border-[#F2F0E9]/10 space-y-4">
                    <p className="text-xs text-[#F2F0E9]/50">
                      {plan.eligibility_notes}
                    </p>
                    <button
                      type="button"
                      disabled={activatingPlanId === plan.id}
                      onClick={() => handleProceedClick(plan)}
                      className="w-full rounded-full bg-metallic-gold py-3 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {activatingPlanId === plan.id ? "Activating..." : "Proceed"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Membership History */}
        {authenticated && (
          <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 md:p-8 space-y-4">
            <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
              Membership Activity
            </h2>
            {payments.length === 0 ? (
              <p className="text-sm text-[#F2F0E9]/55">
                No membership activations recorded yet. Choose a tier above and click Proceed to begin.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#F2F0E9]/12 text-[#F2F0E9]/45 uppercase tracking-[0.16em]">
                    <tr>
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Plan &amp; Description</th>
                      <th className="py-3 pr-4">Annual Tier</th>
                      <th className="py-3 pr-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F0E9]/8">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 text-[#F2F0E9]/65">
                          {p.created_at.slice(0, 10)}
                        </td>
                        <td className="py-3 pr-4 text-[#F2F0E9]">
                          {p.description}
                        </td>
                        <td className="py-3 pr-4 text-[#F2F0E9]">
                          {formatAnnualPrice(p.amount_cents, p.currency)}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="rounded-full border border-[#D6AC32]/40 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#D6AC32]">
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
