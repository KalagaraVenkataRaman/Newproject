"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, configureApiAuth } from "@/services/api";
import type { Me } from "@/types";

const STORAGE_KEY = "agrismart.session";

interface StoredSession {
  token: string;
  expiresAt: number; // epoch ms
}

type Status = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: Status;
  user: Me | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; full_name: string; preferred_language: string }) => Promise<{ requiresConfirmation: boolean }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: (u: Me) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as StoredSession;
    if (!s.token || s.expiresAt < Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<Me | null>(null);
  const tokenRef = useRef<string | null>(null);

  const clear = useCallback(() => {
    tokenRef.current = null;
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const store = useCallback((token: string, expiresIn: number | null) => {
    tokenRef.current = token;
    const session: StoredSession = { token, expiresAt: Date.now() + (expiresIn ?? 3600) * 1000 };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(session)); } catch { /* private mode: session stays in memory */ }
  }, []);

  useEffect(() => {
    configureApiAuth(() => tokenRef.current, clear);
  }, [clear]);

  const refreshUser = useCallback(async () => {
    const me = await api.me();
    setUser(me);
    setStatus("authenticated");
  }, []);

  // Restore session on first load.
  useEffect(() => {
    const s = readSession();
    if (!s) {
      setStatus("unauthenticated");
      return;
    }
    tokenRef.current = s.token;
    refreshUser().catch(clear);
  }, [refreshUser, clear]);

  // Keep tabs in sync (logout in one tab logs out the others).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && !e.newValue) clear();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [clear]);

  const login = useCallback(async (email: string, password: string) => {
    const t = await api.login({ email, password });
    if (!t.access_token) throw new Error("No session returned");
    store(t.access_token, t.expires_in);
    await refreshUser();
  }, [store, refreshUser]);

  const register = useCallback<AuthContextValue["register"]>(async (data) => {
    const t = await api.register(data);
    if (t.requires_email_confirmation || !t.access_token) return { requiresConfirmation: true };
    store(t.access_token, t.expires_in);
    await refreshUser();
    return { requiresConfirmation: false };
  }, [store, refreshUser]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout: clear, refreshUser, setUser }),
    [status, user, login, register, clear, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

export function firstName(user: Me | null): string {
  return user?.full_name?.split(" ")[0] ?? "Farmer";
}

export function initials(user: Me | null): string {
  const parts = (user?.full_name ?? user?.email ?? "?").split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}
