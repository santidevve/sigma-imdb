"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Dices,
  Info,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { STREAMING_PROVIDERS, UI_TEXT } from "@/lib/i18n";
import { MOODS } from "@/lib/personalization";
import type {
  CatalogItem,
  DecideResponse,
  LanguageCode,
  MoodId,
  UserProfile,
} from "@/lib/types";

interface TonightDeciderModalProps {
  profile: UserProfile;
  lang: LanguageCode;
  kidsMode: boolean;
  isInWatchlist: (item: CatalogItem) => boolean;
  onToggleWatchlist: (item: CatalogItem) => void;
  onWatchTrailer: (item: CatalogItem) => void;
  onOpenDetail: (item: CatalogItem) => void;
  onClose: () => void;
}

const QUICK_PROVIDERS = STREAMING_PROVIDERS.slice(0, 8);

export function TonightDeciderModal({
  profile,
  lang,
  kidsMode,
  isInWatchlist,
  onToggleWatchlist,
  onWatchTrailer,
  onOpenDetail,
  onClose,
}: TonightDeciderModalProps) {
  const t = UI_TEXT[lang];
  const [mood, setMood] = useState<MoodId>(profile.mood);
  const [maxRuntime, setMaxRuntime] = useState<number | null>(120);
  const [mediaType, setMediaType] = useState<"movie" | "tv" | "all">("movie");
  const [providerIds, setProviderIds] = useState<number[]>([]);
  const [excludeKeys, setExcludeKeys] = useState<string[]>([]);
  const [result, setResult] = useState<DecideResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const toggleProvider = (id: number) => {
    setProviderIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const runDecider = async (nextExcludes: string[]) => {
    setLoading(true);
    try {
      const favoriteGenreIds = Array.from(
        new Set(profile.favoriteTitles.flatMap((f) => f.genreIds ?? []))
      );
      const res = await fetch("/api/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mood,
          maxRuntime,
          mediaType,
          providerIds,
          traits: profile.traits,
          favoriteGenreIds,
          excludeKeys: nextExcludes,
          lang,
          kids: kidsMode,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as DecideResponse;
        setResult(data);
        if (data.pick) {
          const key = `${data.pick.mediaType}-${data.pick.id}`;
          setExcludeKeys(Array.from(new Set([...nextExcludes, key])));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const pick = result?.pick ?? null;
  const saved = pick ? isInWatchlist(pick) : false;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 px-3 py-6 backdrop-blur-md sm:px-6"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.decider.title}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-[#101019] shadow-[0_28px_90px_rgba(0,0,0,0.9)] ring-1 ring-[#f5c518]/30"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.modal.close}
          className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-[#f5c518] hover:text-[#09090d]"
        >
          <X className="h-4 w-4" />
        </button>

        {!result ? (
          <div className="space-y-6 p-6 sm:p-8">
            <div>
              <span className="imdb-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] uppercase">
                <Dices className="h-3.5 w-3.5" />
                <span>{t.decider.badge}</span>
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {t.decider.title}
              </h2>
              <p className="mt-1 text-sm text-white/65">{t.decider.subtitle}</p>
            </div>

            {/* 1. Mood */}
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                {t.decider.moodLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                {MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMood(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                      mood === m.id
                        ? "bg-[#f5c518] text-[#09090d] shadow-md shadow-[#f5c518]/30"
                        : "bg-white/6 text-white/80 ring-1 ring-white/10 hover:bg-white/12"
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{lang === "es" ? m.labelEs : m.labelEn}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Time available & 3. Format */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white/60">
                  <Clock className="h-3.5 w-3.5 text-[#f5c518]" />
                  <span>{t.decider.timeLabel}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: 100, label: t.decider.under100 },
                    { value: 120, label: t.decider.under120 },
                    { value: 150, label: t.decider.under150 },
                    { value: null, label: t.decider.anyTime },
                  ].map((opt) => (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => setMaxRuntime(opt.value)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                        maxRuntime === opt.value
                          ? "bg-[#f5c518] text-[#09090d]"
                          : "bg-white/6 text-white/75 ring-1 ring-white/10 hover:bg-white/12"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                  {t.decider.formatLabel}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["movie", t.decider.moviesOnly],
                      ["tv", t.decider.tvOnly],
                      ["all", t.decider.anyFormat],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setMediaType(val)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        mediaType === val
                          ? "bg-[#f5c518] text-[#09090d]"
                          : "bg-white/6 text-white/75 ring-1 ring-white/10 hover:bg-white/12"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. Platforms */}
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                {t.decider.platformsLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_PROVIDERS.map((p) => {
                  const active = providerIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProvider(p.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-[#f5c518] text-[#09090d] shadow"
                          : "bg-white/6 text-white/75 ring-1 ring-white/10 hover:bg-white/12"
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => runDecider([])}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#f5c518] py-3.5 text-sm font-extrabold text-[#09090d] shadow-[0_12px_32px_rgba(245,197,24,0.38)] transition hover:bg-[#ffcf2e] disabled:opacity-55"
            >
              <Sparkles className="h-4 w-4" />
              <span>{loading ? t.decider.finding : t.decider.findPick}</span>
            </button>
          </div>
        ) : (
          <div>
            {pick ? (
              <>
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
                  <img
                    src={pick.backdropUrl}
                    alt={pick.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101019] via-[#101019]/40 to-black/30" />

                  <div className="absolute left-5 top-5 flex flex-wrap items-center gap-2">
                    <span className="imdb-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] uppercase shadow-lg">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t.decider.winnerBadge}</span>
                    </span>
                    {pick.matchScore && (
                      <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-extrabold text-emerald-300 ring-1 ring-emerald-400/40 backdrop-blur-md">
                        {pick.matchScore}% Match
                      </span>
                    )}
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <div className="mb-1.5 flex items-center gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 rounded bg-black/70 px-2 py-0.5 text-[#f5c518]">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {pick.rating.toFixed(1)}
                      </span>
                      <span className="rounded bg-white/15 px-2 py-0.5 text-white">
                        {pick.releaseYear}
                      </span>
                      <span className="rounded bg-[#f5c518]/20 px-2 py-0.5 uppercase text-[#f5c518]">
                        {pick.mediaType === "tv" ? t.hero.tv : t.hero.movie}
                      </span>
                    </div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                      {pick.title}
                    </h2>
                  </div>
                </div>

                <div className="space-y-5 p-6">
                  <div className="rounded-2xl bg-[#f5c518]/10 px-4 py-3 text-xs font-semibold text-[#f5c518] ring-1 ring-[#f5c518]/25">
                    {result.reason}
                  </div>

                  <p className="line-clamp-3 text-sm leading-relaxed text-white/80">
                    {pick.overview}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onWatchTrailer(pick);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#f5c518] px-5 py-3 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>{t.decider.watchTrailer}</span>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => runDecider(excludeKeys)}
                      className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/15 transition hover:bg-white/18 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                      <span>{t.decider.giveMeAnother}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(pick)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                          saved
                            ? "bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/35"
                            : "bg-white/8 text-white/85 hover:bg-white/15"
                        }`}
                      >
                        {saved ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        <span>{saved ? t.hero.inList : t.hero.addToList}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDetail(pick);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-xs font-bold text-white/85 hover:bg-white/15"
                      >
                        <Info className="h-3.5 w-3.5" />
                        <span>{t.hero.moreInfo}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setResult(null);
                        setExcludeKeys([]);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-white/60 hover:text-[#f5c518]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>{t.decider.changeFilters}</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-4 p-10 text-center">
                <p className="text-sm font-semibold text-white/80">{result.reason}</p>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setExcludeKeys([]);
                  }}
                  className="rounded-full bg-[#f5c518] px-6 py-2.5 text-sm font-extrabold text-[#09090d]"
                >
                  {t.decider.changeFilters}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
