"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Lock, Shield } from "lucide-react";
import { useSojourn } from "@/components/SojournProvider";
import { SojournLogo } from "@/components/SojournLogo";

const DEMO_ACCOUNTS = [
  {
    label: "Active Member",
    name: "Elena Vance (Atelier)",
    email: "elena.vance@sojourn-demo.com",
    password: "SojournMember!2026",
    dest: "/member",
  },
  {
    label: "Registered Non-Member",
    name: "Marcus Chen",
    email: "marcus.chen@sojourn-demo.com",
    password: "SojournGuest!2026",
    dest: "/onboarding",
  },
  {
    label: "Hotel Staff (Mallorca)",
    name: "Mateo Ferrer",
    email: "staff.mallorca@sojourn-demo.com",
    password: "SojournStaff!2026",
    dest: "/staff",
  },
  {
    label: "Sojourn Administrator",
    name: "Claire Laurent",
    email: "admin@sojourn-demo.com",
    password: "SojournAdmin!2026",
    dest: "/admin",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { refreshSession } = useSojourn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const performLogin = async (
    loginEmail: string,
    loginPassword: string,
    overrideDest?: string,
  ) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      await refreshSession();
      if (overrideDest) {
        router.push(overrideDest);
      } else if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("next")) {
        router.push(new URLSearchParams(window.location.search).get("next")!);
      } else if (data.user?.role === "admin") {
        router.push("/admin");
      } else if (data.user?.role === "hotel_staff") {
        router.push("/staff");
      } else if (!data.onboardingCompleted) {
        router.push("/onboarding");
      } else {
        router.push("/member");
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-24 pb-20 flex items-center justify-center"
    >
      <div
        data-mobile-stack
        className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-start"
      >
        {/* Left Editorial Welcome */}
        <div className="lg:col-span-5 space-y-6 pt-4">
          <SojournLogo size={54} />
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
            Sojourn Entry
          </p>
          <h1 className="font-serif-editorial text-5xl text-[#F2F0E9] leading-[1.08]">
            Welcome to Sojourn.
          </h1>
          <p className="text-base font-light leading-relaxed text-[#F2F0E9]/75">
            Your hospitality experience begins with understanding what makes a stay feel right for you.
          </p>

          <div className="pt-4 border-t border-[#F2F0E9]/10 space-y-3">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#F2F0E9]/45">
              Demonstration Accounts (Instant Access)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => performLogin(acc.email, acc.password, acc.dest)}
                  className="flex items-center justify-between rounded-xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.025] px-4 py-2.5 text-left hover:border-[#D6AC32]/55 transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-medium text-[#F2F0E9]">
                      {acc.name}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#D6AC32]/85">
                      {acc.label}
                    </p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[#F2F0E9]/50" strokeWidth={1.5} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="lg:col-span-7 rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.025] p-8 md:p-10 space-y-6">
          <div className="flex items-center justify-between border-b border-[#F2F0E9]/10 pb-4">
            <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
              Sign In
            </h2>
            <Link
              href="/register"
              className="text-xs uppercase tracking-[0.18em] text-[#D6AC32] hover:text-[#F2F0E9] transition-colors"
            >
              Create Account →
            </Link>
          </div>

          {error && (
            <div className="rounded-xl border border-[#D6AC32]/50 bg-[#D6AC32]/10 px-4 py-3 text-sm text-[#F2F0E9]">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              performLogin(email, password);
            }}
            className="space-y-5"
          >
            <div>
              <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-2">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/30 focus:border-[#D6AC32] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="inline-flex items-center gap-1 text-[11px] text-[#F2F0E9]/55 hover:text-[#D6AC32]"
                >
                  <KeyRound className="h-3 w-3" strokeWidth={1.5} />
                  Forgot Password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/30 focus:border-[#D6AC32] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D6AC32] py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] hover:bg-[#F2F0E9] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" strokeWidth={1.6} />
              {loading ? "Authenticating..." : "Sign In to Sojourn"}
            </button>
          </form>

          {/* Configured Authentication Providers Transparency */}
          <div className="pt-4 border-t border-[#F2F0E9]/10 space-y-3">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#F2F0E9]/45">
              <Shield className="h-3.5 w-3.5 text-[#D6AC32]/70" strokeWidth={1.4} />
              Supported Authentication Providers
            </div>
            <p className="text-xs text-[#F2F0E9]/55 leading-relaxed">
              External OAuth providers (Google / Apple / Passkey) are disabled in this local environment because OAuth client credentials are not configured. Use email & password or one of the demonstration accounts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
