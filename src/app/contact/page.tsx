"use client";

import React, { useState } from "react";
import { Mail, MapPin, Send } from "lucide-react";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [inquiryType, setInquiryType] = useState("Membership Inquiry");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <div
      data-mobile-pad
      className="min-h-screen bg-[#080808] text-[#F2F0E9] px-8 md:px-14 pt-28 pb-24"
    >
      <div className="mx-auto max-w-5xl space-y-14">
        <div className="max-w-2xl">
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#D6AC32]">
            Private Correspondence
          </p>
          <h1 className="mt-3 font-serif-editorial text-5xl text-[#F2F0E9]">
            Speak With Sojourn.
          </h1>
          <p className="mt-4 text-base font-light text-[#F2F0E9]/72 leading-relaxed">
            For membership nominations, independent hotel partnership inquiries, or bespoke travel assistance.
          </p>
        </div>

        <div
          data-mobile-stack
          className="grid grid-cols-1 lg:grid-cols-12 gap-10"
        >
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-[#D6AC32] mt-1" strokeWidth={1.4} />
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-[#F2F0E9]/45">
                    Membership & Curators
                  </p>
                  <p className="mt-1 text-sm text-[#F2F0E9]">
                    concierge@sojourn-ecosystem.example
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-[#D6AC32] mt-1" strokeWidth={1.4} />
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-[#F2F0E9]/45">
                    Offices
                  </p>
                  <p className="mt-1 text-sm text-[#F2F0E9]/80">
                    Zurich · London · Kyoto (Demonstration)
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            {submitted ? (
              <div className="rounded-2xl border border-[#D6AC32]/45 bg-[#D6AC32]/10 p-8 space-y-3">
                <h2 className="font-serif-editorial text-3xl text-[#F2F0E9]">
                  Correspondence Received.
                </h2>
                <p className="text-sm text-[#F2F0E9]/75 leading-relaxed">
                  Thank you, {name}. Your {inquiryType.toLowerCase()} note has been logged in our demonstration queue. A curator would respond to {email}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setMessage("");
                  }}
                  className="mt-2 rounded-full border border-[#F2F0E9]/25 px-5 py-2 text-xs uppercase tracking-[0.16em] text-[#F2F0E9] hover:border-[#D6AC32] cursor-pointer"
                >
                  Send Another Note
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-8 space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-2">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-[#F2F0E9]/15 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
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
                      className="w-full rounded-xl border border-[#F2F0E9]/15 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-2">
                    Nature of Inquiry
                  </label>
                  <select
                    value={inquiryType}
                    onChange={(e) => setInquiryType(e.target.value)}
                    className="w-full rounded-xl border border-[#F2F0E9]/15 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
                  >
                    <option>Membership Inquiry</option>
                    <option>Hotel Partnership Inquiry</option>
                    <option>Press & Editorial</option>
                    <option>Privacy & Profile Governance</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/55 mb-2">
                    Message
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-xl border border-[#F2F0E9]/15 bg-[#080808] px-4 py-3 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-7 py-3 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] hover:bg-[#F2F0E9] transition-colors cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Send Correspondence
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
