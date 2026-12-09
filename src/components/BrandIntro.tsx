"use client";

import React, { useEffect, useState } from "react";
import { SojournLogo } from "./SojournLogo";

interface BrandIntroProps {
  onComplete: () => void;
}

export function BrandIntro({ onComplete }: BrandIntroProps) {
  const [phase, setPhase] = useState<"black" | "emblem" | "wordmark" | "exit">("black");

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("emblem"), 200);
    const t2 = setTimeout(() => setPhase("wordmark"), 1000);
    const t3 = setTimeout(() => setPhase("exit"), 2350);
    const t4 = setTimeout(() => onComplete(), 2850);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#080808] transition-opacity duration-500 ${
        phase === "exit" ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      role="dialog"
      aria-label="Sojourn Introduction"
    >
      <div className="relative flex flex-col items-center">
        <div
          className={`relative overflow-hidden rounded-full p-3 transition-all duration-700 ${
            phase === "black" ? "opacity-0 scale-90" : "opacity-100 scale-100"
          }`}
        >
          <SojournLogo size={108} animateRing={true} />
          <div
            aria-hidden="true"
            className="animate-sojourn-sheen pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-transparent via-[#F2F0E9]/40 to-transparent"
          />
        </div>

        <div
          className={`mt-7 text-center transition-all duration-700 ${
            phase === "wordmark" || phase === "exit"
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-3"
          }`}
        >
          <p className="font-serif-editorial text-3xl tracking-[0.44em] text-metallic-gold pl-[0.44em] uppercase">
            SOJOURN
          </p>
          <p className="mt-2.5 font-serif-editorial text-lg italic tracking-wide text-[#D6AC32]/90">
            A stay that remembers you.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="mt-14 text-[11px] uppercase tracking-[0.24em] text-[#F2F0E9]/40 hover:text-[#D6AC32] transition-colors cursor-pointer"
      >
        Skip Introduction
      </button>
    </div>
  );
}
