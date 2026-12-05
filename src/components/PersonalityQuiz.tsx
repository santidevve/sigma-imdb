"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clapperboard,
  Flame,
  Globe,
  Heart,
  Pencil,
  Search,
  Sparkles,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import {
  MOODS,
  PERSONALITY_TRAITS,
  computeArchetype,
  getMoodById,
} from "@/lib/personalization";
import type {
  CatalogItem,
  FavoriteTitleSeed,
  HomeCatalogResponse,
  LanguageCode,
  MoodId,
  PersonalityTraitId,
  SearchResponse,
} from "@/lib/types";

export interface QuizDraft {
  mood: MoodId;
  traits: PersonalityTraitId[];
  favoriteTitles: FavoriteTitleSeed[];
}

interface PersonalityQuizProps {
  mode: "onboarding" | "edit";
  initialDraft?: Partial<QuizDraft>;
  initialStep?: "overview" | 1 | 2 | 3 | 4;
  lang: LanguageCode;
  onToggleLang: () => void;
  onComplete: (draft: QuizDraft) => void;
  onGoToLogin?: () => void;
  onCancel?: () => void;
}

function CircularProgressMedallion({ percent }: { percent: number }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-[#14141f] shadow-[0_12px_36px_rgba(0,0,0,0.65)] ring-4 ring-[#0b0b12]">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 92 92" aria-hidden="true">
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="6.5"
        />
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke="#f5c518"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-baseline justify-center pt-[38px]">
        <span className="text-2xl font-extrabold tracking-tight text-white">{clamped}</span>
        <span className="ml-0.5 text-xs font-bold text-white/55">%</span>
      </div>
    </div>
  );
}

function toFavoriteSeed(item: CatalogItem): FavoriteTitleSeed {
  return {
    id: item.id,
    mediaType: item.mediaType,
    title: item.title,
    posterUrl: item.posterUrl,
    releaseYear: item.releaseYear,
    rating: item.rating,
    genreIds: item.genreIds,
  };
}

export function PersonalityQuiz({
  mode,
  initialDraft,
  initialStep = 1,
  lang,
  onToggleLang,
  onComplete,
  onGoToLogin,
  onCancel,
}: PersonalityQuizProps) {
  const t = UI_TEXT[lang];
  const [step, setStep] = useState<"overview" | 1 | 2 | 3 | 4>(initialStep);
  const [mood, setMood] = useState<MoodId>(initialDraft?.mood ?? "mindbender");
  const [moodTouched, setMoodTouched] = useState<boolean>(Boolean(initialDraft?.mood));
  const [traits, setTraits] = useState<PersonalityTraitId[]>(initialDraft?.traits ?? []);
  const [favorites, setFavorites] = useState<FavoriteTitleSeed[]>(
    initialDraft?.favoriteTitles ?? []
  );

  // Catalog suggestions & search for Step 3
  const [suggestedTitles, setSuggestedTitles] = useState<CatalogItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CatalogItem[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/home?lang=${lang}&kids=false`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HomeCatalogResponse | null) => {
        if (!data) return;
        const pool: CatalogItem[] = [];
        const seen = new Set<string>();
        for (const item of [
          ...data.hero,
          ...(data.rows.find((r) => r.id === "top-rated")?.items ?? []),
          ...(data.rows.find((r) => r.id === "trending")?.items ?? []),
          ...(data.rows.find((r) => r.id === "popular-tv")?.items ?? []),
        ]) {
          const key = `${item.mediaType}-${item.id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          pool.push(item);
        }
        setSuggestedTitles(pool.slice(0, 18));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [lang]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(q)}&filter=all&lang=${lang}&kids=false`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as SearchResponse;
          setSearchResults(data.results.slice(0, 12));
        }
      } catch {
        // Ignore abort
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, lang]);

  const part1Done = moodTouched || step !== 1;
  const part2Done = traits.length > 0;
  const part3Done = favorites.length >= 2;
  const part4Done = step === 4 || (mode === "edit" && part1Done && part2Done && part3Done);

  const completedCount = [part1Done, part2Done, part3Done, part4Done].filter(Boolean).length;
  const progressPercent =
    step === 4 ? 100 : Math.max(25, Math.min(100, completedCount * 25));

  const archetype = computeArchetype({ mood, traits });
  const activeMoodDef = getMoodById(mood);

  const toggleTrait = (id: PersonalityTraitId) => {
    setTraits((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const toggleFavorite = (item: CatalogItem | FavoriteTitleSeed) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === item.id && f.mediaType === item.mediaType);
      if (exists) {
        return prev.filter((f) => !(f.id === item.id && f.mediaType === item.mediaType));
      }
      if (prev.length >= 6) return prev;
      const seed: FavoriteTitleSeed =
        "overview" in item ? toFavoriteSeed(item) : item;
      return [...prev, seed];
    });
  };

  const handleBack = () => {
    if (step === "overview") {
      if (onCancel) onCancel();
      return;
    }
    if (step === 1) {
      if (mode === "edit") setStep("overview");
      else if (onCancel) onCancel();
      return;
    }
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
    else if (step === 4) setStep(3);
  };

  const displayedPool = searchQuery.trim().length > 0 ? searchResults : suggestedTitles;

  const partsMeta = [
    {
      num: 1 as const,
      title: t.quiz.parts.moodTitle,
      summary: lang === "es" ? activeMoodDef.labelEs : activeMoodDef.labelEn,
      done: part1Done,
      icon: <Flame className="h-5 w-5" />,
    },
    {
      num: 2 as const,
      title: t.quiz.parts.traitsTitle,
      summary:
        traits.length > 0
          ? `${traits.length} ${t.quiz.parts.favoritesSelected}`
          : t.quiz.parts.traitsHint,
      done: part2Done,
      icon: <Sparkles className="h-5 w-5" />,
    },
    {
      num: 3 as const,
      title: t.quiz.parts.favoritesTitle,
      summary:
        favorites.length > 0
          ? `${favorites.length} ${t.quiz.parts.favoritesSelected}`
          : t.quiz.parts.favoritesHint,
      done: part3Done,
      icon: <Heart className="h-5 w-5" />,
    },
    {
      num: 4 as const,
      title: t.quiz.parts.archetypeTitle,
      summary: lang === "es" ? archetype.nameEs : archetype.nameEn,
      done: part4Done,
      icon: <UserCheck className="h-5 w-5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#06060a] text-white">
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-0 sm:px-6 sm:py-8">
        <div className="flex flex-1 flex-col overflow-hidden bg-[#0b0b12] shadow-[0_30px_100px_rgba(0,0,0,0.85)] sm:rounded-[34px] sm:ring-1 sm:ring-white/10">
          {/* Dark Atmospheric Header (Reference 2 aesthetic) */}
          <div className="relative bg-gradient-to-b from-[#17150d] via-[#0f0f17] to-[#0b0b12] px-5 pt-6 pb-28 sm:px-8">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_80%_at_50%_0%,rgba(245,197,24,0.16),transparent_70%)]" />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleBack}
                disabled={mode === "onboarding" && step === 1 && !onCancel}
                aria-label={t.quiz.back}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/8 text-white ring-1 ring-white/15 transition hover:bg-white/15 disabled:opacity-30"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div className="text-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-white/55">
                  {t.quiz.profileLabel} · SigmaIMDb
                </p>
                <h1 className="mt-0.5 text-lg font-extrabold tracking-tight text-white sm:text-xl">
                  {t.quiz.questionnaireTitle}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="flex h-9 items-center gap-1 rounded-full bg-white/8 px-3 text-xs font-extrabold text-white/85 ring-1 ring-white/12 transition hover:bg-[#f5c518] hover:text-[#09090d]"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{lang.toUpperCase()}</span>
                </button>
              </div>
            </div>

            {/* Returning user shortcut during onboarding */}
            {mode === "onboarding" && onGoToLogin && (
              <div className="relative z-10 mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="rounded-full bg-white/8 px-4 py-1.5 text-xs font-bold text-[#f5c518] ring-1 ring-[#f5c518]/30 transition hover:bg-[#f5c518] hover:text-[#09090d]"
                >
                  {t.quiz.alreadyHaveAccount}
                </button>
              </div>
            )}
          </div>

          {/* Elevated Curved Sheet with Centered Circular Progress Ring Medallion */}
          <div className="relative -mt-10 flex-1 rounded-t-[34px] bg-[#12121b] px-5 pt-18 pb-8 ring-1 ring-white/8 sm:px-8">
            {/* Circular Progress Medallion overlapping the seam */}
            <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
              <CircularProgressMedallion percent={progressPercent} />
            </div>

            {/* Compact Step Pills to switch directly or view Overview */}
            <div className="mb-6 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setStep("overview")}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  step === "overview"
                    ? "bg-[#f5c518] text-[#09090d]"
                    : "bg-white/6 text-white/60 hover:bg-white/12 hover:text-white"
                }`}
              >
                {t.quiz.questionnaireTitle}
              </button>
              {([1, 2, 3, 4] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStep(n)}
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold transition ${
                    step === n
                      ? "bg-[#f5c518] text-[#09090d] shadow-[0_0_14px_rgba(245,197,24,0.45)]"
                      : "bg-white/8 text-white/65 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            {/* OVERVIEW VIEW (Exact Reference 2 Vertical Connected Stepper) */}
            {step === "overview" && (
              <div className="mx-auto max-w-lg space-y-6 py-2">
                <div className="relative space-y-1">
                  {partsMeta.map((part, idx) => (
                    <div key={part.num} className="relative flex items-center gap-4 py-3.5">
                      {/* Vertical connecting line */}
                      {idx < partsMeta.length - 1 && (
                        <span
                          className={`absolute left-[23px] top-[56px] h-[56px] w-[2px] ${
                            part.done ? "bg-[#f5c518]" : "bg-white/12"
                          }`}
                        />
                      )}

                      {/* Circle Icon + Check Badge */}
                      <div
                        className={`relative z-10 flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full ring-2 transition ${
                          part.done
                            ? "bg-[#f5c518]/15 text-[#f5c518] ring-[#f5c518]"
                            : "bg-white/6 text-white/60 ring-white/12"
                        }`}
                      >
                        {part.icon}
                        {part.done && (
                          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] ring-2 ring-[#12121b]">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </div>

                      {/* Row Button */}
                      <button
                        type="button"
                        onClick={() => setStep(part.num)}
                        className="group flex flex-1 items-center justify-between gap-3 rounded-2xl px-3 py-2 text-left transition hover:bg-white/[0.05]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white/45">
                            {t.quiz.partLabel} {part.num}
                          </p>
                          <p className="truncate text-base font-extrabold text-white group-hover:text-[#f5c518] transition-colors">
                            {part.title}
                          </p>
                          <p className="truncate text-xs text-white/55">{part.summary}</p>
                        </div>
                        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-white/50 transition group-hover:bg-white/10 group-hover:text-[#f5c518]">
                          {part.done ? (
                            <Pencil className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-5 w-5" />
                          )}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onComplete({
                      mood,
                      traits: traits.length > 0 ? traits : ["masterpieces"],
                      favoriteTitles: favorites,
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#f5c518] px-6 py-3.5 text-sm font-extrabold text-[#09090d] shadow-[0_10px_30px_rgba(245,197,24,0.35)] transition hover:bg-[#ffcf2e]"
                >
                  <span>
                    {mode === "onboarding" ? t.quiz.finishAndLogin : t.quiz.saveChanges}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* PART 1: CURRENT MOOD */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="text-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#f5c518]">
                    {t.quiz.partLabel} 1 · {t.quiz.parts.moodTitle}
                  </span>
                  <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                    {t.quiz.parts.moodQuestion}
                  </h2>
                  <p className="mt-1 text-sm text-white/60">{t.quiz.parts.moodHint}</p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {MOODS.map((m) => {
                    const selected = mood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMood(m.id);
                          setMoodTouched(true);
                        }}
                        className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-left transition-all ${
                          m.bgGradient
                        } ${
                          selected
                            ? "bg-[#191926] ring-2 ring-[#f5c518] shadow-[0_10px_30px_-8px_rgba(245,197,24,0.35)]"
                            : "bg-white/[0.03] ring-1 ring-white/10 hover:ring-white/25"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-2xl">{m.emoji}</span>
                          {selected && (
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d]">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <p className="mt-2.5 text-base font-extrabold text-white">
                          {lang === "es" ? m.labelEs : m.labelEn}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-white/65">
                          {lang === "es" ? m.subtitleEs : m.subtitleEn}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMoodTouched(true);
                      setStep(2);
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-7 py-3 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
                  >
                    <span>{t.quiz.continue}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* PART 2: CINEPHILE PERSONALITY TRAITS */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="text-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#f5c518]">
                    {t.quiz.partLabel} 2 · {t.quiz.parts.traitsTitle}
                  </span>
                  <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                    {t.quiz.parts.traitsQuestion}
                  </h2>
                  <p className="mt-1 text-sm text-white/60">
                    {t.quiz.parts.traitsHint} ({traits.length}/3)
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {PERSONALITY_TRAITS.map((tr) => {
                    const selected = traits.includes(tr.id);
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => toggleTrait(tr.id)}
                        className={`flex items-start gap-3 rounded-2xl p-4 text-left transition ${
                          selected
                            ? "bg-[#f5c518]/15 ring-2 ring-[#f5c518]"
                            : "bg-white/[0.04] ring-1 ring-white/10 hover:bg-white/[0.08]"
                        }`}
                      >
                        <span className="text-xl">{tr.emoji}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-extrabold text-white">
                              {lang === "es" ? tr.labelEs : tr.labelEn}
                            </p>
                            {selected && (
                              <Check className="h-4 w-4 flex-shrink-0 text-[#f5c518]" />
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-white/60">
                            {lang === "es" ? tr.descEs : tr.descEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-full bg-white/8 px-5 py-2.5 text-xs font-bold text-white/80 hover:bg-white/15"
                  >
                    {t.quiz.back}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-7 py-3 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
                  >
                    <span>{t.quiz.continue}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* PART 3: FAVORITE MOVIES / SERIES PICKER */}
            {step === 3 && (
              <div className="space-y-5">
                <div className="text-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#f5c518]">
                    {t.quiz.partLabel} 3 · {t.quiz.parts.favoritesTitle}
                  </span>
                  <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                    {t.quiz.parts.favoritesQuestion}
                  </h2>
                  <p className="mt-1 text-sm text-white/60">
                    {t.quiz.parts.favoritesHint} ({favorites.length}/6)
                  </p>
                </div>

                {/* Selected Favorites Pills */}
                {favorites.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {favorites.map((fav) => (
                      <span
                        key={`${fav.mediaType}-${fav.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#f5c518]/18 px-3 py-1 text-xs font-bold text-[#f5c518] ring-1 ring-[#f5c518]/45"
                      >
                        <span className="max-w-[160px] truncate">{fav.title}</span>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(fav)}
                          className="rounded-full p-0.5 hover:bg-[#f5c518] hover:text-[#09090d]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Search Input */}
                <div className="flex items-center rounded-2xl bg-[#0b0b12] px-4 py-2.5 ring-1 ring-white/12 focus-within:ring-[#f5c518]">
                  <Search className="mr-2.5 h-4 w-4 text-white/50" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.quiz.parts.favoritesSearch}
                    className="w-full bg-transparent text-sm text-white placeholder:text-white/45 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="text-white/50 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Poster Picker Grid */}
                {searching ? (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="aspect-[2/3] animate-pulse rounded-xl bg-white/8"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid max-h-[340px] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-6">
                    {displayedPool.map((item) => {
                      const picked = favorites.some(
                        (f) => f.id === item.id && f.mediaType === item.mediaType
                      );
                      return (
                        <button
                          key={`${item.mediaType}-${item.id}`}
                          type="button"
                          onClick={() => toggleFavorite(item)}
                          className={`group relative overflow-hidden rounded-xl bg-[#181824] text-left transition ${
                            picked
                              ? "ring-2 ring-[#f5c518] shadow-[0_0_20px_rgba(245,197,24,0.35)]"
                              : "ring-1 ring-white/10 hover:ring-white/35"
                          }`}
                        >
                          <div className="relative aspect-[2/3] w-full">
                            <img
                              src={item.posterUrl}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                            {picked && (
                              <div className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] shadow">
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              </div>
                            )}
                            <div className="absolute inset-x-0 bottom-0 p-1.5">
                              <p className="line-clamp-2 text-[10px] font-bold leading-tight text-white">
                                {item.title}
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="rounded-full bg-white/8 px-5 py-2.5 text-xs font-bold text-white/80 hover:bg-white/15"
                  >
                    {t.quiz.back}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-7 py-3 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
                  >
                    <span>{t.quiz.continue}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* PART 4: ARCHETYPE REVEAL */}
            {step === 4 && (
              <div className="mx-auto max-w-xl space-y-6">
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#231d0c] via-[#151520] to-[#0b0b12] p-6 ring-1 ring-[#f5c518]/45 shadow-[0_20px_60px_rgba(245,197,24,0.15)] sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="imdb-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] uppercase">
                      <Clapperboard className="h-3.5 w-3.5" />
                      <span>{archetype.badge}</span>
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/85">
                      {activeMoodDef.emoji}{" "}
                      {lang === "es" ? activeMoodDef.labelEs : activeMoodDef.labelEn}
                    </span>
                  </div>

                  <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#f5c518]">
                    {t.quiz.parts.archetypeReveal}
                  </p>
                  <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                    {lang === "es" ? archetype.nameEs : archetype.nameEn}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-white/80">
                    “{lang === "es" ? archetype.quoteEs : archetype.quoteEn}”
                  </p>

                  {favorites.length > 0 && (
                    <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
                      {favorites.map((fav) => (
                        <div
                          key={`${fav.mediaType}-${fav.id}`}
                          className="flex flex-shrink-0 items-center gap-2 rounded-xl bg-black/45 p-1.5 pr-3 ring-1 ring-white/10"
                        >
                          <img
                            src={fav.posterUrl}
                            alt={fav.title}
                            className="h-10 w-7 rounded-md object-cover"
                          />
                          <div className="min-w-0">
                            <p className="max-w-[110px] truncate text-[11px] font-bold text-white">
                              {fav.title}
                            </p>
                            <p className="flex items-center gap-0.5 text-[10px] text-[#f5c518]">
                              <Star className="h-2.5 w-2.5 fill-current" />
                              {fav.rating.toFixed(1)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {mode === "onboarding" && (
                  <p className="text-center text-xs leading-relaxed text-white/60">
                    {t.quiz.parts.archetypeNextHint}
                  </p>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setStep("overview")}
                    className="rounded-full bg-white/8 px-5 py-3 text-xs font-bold text-white/80 hover:bg-white/15"
                  >
                    {t.quiz.back}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onComplete({
                        mood,
                        traits: traits.length > 0 ? traits : ["masterpieces"],
                        favoriteTitles: favorites,
                      })
                    }
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#f5c518] px-7 py-3.5 text-sm font-extrabold text-[#09090d] shadow-[0_12px_32px_rgba(245,197,24,0.4)] transition hover:bg-[#ffcf2e]"
                  >
                    <span>
                      {mode === "onboarding" ? t.quiz.finishAndLogin : t.quiz.saveChanges}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
