"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [demoToken, setDemoToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState<"request" | "reset" | "done">("request");

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request", email }),
    });
    const data = await res.json();
    setMessage(data.message || "");
    if (data.demoResetToken) {
      setDemoToken(data.demoResetToken);
      setToken(data.demoResetToken);
    }
    setStep("reset");
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset", token, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to reset password.");
      return;
    }
    setMessage(data.message);
    setStep("done");
  };

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-6 md:px-14 pt-24 pb-20 flex items-center justify-center"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#F2F0E9]/15 bg-[#F2F0E9]/[0.025] p-8 space-y-6">
        <div className="space-y-2">
          <KeyRound className="h-6 w-6 text-[#D6AC32]" strokeWidth={1.4} />
          <h1 className="font-serif-editorial text-4xl text-[#F2F0E9]">
            Reset Password
          </h1>
          <p className="text-sm text-[#F2F0E9]/65 font-light">
            Recover access to your Sojourn Hospitality Profile.
          </p>
        </div>

        {message && (
          <div className="rounded-xl border border-[#D6AC32]/40 bg-[#D6AC32]/10 p-4 text-xs text-[#F2F0E9] space-y-2">
            <p>{message}</p>
            {demoToken && (
              <p className="font-mono text-[#D6AC32] break-all">
                Verification Token: {demoToken}
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#F2F0E9]/30 bg-[#F2F0E9]/5 p-3 text-xs text-[#D6AC32]">
            {error}
          </div>
        )}

        {step === "request" && (
          <form onSubmit={handleRequest} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your account email"
              className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-full bg-[#D6AC32] py-3 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] cursor-pointer"
            >
              Request Reset Token
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={handleReset} className="space-y-4">
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Verification token"
              className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ characters)"
              className="w-full rounded-xl border border-[#F2F0E9]/20 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-full bg-[#D6AC32] py-3 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] cursor-pointer"
            >
              Update Password
            </button>
          </form>
        )}

        {step === "done" && (
          <Link
            href="/login"
            className="block w-full text-center rounded-full bg-[#D6AC32] py-3 text-xs font-medium uppercase tracking-[0.2em] text-[#080808]"
          >
            Return to Sign In
          </Link>
        )}
      </div>
    </div>
  );
}
