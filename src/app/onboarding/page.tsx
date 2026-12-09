"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Sparkles } from "lucide-react";
import { useSojourn } from "@/components/SojournProvider";
import { ManualOnboardingWizard } from "@/components/ManualOnboardingWizard";
import { AIOnboardingWizard } from "@/components/AIOnboardingWizard";

export default function OnboardingPage() {
  const { authenticated, user, refreshSession } = useSojourn();
  const [method, setMethod] = useState<"choose" | "manual" | "ai" | "done">("choose");

  const handleComplete = async () => {
    await refreshSession();
    setMethod("done");
  };

  if (!authenticated) {
    return (
      <div
        data-mobile-pad
        className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-20 flex items-center justify-center"
      >
        <div className="max-w-lg rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.02] p-8 text-center space-y-5">
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#D6AC32]">
            Guest Onboarding
          </p>
          <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
            Begin Your Hospitality Profile.
          </h1>
          <p className="text-sm text-[#F2F0E9]/70 font-light">
            Sign in or create an account to save your personal preferences manually or with AI.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/register"
              className="rounded-full bg-[#D6AC32] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808]"
            >
              Create Account
            </Link>
            <Link
              href="/login"
              className="rounded-full border border-[#F2F0E9]/25 px-6 py-3 text-xs uppercase tracking-[0.18em] text-[#F2F0E9]"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-5xl">
        {method === "choose" && (
          <div className="space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
                Hospitality Profile Creation
              </p>
              <h1 className="font-serif-editorial text-4xl md:text-6xl text-[#F2F0E9]">
                How Would You Like Sojourn to Know You?
              </h1>
              <p className="text-base font-light text-[#F2F0E9]/72 leading-relaxed">
                Choose the onboarding approach that feels most natural. Both produce the exact same structured Hospitality Profile, and you can switch methods at any point before finishing.
              </p>
            </div>

            <div
              data-mobile-stack
              className="grid grid-cols-1 md:grid-cols-2 gap-8"
            >
              <button
                type="button"
                onClick={() => setMethod("manual")}
                className="group rounded-2xl border border-[#F2F0E9]/18 bg-[#F2F0E9]/[0.025] p-8 md:p-10 text-left hover:border-[#D6AC32] transition-all cursor-pointer flex flex-col justify-between min-h-[290px]"
              >
                <div className="space-y-4">
                  <div className="h-11 w-11 rounded-full border border-[#F2F0E9]/20 flex items-center justify-center group-hover:border-[#D6AC32]">
                    <FileText className="h-5 w-5 text-[#D6AC32]" strokeWidth={1.4} />
                  </div>
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#D6AC32]">
                    Option 1
                  </p>
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    Create My Profile Manually
                  </h2>
                  <p className="text-sm font-light text-[#F2F0E9]/70 leading-relaxed">
                    For guests who prefer to provide information themselves through a calm, 7-section guided questionnaire with optional skips.
                  </p>
                </div>
                <span className="mt-8 inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#F2F0E9] group-hover:text-[#D6AC32]">
                  Begin Guided Questionnaire
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMethod("ai")}
                className="group rounded-2xl border border-[#D6AC32]/40 bg-[#D6AC32]/[0.06] p-8 md:p-10 text-left hover:border-[#D6AC32] transition-all cursor-pointer flex flex-col justify-between min-h-[290px]"
              >
                <div className="space-y-4">
                  <div className="h-11 w-11 rounded-full border border-[#D6AC32]/50 flex items-center justify-center bg-[#D6AC32]/10">
                    <Sparkles className="h-5 w-5 text-[#D6AC32]" strokeWidth={1.4} />
                  </div>
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#D6AC32]">
                    Option 2
                  </p>
                  <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                    Create My Profile With AI
                  </h2>
                  <p className="text-sm font-light text-[#F2F0E9]/70 leading-relaxed">
                    For guests who want AI to help Sojourn understand their preferences—via a zero-account ChatGPT/Claude prompt or an authorised assistant integration.
                  </p>
                </div>
                <span className="mt-8 inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#D6AC32] group-hover:text-[#F2F0E9]">
                  Build With AI Assistance
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </span>
              </button>
            </div>
          </div>
        )}

        {method === "manual" && (
          <ManualOnboardingWizard
            initialName={user?.full_name || ""}
            onSwitchMethod={() => setMethod("ai")}
            onComplete={handleComplete}
          />
        )}

        {method === "ai" && (
          <AIOnboardingWizard
            onSwitchMethod={() => setMethod("manual")}
            onComplete={handleComplete}
          />
        )}

        {method === "done" && (
          <div className="mx-auto max-w-2xl rounded-2xl border border-[#D6AC32]/45 bg-[#F2F0E9]/[0.025] p-10 text-center space-y-6">
            <div className="mx-auto h-14 w-14 rounded-full border border-[#D6AC32]/50 bg-[#D6AC32]/12 flex items-center justify-center">
              <CheckCircle2 className="h-7 w-7 text-[#D6AC32]" strokeWidth={1.4} />
            </div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
              Profile Saved
            </p>
            <h1 className="font-serif-editorial text-4xl md:text-5xl text-[#F2F0E9]">
              Your Hospitality Profile Is Ready.
            </h1>
            <p className="text-base font-light text-[#F2F0E9]/75 leading-relaxed">
              Sojourn now has a better understanding of what makes your stay personal. Your confirmed preferences are available to Sojo and authorised hotel teams according to your sharing consent.
            </p>
            <div className="flex flex-wrap justify-center gap-4 pt-4">
              <Link
                href="/profile"
                className="rounded-full border border-[#F2F0E9]/25 px-6 py-3 text-xs uppercase tracking-[0.18em] text-[#F2F0E9] hover:border-[#D6AC32]"
              >
                View My Profile
              </Link>
              <Link
                href="/membership"
                className="rounded-full bg-[#D6AC32] px-7 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#080808] hover:bg-[#F2F0E9]"
              >
                Explore Membership
              </Link>
              <Link
                href="/concierge"
                className="rounded-full border border-[#D6AC32]/50 px-6 py-3 text-xs uppercase tracking-[0.18em] text-[#D6AC32]"
              >
                Speak With Sojo
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
