"use client";

import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from "react";
import { auth as authApi, User } from "@/lib/api-client";
import { AuthModal } from "./AuthModal";
import { AnimatePresence } from "framer-motion";

type Tab = "login" | "signup";
interface AuthContextValue {
  modalOpen: boolean;
  user: User | null;
  loading: boolean;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
  requireAuth: (resume?: () => void) => boolean;
  openAuth: (tab?: Tab) => void;
  sheet: ReactNode;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab | null>(null);
  const pending = useRef<(() => void) | undefined>(undefined);
  const trigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let alive = true;
    authApi.me().then(r => {
      if (!alive) return;
      setUser(current => current ?? r.user);
      if (r.user && pending.current) {
        const resume = pending.current;
        pending.current = undefined;
        setTab(null);
        resume();
      }
    }).catch(() => {}).finally(() => {
      if (alive) setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  const openAuth = useCallback((initial: Tab = "login", resume?: () => void) => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    pending.current = resume ?? (() => {});
    setTab(initial);
  }, []);

  const requireAuth = useCallback((resume?: () => void) => {
    if (user) return true;
    openAuth("login", resume);
    return false;
  }, [user, openAuth]);

  function close(viewer?: User) {
    const resume = pending.current;
    pending.current = undefined;
    setTab(null);
    if (viewer) {
      setUser(viewer);
      resume?.();
    }
  }

  const sheet = (
    <AnimatePresence onExitComplete={() => trigger.current?.focus({ preventScroll: true })}>
      {tab && <AuthModal key="auth" initialTab={tab} onClose={() => close()} onSuccess={close} />}
    </AnimatePresence>
  );

  return (
    <AuthContext.Provider value={{ user, modalOpen: !!tab, loading, setUser, logout, requireAuth, openAuth, sheet }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
