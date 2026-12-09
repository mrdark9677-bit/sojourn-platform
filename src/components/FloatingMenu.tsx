"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Building2,
  Compass,
  LogOut,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { SojournLogo } from "./SojournLogo";
import { useSojourn } from "./SojournProvider";

const PRIMARY_NAV = [
  { label: "Home", href: "/", number: "01" },
  { label: "About Sojourn", href: "/#about", number: "02" },
  { label: "Our Philosophy", href: "/#philosophy", number: "03" },
  { label: "Hotel Partnerships", href: "/#partnerships", number: "04" },
  { label: "Services", href: "/#services", number: "05" },
  { label: "AI Concierge", href: "/concierge", number: "06" },
  { label: "Concept Search", href: "/discover", number: "07" },
  { label: "Membership", href: "/membership", number: "08" },
  { label: "Contact", href: "/contact", number: "09" },
];

export function FloatingMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const {
    authenticated,
    user,
    effectiveMembershipStatus,
    isAdmin,
    staffPropertyId,
    previewMode,
    signOut,
  } = useSojourn();

  const isMobile = previewMode === "mobile";

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open]);

  // Close on route change
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    await signOut();
    setOpen(false);
    router.push("/");
  };

  return (
    <div
      ref={containerRef}
      className={`${
        isMobile ? "sticky top-4 left-4 ml-4 mt-4 w-fit" : "fixed top-6 left-6"
      } z-50`}
    >
      {/* Circular Sojourn Emblem Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="sojourn-floating-nav"
        aria-label={open ? "Close Sojourn Menu" : "Open Sojourn Menu"}
        className="group relative flex h-12 w-12 items-center justify-center rounded-full border border-[#D6AC32]/40 bg-[#080808]/90 backdrop-blur-md transition-all duration-300 hover:border-[#D6AC32] hover:bg-[#080808] shadow-[0_8px_30px_rgba(0,0,0,0.65)] cursor-pointer"
      >
        {open ? (
          <X className="h-5 w-5 text-[#F2F0E9] transition-transform duration-300" strokeWidth={1.35} />
        ) : (
          <SojournLogo
            size={34}
            className="transition-transform duration-500 group-hover:scale-105"
          />
        )}
      </button>

      {/* Floating Navigation Panel */}
      {open && (
        <nav
          id="sojourn-floating-nav"
          aria-label="Sojourn Primary Navigation"
          className={`mt-3 ${
            isMobile ? "w-[342px]" : "w-[360px]"
          } max-h-[82vh] overflow-y-auto rounded-2xl border border-[#F2F0E9]/15 bg-[#080808]/96 p-5 backdrop-blur-xl shadow-[0_24px_80px_rgba(0,0,0,0.88)]`}
        >
          <div className="flex items-center justify-between border-b border-[#F2F0E9]/10 pb-3.5 mb-3">
            <div>
              <p className="font-serif-editorial text-lg tracking-[0.26em] text-[#F2F0E9] uppercase">
                SOJOURN
              </p>
              <p className="text-[10px] tracking-[0.2em] uppercase text-[#D6AC32]/85">
                Hospitality Ecosystem
              </p>
            </div>
            {authenticated && user ? (
              <span className="rounded-full border border-[#D6AC32]/35 bg-[#D6AC32]/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#D6AC32]">
                {effectiveMembershipStatus.replace(/_/g, " ")}
              </span>
            ) : (
              <span className="rounded-full border border-[#F2F0E9]/15 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#F2F0E9]/60">
                Visitor
              </span>
            )}
          </div>

          <ul className="space-y-0.5">
            {PRIMARY_NAV.map((item, idx) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : !item.href.includes("#") && pathname.startsWith(item.href);

              return (
                <li
                  key={item.href}
                  style={{ animationDelay: `${idx * 35}ms` }}
                  className="animate-sojourn-fade-up opacity-0"
                >
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`group flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-all duration-200 ${
                      isActive
                        ? "bg-[#D6AC32]/12 text-[#D6AC32]"
                        : "text-[#F2F0E9]/85 hover:bg-[#F2F0E9]/6 hover:text-[#F2F0E9]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="text-[10px] font-mono tracking-wider text-[#D6AC32]/65 group-hover:text-[#D6AC32]">
                        {item.number}
                      </span>
                      <span className="font-light tracking-wide">
                        {item.label}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-80 group-hover:translate-x-0 text-[#D6AC32]"
                      strokeWidth={1.4}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Contextual Member / Role Actions */}
          <div className="mt-4 border-t border-[#F2F0E9]/10 pt-3.5 space-y-1.5">
            {authenticated && user ? (
              <>
                <div className="px-2 pb-1.5 flex items-center justify-between">
                  <span className="text-xs text-[#F2F0E9]/70 truncate">
                    {user.full_name}
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.15em] text-[#F2F0E9]/45">
                    {user.role.replace("_", " ")}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    href="/member"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-lg border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.03] px-2.5 py-2 text-xs text-[#F2F0E9]/90 hover:border-[#D6AC32]/50 hover:text-[#D6AC32] transition-colors"
                  >
                    <Compass className="h-3.5 w-3.5" strokeWidth={1.35} />
                    Member Area
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-lg border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.03] px-2.5 py-2 text-xs text-[#F2F0E9]/90 hover:border-[#D6AC32]/50 hover:text-[#D6AC32] transition-colors"
                  >
                    <User className="h-3.5 w-3.5" strokeWidth={1.35} />
                    My Profile
                  </Link>
                  <Link
                    href="/experiences"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-lg border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.03] px-2.5 py-2 text-xs text-[#F2F0E9]/90 hover:border-[#D6AC32]/50 hover:text-[#D6AC32] transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={1.35} />
                    5 Surprises
                  </Link>
                  <Link
                    href="/requests"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-lg border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.03] px-2.5 py-2 text-xs text-[#F2F0E9]/90 hover:border-[#D6AC32]/50 hover:text-[#D6AC32] transition-colors"
                  >
                    <Building2 className="h-3.5 w-3.5" strokeWidth={1.35} />
                    My Requests
                  </Link>
                </div>

                {(staffPropertyId || isAdmin) && (
                  <div className="pt-1 flex gap-1.5">
                    {staffPropertyId && (
                      <Link
                        href="/staff"
                        onClick={() => setOpen(false)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-[#D6AC32]/35 bg-[#D6AC32]/10 px-2.5 py-2 text-xs text-[#D6AC32] hover:bg-[#D6AC32]/20 transition-colors"
                      >
                        <Building2 className="h-3.5 w-3.5" strokeWidth={1.35} />
                        Hotel Staff
                      </Link>
                    )}
                    {isAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setOpen(false)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-[#D6AC32]/35 bg-[#D6AC32]/10 px-2.5 py-2 text-xs text-[#D6AC32] hover:bg-[#D6AC32]/20 transition-colors"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.35} />
                        Sojourn Admin
                      </Link>
                    )}
                  </div>
                )}

                <div className="pt-1 flex items-center justify-between">
                  <Link
                    href="/onboarding"
                    onClick={() => setOpen(false)}
                    className="text-[11px] text-[#F2F0E9]/55 hover:text-[#D6AC32] transition-colors px-1"
                  >
                    AI & Profile Onboarding
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-[#F2F0E9]/65 hover:text-[#F2F0E9] hover:bg-[#F2F0E9]/5 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" strokeWidth={1.35} />
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <div className="flex gap-2">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-lg border border-[#D6AC32]/50 bg-[#D6AC32] px-3 py-2 text-center text-xs font-medium uppercase tracking-[0.14em] text-[#080808] hover:bg-[#F2F0E9] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-lg border border-[#F2F0E9]/20 px-3 py-2 text-center text-xs font-medium uppercase tracking-[0.14em] text-[#F2F0E9] hover:border-[#D6AC32] hover:text-[#D6AC32] transition-colors"
                >
                  Begin
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
