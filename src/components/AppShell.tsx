"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Monitor, Smartphone, Sparkles } from "lucide-react";
import { BrandIntro } from "./BrandIntro";
import { FloatingMenu } from "./FloatingMenu";
import { useSojourn } from "./SojournProvider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { previewMode, setPreviewMode, authenticated, user, effectiveMembershipStatus } =
    useSojourn();
  const [showIntro, setShowIntro] = useState(false);

  useEffect(() => {
    try {
      const seen = sessionStorage.getItem("sojourn_intro_played");
      if (!seen) {
        setShowIntro(true);
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  const completeIntro = () => {
    setShowIntro(false);
    try {
      sessionStorage.setItem("sojourn_intro_played", "1");
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0E9]">
      {showIntro && <BrandIntro onComplete={completeIntro} />}

      {/* Development Preview Switch (DESKTOP | MOBILE) — cleanly separated from guest navigation */}
      <div
        aria-label="Development Preview Mode Switch"
        className="fixed top-4 right-5 z-[60] flex items-center gap-2 rounded-full border border-[#F2F0E9]/15 bg-[#080808]/90 px-3 py-1.5 backdrop-blur-md shadow-xl"
      >
        <span className="hidden sm:inline text-[10px] uppercase tracking-[0.18em] text-[#F2F0E9]/45 pr-1 border-r border-[#F2F0E9]/15">
          Preview
        </span>
        <button
          type="button"
          onClick={() => setPreviewMode("desktop")}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] transition-colors cursor-pointer ${
            previewMode === "desktop"
              ? "bg-[#D6AC32] text-[#080808] font-medium"
              : "text-[#F2F0E9]/65 hover:text-[#F2F0E9]"
          }`}
        >
          <Monitor className="h-3 w-3" strokeWidth={1.5} />
          Desktop
        </button>
        <button
          type="button"
          onClick={() => setPreviewMode("mobile")}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] transition-colors cursor-pointer ${
            previewMode === "mobile"
              ? "bg-[#D6AC32] text-[#080808] font-medium"
              : "text-[#F2F0E9]/65 hover:text-[#F2F0E9]"
          }`}
        >
          <Smartphone className="h-3 w-3" strokeWidth={1.5} />
          Mobile
        </button>
      </div>

      {/* Main Responsive Presentation */}
      {previewMode === "mobile" ? (
        <div className="min-h-screen w-full bg-[#080808] flex flex-col items-center justify-center py-12 px-4">
          <div className="mb-3 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#F2F0E9]/50">
            <span>Mobile Presentation · 390px</span>
            {authenticated && user && (
              <span className="text-[#D6AC32]">
                · {user.full_name} ({effectiveMembershipStatus})
              </span>
            )}
          </div>
          <div className="sojourn-mobile-frame" data-preview-mode="mobile">
            <FloatingMenu />
            <div className="-mt-16">{children}</div>
          </div>
        </div>
      ) : (
        <div data-preview-mode="desktop" className="min-h-screen w-full relative">
          <FloatingMenu />
          <main>{children}</main>

          {/* Refined Editorial Footer */}
          <footer className="border-t border-[#F2F0E9]/10 bg-[#080808] px-6 md:px-14 py-14">
            <div className="mx-auto max-w-7xl grid grid-cols-1 md:grid-cols-4 gap-10">
              <div className="md:col-span-2 space-y-4">
                <p className="font-serif-editorial text-2xl tracking-[0.26em] text-[#F2F0E9] uppercase">
                  SOJOURN
                </p>
                <p className="max-w-md text-sm leading-relaxed text-[#F2F0E9]/65">
                  One Membership. Many Stays. One Familiar Experience. An intelligent hospitality ecosystem uniting independent sanctuaries through continuous guest understanding.
                </p>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#D6AC32]/80">
                  Demonstration Platform · Configurable Partner & AI Sandbox
                </p>
              </div>

              <div className="space-y-2.5 text-sm">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#F2F0E9]/45 mb-3">
                  Ecosystem
                </p>
                <div className="flex flex-col space-y-2 text-[#F2F0E9]/75">
                  <Link href="/discover" className="hover:text-[#D6AC32] transition-colors">
                    Concept Search
                  </Link>
                  <Link href="/concierge" className="hover:text-[#D6AC32] transition-colors">
                    Sojo AI Concierge
                  </Link>
                  <Link href="/membership" className="hover:text-[#D6AC32] transition-colors">
                    Membership & Pricing
                  </Link>
                  <Link href="/experiences" className="hover:text-[#D6AC32] transition-colors">
                    Five Personal Surprises
                  </Link>
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#F2F0E9]/45 mb-3">
                  Access & Portals
                </p>
                <div className="flex flex-col space-y-2 text-[#F2F0E9]/75">
                  <Link href="/login" className="hover:text-[#D6AC32] transition-colors">
                    Member Sign In
                  </Link>
                  <Link href="/onboarding" className="hover:text-[#D6AC32] transition-colors">
                    Hospitality Onboarding
                  </Link>
                  <Link href="/staff" className="hover:text-[#D6AC32] transition-colors">
                    Hotel Staff Portal
                  </Link>
                  <Link href="/admin" className="hover:text-[#D6AC32] transition-colors">
                    Sojourn Administration
                  </Link>
                  <Link href="/contact" className="hover:text-[#D6AC32] transition-colors">
                    Private Inquiries
                  </Link>
                </div>
              </div>
            </div>

            <div className="mx-auto max-w-7xl mt-12 pt-6 border-t border-[#F2F0E9]/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F2F0E9]/45">
              <span>© 2026 Sojourn Hospitality Ecosystem. All rights reserved.</span>
              <button
                type="button"
                onClick={() => setShowIntro(true)}
                className="inline-flex items-center gap-1.5 text-[#F2F0E9]/55 hover:text-[#D6AC32] transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.35} />
                Replay Brand Introduction
              </button>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}
