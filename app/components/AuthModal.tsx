"use client";

import { useState, useEffect, useRef } from "react";
import { Eye, EyeOff, X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { ApiError, auth, type User } from "@/lib/api-client";
import { Turnstile, TURNSTILE_SITE_KEY } from "./Turnstile";

interface AuthModalProps {
  initialTab: "login" | "signup";
  onClose: () => void;
  onSuccess: (viewer: User) => void;
}

export function AuthModal({ initialTab, onSuccess, onClose }: AuthModalProps) {
  const [signup, setSignup] = useState(initialTab === "signup");
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [reset, setReset] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const title = signup ? "Sign up" : "Log in";

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const el = panel.current;
    if (!viewport || !el) return;
    const adjust = () => {
      if (el.closest(".phone")) return;
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      el.style.marginBottom = inset + "px";
      el.style.maxHeight = Math.max(140, viewport.height - 12) + "px";
      if (document.activeElement instanceof HTMLInputElement && el.contains(document.activeElement)) {
        document.activeElement.scrollIntoView({ block: "nearest" });
      }
    };
    viewport.addEventListener("resize", adjust);
    return () => viewport.removeEventListener("resize", adjust);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const handle = username.trim().replace(/^@/, "").toLowerCase();
    if (!handle || !password) return setError("Enter your username and password.");
    if (signup) {
      if (!/^[a-z0-9_.]{3,24}$/.test(handle)) return setError("Use 3–24 letters, numbers, dots or underscores for your username.");
      if (!name.trim()) return setError("Add a display name.");
      if (password.length < 8) return setError("Use at least 8 characters for your password.");
      if (TURNSTILE_SITE_KEY && !token) return setError("Complete the bot check first.");
    }
    setError("");
    setBusy(true);
    try {
      const result = signup
        ? await auth.signup({ username: handle, name: name.trim(), password, turnstileToken: token ?? undefined })
        : await auth.login({ username: handle, password });
      onSuccess(result.user);
    } catch (err) {
      setError(err instanceof ApiError
        ? err.status === 401 ? "Wrong username or password." : err.reason || err.message
        : "Couldn’t connect. Try again.");
      if (signup) { setToken(null); setReset(n => n + 1); }
      setBusy(false);
    }
  }

  return (
    <motion.div className="auth-layer absolute inset-0 z-[200] flex items-end bg-black/55"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.15 }}
      onClick={e => { if (!busy && e.target === e.currentTarget) onClose(); }}>
      <motion.div ref={panel} tabIndex={-1} role="dialog" aria-labelledby="auth-title"
        className="auth-sheet w-full max-h-full overflow-y-auto overscroll-contain rounded-t-[24px] bg-[#151517] text-white outline-none"
        initial={{ y: reduce ? 0 : "100%" }} animate={{ y: 0 }} exit={{ y: reduce ? 0 : "100%" }}
        transition={{ duration: reduce ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        onKeyDown={e => {
          if (e.key === "Escape" && !busy) onClose();
          if (e.key !== "Tab") return;
          const controls = e.currentTarget.querySelectorAll<HTMLElement>("button:enabled,input:enabled,iframe");
          const first = controls[0], last = controls[controls.length - 1];
          if (e.shiftKey && (e.target === first || e.target === panel.current)) {
            e.preventDefault(); last?.focus();
          } else if (!e.shiftKey && e.target === last) {
            e.preventDefault(); first?.focus();
          }
        }}>
        <div className="sticky top-0 z-10 flex justify-end bg-[#151517] px-2 pt-2">
          <button aria-label="Close" disabled={busy} onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-white/10"><X size={22}/></button>
        </div>
        <form onSubmit={submit} className="mx-auto max-w-[420px] px-5 pb-6" aria-busy={busy}>
          <h2 id="auth-title" className="text-center font-bold text-[26px] tracking-tight">{signup ? "Create an account" : "Welcome back"}</h2>
          <p className="text-center text-[14px] leading-5 text-white/65 mt-1 mb-6">
            {signup ? "Pick a name for your profile." : "Like, comment and save videos."}
          </p>
          <fieldset disabled={busy} className="space-y-3">
            <label>Username
              <input autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} name="username"
                value={username} onChange={e => setUsername(e.target.value)} placeholder="@username" />
            </label>
            {signup && <label>Display name
              <input autoComplete="nickname" name="name" maxLength={60} value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
            </label>}
            <label htmlFor="account-password">Password</label>
            <div className="relative -mt-2!">
              <input id="account-password" name="password" autoComplete={signup ? "new-password" : "current-password"}
                type={visible ? "text" : "password"} value={password} maxLength={256}
                onChange={e => setPassword(e.target.value)} placeholder={signup ? "8 or more characters" : "Password"} />
              <button type="button" className="absolute right-0 bottom-0 grid size-12 place-items-center text-white/70"
                aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(v => !v)}>
                {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
              </button>
            </div>
            {signup && <Turnstile onToken={setToken} resetKey={reset} />}
            {error && <p role="alert" className="text-sm text-[#ff839b]">{error}</p>}
            <button type="submit" className="mt-2 w-full rounded-lg bg-[#fe2c55] py-3 font-bold active:scale-[.98] transition disabled:opacity-60">
              {busy ? (signup ? "Creating account…" : "Logging in…") : title}
            </button>
          </fieldset>
        </form>
        <div className="border-t border-white/10 text-center text-sm pt-3">
          {signup ? "Already have an account?" : "Don’t have an account?"}{" "}
          <button disabled={busy} className="py-2 font-bold text-[#ff5272]" onClick={() => {
            setSignup(!signup); setError(""); setVisible(false); setPassword(""); setToken(null);
            panel.current?.scrollTo({ top: 0 });
          }}>{signup ? "Log in" : "Sign up"}</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
