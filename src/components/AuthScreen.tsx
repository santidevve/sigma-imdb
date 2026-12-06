"use client";

import { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import {
  signInAsGuest,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from "@/lib/firebase";
import { UI_TEXT } from "@/lib/i18n";
import { computeArchetype } from "@/lib/personalization";
import type { AuthUserInfo, LanguageCode } from "@/lib/types";
import { LiquidChromeCanvas } from "./LiquidChromeCanvas";
import type { QuizDraft } from "./PersonalityQuiz";

interface AuthScreenProps {
  lang: LanguageCode;
  onToggleLang: () => void;
  pendingDraft: QuizDraft | null;
  onAuthenticated: (user: AuthUserInfo) => void;
  onBackToQuiz?: () => void;
}

function formatFirebaseError(err: unknown, lang: LanguageCode): string {
  const code = (err as { code?: string })?.code ?? "";
  if (
    code.includes("invalid-credential") ||
    code.includes("wrong-password") ||
    code.includes("user-not-found")
  ) {
    return lang === "es"
      ? "Correo o contraseña incorrectos."
      : "Invalid email or password.";
  }
  if (code.includes("email-already-in-use")) {
    return lang === "es"
      ? "Este correo ya está registrado. Inicia sesión."
      : "This email is already registered. Please sign in.";
  }
  if (code.includes("weak-password")) {
    return lang === "es"
      ? "La contraseña debe tener al menos 6 caracteres."
      : "Password must be at least 6 characters.";
  }
  if (code.includes("popup-closed-by-user")) {
    return lang === "es"
      ? "Se cerró la ventana de Google antes de completar el acceso."
      : "Google sign-in popup was closed before completing.";
  }
  if (code.includes("unauthorized-domain")) {
    return lang === "es"
      ? "Dominio no autorizado para Google Sign-In en Firebase Console."
      : "Domain is not authorized for Google Sign-In in Firebase Console.";
  }
  return lang === "es"
    ? "No se pudo completar el acceso. Inténtalo de nuevo."
    : "Could not complete sign-in. Please try again.";
}

export function AuthScreen({
  lang,
  onToggleLang,
  pendingDraft,
  onAuthenticated,
  onBackToQuiz,
}: AuthScreenProps) {
  const t = UI_TEXT[lang];
  const [tab, setTab] = useState<"login" | "signup">(pendingDraft ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const archetype = pendingDraft
    ? computeArchetype({ mood: pendingDraft.mood, traits: pendingDraft.traits })
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user =
        tab === "signup"
          ? await signUpWithEmail(name, email, password)
          : await signInWithEmail(email, password);
      onAuthenticated(user);
    } catch (err) {
      setError(formatFirebaseError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    try {
      const user = await signInWithGoogle();
      onAuthenticated(user);
    } catch (err) {
      setError(formatFirebaseError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setBusy(true);
    try {
      const user = await signInAsGuest();
      onAuthenticated(user);
    } catch (err) {
      setError(formatFirebaseError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-black px-4 py-8 text-white">
      {/* Real-time interactive 3D liquid-chrome background */}
      <LiquidChromeCanvas />

      {/* Subtle top-left language switcher */}
      <button
        type="button"
        onClick={onToggleLang}
        aria-label={lang === "es" ? "Cambiar idioma" : "Switch language"}
        className="fixed left-5 top-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-black/50 px-3 py-1.5 text-[11px] font-semibold tracking-wider text-white/65 backdrop-blur-md transition hover:border-white/25 hover:text-white"
      >
        <Globe className="h-3.5 w-3.5" />
        <span>{lang.toUpperCase()}</span>
      </button>

      {/* Center Dark Glassmorphism Auth Card */}
      <div className="relative z-10 w-full max-w-[640px] overflow-hidden rounded-[26px] border border-white/[0.12] bg-[#09090b]/72 px-7 py-10 shadow-[0_32px_120px_rgba(0,0,0,0.92)] backdrop-blur-2xl sm:px-16 sm:py-12">
        {/* Subtle top rim highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />

        {/* Top-right X button (returns to Quiz if available, or switches to guest) */}
        {onBackToQuiz && (
          <button
            type="button"
            onClick={onBackToQuiz}
            title={t.auth.backToQuiz}
            aria-label={t.auth.backToQuiz}
            className="absolute right-6 top-6 rounded-full p-2 text-white/35 transition hover:bg-white/[0.06] hover:text-white/80"
          >
            <X className="h-6 w-6 stroke-[1.4]" />
          </button>
        )}

        {/* Centered Tabs: Sign In / Join */}
        <div className="mb-9 flex items-start justify-center gap-8 sm:gap-10">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className="group relative flex flex-col items-center focus:outline-none"
          >
            <span
              className={`text-2xl tracking-tight transition-colors sm:text-[32px] ${
                tab === "login"
                  ? "font-semibold text-white"
                  : "font-light text-white/28 group-hover:text-white/55"
              }`}
            >
              {lang === "es" ? "Entrar" : "Sign In"}
            </span>
            <span
              className={`mt-2.5 h-[3px] rounded-full transition-all duration-300 ${
                tab === "login"
                  ? "w-9 bg-[#f97316] shadow-[0_0_12px_rgba(249,115,22,0.8)]"
                  : "w-0 bg-transparent"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("signup");
              setError(null);
            }}
            className="group relative flex flex-col items-center focus:outline-none"
          >
            <span
              className={`text-2xl tracking-tight transition-colors sm:text-[32px] ${
                tab === "signup"
                  ? "font-semibold text-white"
                  : "font-light text-white/28 group-hover:text-white/55"
              }`}
            >
              {lang === "es" ? "Unirse" : "Join"}
            </span>
            <span
              className={`mt-2.5 h-[3px] rounded-full transition-all duration-300 ${
                tab === "signup"
                  ? "w-9 bg-[#f97316] shadow-[0_0_12px_rgba(249,115,22,0.8)]"
                  : "w-0 bg-transparent"
              }`}
            />
          </button>
        </div>

        {/* Optional Cinephile DNA Ready Pill */}
        {archetype && (
          <div className="mb-6 flex justify-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f97316]/30 bg-[#f97316]/10 px-3.5 py-1 text-[11px] font-medium text-[#fdba74]">
              <Sparkles className="h-3 w-3 text-[#f97316]" />
              <span>
                {t.auth.dnaReadyBadge}: {lang === "es" ? archetype.nameEs : archetype.nameEn}
              </span>
            </div>
          </div>
        )}

        {/* Minimalist Form */}
        <form onSubmit={handleSubmit} className="mx-auto max-w-[390px] space-y-5">
          {tab === "signup" && (
            <label className="block space-y-1.5">
              <span className="block text-[12px] font-normal text-white/42">
                {t.auth.nameLabel}
              </span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.auth.namePlaceholder}
                autoComplete="name"
                className="w-full rounded-[10px] border border-white/[0.11] bg-white/[0.06] px-4 py-3 text-[15px] text-white placeholder:text-white/32 transition focus:border-white/30 focus:bg-white/[0.09] focus:outline-none"
              />
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="block text-[12px] font-normal text-white/42">
              {t.auth.emailLabel}
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hey@sigmaimdb.app"
              autoComplete="email"
              className="w-full rounded-[10px] border border-white/[0.11] bg-white/[0.06] px-4 py-3 text-[15px] text-white placeholder:text-white/32 transition focus:border-white/30 focus:bg-white/[0.09] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-[12px] font-normal text-white/42">
              {t.auth.passwordLabel}
            </span>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  lang === "es" ? "Al menos 6 caracteres..." : "At least 6 symbols..."
                }
                autoComplete={tab === "signup" ? "new-password" : "current-password"}
                className="w-full rounded-[10px] border border-white/[0.11] bg-white/[0.06] py-3 pl-4 pr-11 text-[15px] text-white placeholder:text-white/32 transition focus:border-white/30 focus:bg-white/[0.09] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/45 transition hover:text-white/85"
              >
                {showPassword ? (
                  <EyeOff className="h-[18px] w-[18px] stroke-[1.6]" />
                ) : (
                  <Eye className="h-[18px] w-[18px] stroke-[1.6]" />
                )}
              </button>
            </div>
          </label>

          {error && (
            <div className="rounded-[10px] border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* Primary Email/Password Submit */}
          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-white/15 bg-white/[0.11] px-4 py-3 text-sm font-medium text-white transition hover:border-white/25 hover:bg-white/[0.17] disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>
                  {tab === "login"
                    ? lang === "es"
                      ? "Continuar con correo"
                      : "Continue with Email"
                    : lang === "es"
                      ? "Crear cuenta"
                      : "Create Account"}
                </span>
                <ArrowRight className="h-4 w-4 opacity-75" />
              </>
            )}
          </button>

          {/* Social / Functional Provider Pill Buttons (matching reference dark-glow style) */}
          <div className="grid grid-cols-2 gap-3 pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="group relative flex h-12 items-center justify-center gap-2.5 overflow-hidden rounded-[10px] border border-white/[0.11] bg-[#0e1511]/90 px-4 text-xs font-medium text-white/85 transition hover:border-emerald-400/35 hover:text-white disabled:opacity-50"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 50% 0%, rgba(52, 168, 83, 0.24), transparent 72%)",
              }}
            >
              <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45c-.28 1.48-1.12 2.74-2.38 3.58v2.98h3.85c2.25-2.07 3.57-5.12 3.57-8.59z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.85-2.98c-1.07.72-2.44 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.27v3.08C3.24 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.25 14.29A7.19 7.19 0 0 1 4.87 12c0-.79.14-1.56.38-2.29V6.63H1.27A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l3.98-3.08z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.24 2.7 1.27 6.63l3.98 3.08c.95-2.85 3.61-4.96 6.75-4.96z"
                />
              </svg>
              <span>Google</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleGuest}
              className="group relative flex h-12 items-center justify-center gap-2.5 overflow-hidden rounded-[10px] border border-white/[0.11] bg-[#121216]/90 px-4 text-xs font-medium text-white/85 transition hover:border-white/30 hover:text-white disabled:opacity-50"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.14), transparent 72%)",
              }}
            >
              <UserRound className="h-[18px] w-[18px] text-white/85" />
              <span>{lang === "es" ? "Invitado" : "Guest"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
