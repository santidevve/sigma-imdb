"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Clapperboard,
  Eye,
  EyeOff,
  Globe,
  LogIn,
  Sparkles,
  UserPlus,
  UserRound,
} from "lucide-react";
import {
  signInAsGuest,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from "@/lib/firebase";
import { UI_TEXT } from "@/lib/i18n";
import { computeArchetype, getMoodById } from "@/lib/personalization";
import type { AuthUserInfo, HomeCatalogResponse, LanguageCode } from "@/lib/types";
import type { QuizDraft } from "./PersonalityQuiz";

interface AuthScreenProps {
  lang: LanguageCode;
  onToggleLang: () => void;
  pendingDraft: QuizDraft | null;
  onAuthenticated: (user: AuthUserInfo) => void;
  onBackToQuiz?: () => void;
}

interface EditorialSlide {
  quoteEs: string;
  quoteEn: string;
  author: string;
  roleEs: string;
  roleEn: string;
  backdropUrl: string;
}

const DEFAULT_SLIDES: EditorialSlide[] = [
  {
    quoteEs:
      "“Con SigmaIMDb descubro en segundos la película exacta para mi ánimo de esta noche, con tráilers al instante y puntaje real de IMDb.”",
    quoteEn:
      "“With SigmaIMDb I find the exact movie for tonight's mood in seconds, with instant trailers and real IMDb ratings.”",
    author: "ADN Cinéfilo",
    roleEs: "Recomendaciones personalizadas · % Match real",
    roleEn: "Personalized picks · Real % Match engine",
    backdropUrl: "/api/artwork?type=movie&id=157336&variant=backdrop&lang=es",
  },
  {
    quoteEs:
      "“Cada recomendación se adapta a lo que te emociona hoy y a las historias que de verdad te dejaron huella.”",
    quoteEn:
      "“Every recommendation adapts to what moves you today and the stories that truly stayed with you.”",
    author: "SigmaIMDb Studio",
    roleEs: "Sincronizado en la nube con Firebase Auth",
    roleEn: "Cloud synced with Firebase Auth",
    backdropUrl: "/api/artwork?type=movie&id=693134&variant=backdrop&lang=es",
  },
];

function formatFirebaseError(err: unknown, lang: LanguageCode): string {
  const code = (err as { code?: string })?.code ?? "";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return lang === "es"
      ? "Correo o contraseña incorrectos."
      : "Invalid email or password.";
  }
  if (code.includes("email-already-in-use")) {
    return lang === "es"
      ? "Este correo ya está registrado. Inicia sesión."
      : "This email is already registered. Please log in.";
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
  const [slideIndex, setSlideIndex] = useState(0);
  const [liveBackdrops, setLiveBackdrops] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/home?lang=${lang}&kids=false`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HomeCatalogResponse | null) => {
        if (!data) return;
        const urls = data.hero.map((h) => h.backdropUrl).filter(Boolean).slice(0, 4);
        if (urls.length > 0) setLiveBackdrops(urls);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [lang]);

  const archetype = pendingDraft
    ? computeArchetype({ mood: pendingDraft.mood, traits: pendingDraft.traits })
    : null;
  const moodDef = pendingDraft ? getMoodById(pendingDraft.mood) : null;

  const slides: EditorialSlide[] = [
    ...(archetype && moodDef
      ? [
          {
            quoteEs: `“${archetype.quoteEs}”`,
            quoteEn: `“${archetype.quoteEn}”`,
            author: lang === "es" ? archetype.nameEs : archetype.nameEn,
            roleEs: `${moodDef.emoji} ${moodDef.labelEs} · ${t.auth.dnaReadyBadge}`,
            roleEn: `${moodDef.emoji} ${moodDef.labelEn} · ${t.auth.dnaReadyBadge}`,
            backdropUrl: liveBackdrops[0] ?? DEFAULT_SLIDES[0].backdropUrl,
          },
        ]
      : []),
    ...DEFAULT_SLIDES.map((s, idx) => ({
      ...s,
      backdropUrl: liveBackdrops[(idx + 1) % Math.max(liveBackdrops.length, 1)] ?? s.backdropUrl,
    })),
  ];

  const activeSlide = slides[slideIndex % slides.length];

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
    <div className="flex min-h-screen items-center justify-center bg-[#06060a] px-3 py-6 text-white sm:px-6">
      {/* Split-Screen Editorial Card (Reference 1 structure adapted to SigmaIMDb dark + gold) */}
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-[30px] bg-[#101018] p-3 shadow-[0_32px_100px_rgba(0,0,0,0.85)] ring-1 ring-white/10 lg:grid-cols-12 lg:gap-4 lg:p-4">
        {/* LEFT COLUMN: Clean Login / Sign Up Panel */}
        <div className="flex flex-col justify-between rounded-3xl px-4 py-4 sm:px-8 lg:col-span-6 lg:px-10 lg:py-6">
          {/* Top Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {onBackToQuiz ? (
                <button
                  type="button"
                  onClick={onBackToQuiz}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1.5 text-xs font-bold text-white/80 ring-1 ring-white/12 transition hover:bg-white/15 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{t.auth.backToQuiz}</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d]">
                    <Clapperboard className="h-4 w-4 stroke-[2.4]" />
                  </div>
                  <span className="text-sm font-extrabold text-white">
                    Sigma<span className="ml-1 rounded bg-[#f5c518] px-1 text-xs font-black text-[#09090d]">IMDb</span>
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleLang}
              className="flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1.5 text-xs font-extrabold text-white/85 ring-1 ring-white/12 transition hover:bg-[#f5c518] hover:text-[#09090d]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang.toUpperCase()}</span>
            </button>
          </div>

          {/* Center Form Block */}
          <div className="mx-auto my-4 w-full max-w-sm space-y-4">
            {/* Segmented Pill Tabs: Login | Sign Up */}
            <div className="flex justify-center">
              <div className="inline-flex items-center gap-1 rounded-2xl bg-white/[0.05] p-1 ring-1 ring-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setTab("login");
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    tab === "login"
                      ? "bg-[#f5c518] text-[#09090d] shadow"
                      : "text-white/65 hover:text-white"
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{t.auth.loginTab}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("signup");
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    tab === "signup"
                      ? "bg-[#f5c518] text-[#09090d] shadow"
                      : "text-white/65 hover:text-white"
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{t.auth.signUpTab}</span>
                </button>
              </div>
            </div>

            {/* Archetype Ready Pill if coming from Quiz */}
            {archetype && (
              <div className="flex items-center justify-center gap-2 rounded-full bg-[#f5c518]/12 px-3.5 py-1.5 text-xs font-bold text-[#f5c518] ring-1 ring-[#f5c518]/30">
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {t.auth.dnaReadyBadge}: {lang === "es" ? archetype.nameEs : archetype.nameEn}
                </span>
              </div>
            )}

            {/* Heading */}
            <div className="text-center">
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {tab === "login" ? t.auth.welcomeTitle : t.auth.createTitle}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-white/60 sm:text-sm">
                {tab === "login" ? t.auth.loginSubtitle : t.auth.signUpSubtitle}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === "signup" && (
                <label className="block space-y-1.5 text-xs font-bold text-white/80">
                  <span>{t.auth.nameLabel}</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.auth.namePlaceholder}
                    className="w-full rounded-xl bg-[#0a0a10] px-3.5 py-3 text-sm text-white placeholder:text-white/35 ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-[#f5c518]"
                  />
                </label>
              )}

              <label className="block space-y-1.5 text-xs font-bold text-white/80">
                <span>{t.auth.emailLabel}</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="w-full rounded-xl bg-[#0a0a10] px-3.5 py-3 text-sm text-white placeholder:text-white/35 ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-[#f5c518]"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-bold text-white/80">
                <span>{t.auth.passwordLabel}</span>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="w-full rounded-xl bg-[#0a0a10] px-3.5 py-3 pr-10 text-sm text-white placeholder:text-white/35 ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-[#f5c518]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {error && (
                <div className="rounded-xl bg-red-500/15 px-3.5 py-2.5 text-xs font-semibold text-red-300 ring-1 ring-red-400/30">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#f5c518] py-3 text-sm font-extrabold text-[#09090d] shadow-[0_10px_28px_rgba(245,197,24,0.3)] transition hover:bg-[#ffcf2e] disabled:opacity-55"
              >
                {busy
                  ? t.auth.loading
                  : tab === "login"
                    ? t.auth.submitLogin
                    : t.auth.submitSignUp}
              </button>
            </form>

            {/* OR Divider */}
            <div className="flex items-center gap-3 text-[11px] font-bold text-white/35">
              <span className="h-px flex-1 bg-white/10" />
              <span>{t.auth.orDivider}</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>

            {/* Social / Guest Provider Buttons (Reference 1 outlined stack) */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-white/[0.04] py-3 text-sm font-bold text-white ring-1 ring-white/15 transition hover:bg-white/10 disabled:opacity-55"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                </svg>
                <span>{t.auth.googleButton}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleGuest}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-white/[0.04] py-3 text-sm font-bold text-white/85 ring-1 ring-white/12 transition hover:bg-white/10 hover:text-white disabled:opacity-55"
              >
                <UserRound className="h-4 w-4 text-[#f5c518]" />
                <span>{t.auth.guestButton}</span>
              </button>
            </div>
          </div>

          {/* Bottom Switch Link */}
          <p className="text-center text-xs text-white/55">
            {tab === "login" ? t.auth.noAccount : t.auth.hasAccount}{" "}
            <button
              type="button"
              onClick={() => {
                setTab(tab === "login" ? "signup" : "login");
                setError(null);
              }}
              className="font-bold text-[#f5c518] underline underline-offset-4 hover:text-[#ffcf2e]"
            >
              {tab === "login" ? t.auth.signUpTab : t.auth.loginTab}
            </button>
          </p>
        </div>

        {/* RIGHT COLUMN: Cinematic Backdrop + Frosted Glass Quote Card (Reference 1 signature) */}
        <div className="relative hidden min-h-[560px] overflow-hidden rounded-[24px] bg-[#09090f] lg:col-span-6 lg:flex lg:flex-col lg:justify-end">
          <img
            key={activeSlide.backdropUrl}
            src={activeSlide.backdropUrl}
            alt={activeSlide.author}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />

          {/* Top Brand Pill */}
          <div className="absolute left-6 top-6 flex items-center gap-2 rounded-full bg-black/55 px-3.5 py-2 backdrop-blur-md ring-1 ring-white/15">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d]">
              <Clapperboard className="h-3.5 w-3.5 stroke-[2.5]" />
            </div>
            <span className="text-xs font-extrabold tracking-tight text-white">
              SigmaIMDb · Personal Cinema
            </span>
          </div>

          {/* Bottom Frosted-Glass Quote Card with ← → arrows */}
          <div className="relative z-10 m-5 rounded-2xl border border-white/20 bg-black/45 p-6 backdrop-blur-xl shadow-2xl">
            <p className="text-base font-medium leading-relaxed text-white/95">
              {lang === "es" ? activeSlide.quoteEs : activeSlide.quoteEn}
            </p>

            <div className="mt-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-base font-extrabold text-white">{activeSlide.author}</p>
                <p className="mt-0.5 text-xs font-medium text-[#f5c518]">
                  {lang === "es" ? activeSlide.roleEs : activeSlide.roleEn}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSlideIndex((prev) => (prev - 1 + slides.length) % slides.length)
                  }
                  aria-label="Previous highlight"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition hover:bg-[#f5c518] hover:text-[#09090d]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIndex((prev) => (prev + 1) % slides.length)}
                  aria-label="Next highlight"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition hover:bg-[#f5c518] hover:text-[#09090d]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
