"use client";

import React, { useId } from "react";

interface SojournLogoProps {
  size?: number;
  animateRing?: boolean;
  showRing?: boolean;
  className?: string;
}

/**
 * Original Sojourn split-S monogram rendered in metallic Obsidian Yellow.
 */
export function SojournLogo({
  size = 44,
  animateRing = false,
  showRing = true,
  className = "",
}: SojournLogoProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `sojournGold_${uid}`;
  const sheenId = `sojournSheen_${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Sojourn Emblem"
    >
      <defs>
        <linearGradient id={gradId} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#F5DD82" />
          <stop offset="28%" stopColor="#D6AC32" />
          <stop offset="56%" stopColor="#9B7517" />
          <stop offset="78%" stopColor="#E7C458" />
          <stop offset="100%" stopColor="#B88C21" />
        </linearGradient>
        <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F2F0E9" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#D6AC32" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#080808" stopOpacity="0" />
        </linearGradient>
      </defs>

      {showRing && (
        <>
          <circle
            cx="50"
            cy="50"
            r="46"
            stroke="rgba(214, 172, 50, 0.25)"
            strokeWidth="1"
          />
          <circle
            cx="50"
            cy="50"
            r="46"
            stroke={`url(#${gradId})`}
            strokeWidth="1.6"
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            className={animateRing ? "animate-sojourn-ring" : ""}
          />
        </>
      )}

      {/* Original Sojourn split-S mark */}
      {/* Top-left filled semicircle bounded at center axis x=50 */}
      <path
        d="M50 18 C36.7 18 28 25.8 28 36 C28 45.8 37.2 50 50 50 L50 18 Z"
        fill={`url(#${gradId})`}
      />
      {/* Top-right open architectural arc */}
      <path
        d="M50 20.5 C62 20.5 70 27.5 70 37.5 L70 40"
        stroke={`url(#${gradId})`}
        strokeWidth="4.2"
        strokeLinecap="butt"
      />
      {/* Bottom-right filled semicircle bounded at center axis x=50 */}
      <path
        d="M50 50 C62.8 50 72 54.2 72 64 C72 74.2 63.3 82 50 82 L50 50 Z"
        fill={`url(#${gradId})`}
      />
      {/* Bottom-left open architectural arc */}
      <path
        d="M50 79.5 C38 79.5 30 72.5 30 62.5 L30 60"
        stroke={`url(#${gradId})`}
        strokeWidth="4.2"
        strokeLinecap="butt"
      />

      {/* Subtle metallic top specular highlight on filled lobes */}
      <path
        d="M50 19 C38 19 30 26 29.5 34.5 C35 28 42.5 25 50 25 Z"
        fill={`url(#${sheenId})`}
      />
    </svg>
  );
}
