"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, UserPlus } from "lucide-react";
import { useSojourn } from "@/components/SojournProvider";
import { SojournLogo } from "@/components/SojournLogo";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshSession } = useSojourn();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [homeCity, setHomeCity] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, homeCity, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      await refreshSession();
      router.push("/onboarding");
    } catch {
      setError("Network error during registration.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-24 pb-20 flex items-center justify-center"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.025] p-8 md:p-10 space-y-6">
        <div className="space-y-3">
          <SojournLogo size={46} />
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
            Begin Your Hospitality Profile
          </p>
          <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
            Welcome to Sojourn.
          </h1>
          <p className="text-sm font-light text-[#F2F0E9]/72 leading-relaxed">
            Your hospitality experience begins with understanding what makes a stay feel right for you. Create your account to proceed to onboarding.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-[#D6AC32]/50 bg-[#D6AC32]/10 px-4 py-3 text-sm text-[#F2F0E9]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-2">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Julian Mercer"
              className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/30 focus:border-[#D6AC32] focus:outline-none"
            />
          </div>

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
            <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-2">
              Home City <span className="text-[#F2F0E9]/35">(Recommended)</span>
            </label>
            <input
              type="text"
              value={homeCity}
              onChange={(e) => setHomeCity(e.target.value)}
              placeholder="e.g., Mumbai, Pune, Kolkata, London"
              className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/30 focus:border-[#D6AC32] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-2">
              Password (8+ characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a secure password"
              className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/30 focus:border-[#D6AC32] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D6AC32] py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] hover:bg-[#F2F0E9] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.6} />
            {loading ? "Creating Account..." : "Create Account & Continue"}
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </form>

        <div className="pt-4 border-t border-[#F2F0E9]/10 text-center text-xs text-[#F2F0E9]/55">
          Already have a Sojourn account?{" "}
          <Link href="/login" className="text-[#D6AC32] hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
