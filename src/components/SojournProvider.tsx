"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { MembershipRecord, MembershipStatus, UserRecord } from "@/lib/types";

export type PreviewMode = "desktop" | "mobile";

interface SessionState {
  loading: boolean;
  authenticated: boolean;
  user: UserRecord | null;
  membership: MembershipRecord | null;
  effectiveMembershipStatus: MembershipStatus;
  onboardingCompleted: boolean;
  isAdmin: boolean;
  staffPropertyId: string | null;
  staffTitle: string | null;
  unreadNotifications: number;
}

interface SojournContextValue extends SessionState {
  previewMode: PreviewMode;
  setPreviewMode: (mode: PreviewMode) => void;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const defaultState: SessionState = {
  loading: true,
  authenticated: false,
  user: null,
  membership: null,
  effectiveMembershipStatus: "visitor",
  onboardingCompleted: false,
  isAdmin: false,
  staffPropertyId: null,
  staffTitle: null,
  unreadNotifications: 0,
};

const SojournContext = createContext<SojournContextValue>({
  ...defaultState,
  previewMode: "desktop",
  setPreviewMode: () => {},
  refreshSession: async () => {},
  signOut: async () => {},
});

export function SojournProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionState>(defaultState);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("desktop");

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setSession({ ...defaultState, loading: false });
        return;
      }
      const data = await res.json();
      setSession({
        loading: false,
        authenticated: Boolean(data.authenticated),
        user: data.user ?? null,
        membership: data.membership ?? null,
        effectiveMembershipStatus: data.effectiveMembershipStatus ?? "visitor",
        onboardingCompleted: Boolean(data.onboardingCompleted),
        isAdmin: Boolean(data.isAdmin),
        staffPropertyId: data.staffPropertyId ?? null,
        staffTitle: data.staffTitle ?? null,
        unreadNotifications: Number(data.unreadNotifications || 0),
      });
    } catch {
      setSession({ ...defaultState, loading: false });
    }
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  return (
    <SojournContext.Provider
      value={{
        ...session,
        previewMode,
        setPreviewMode,
        refreshSession,
        signOut,
      }}
    >
      {children}
    </SojournContext.Provider>
  );
}

export function useSojourn() {
  return useContext(SojournContext);
}
