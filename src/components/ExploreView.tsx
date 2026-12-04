"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import {
  ORIGINAL_LANGUAGES,
  SORT_LABELS,
  STREAMING_PROVIDERS,
  UI_TEXT,
  getGenresForType,
} from "@/lib/i18n";
import type {
  CatalogItem,
  DiscoverResponse,
  LanguageCode,
  MediaType,
  SortOption,
} from "@/lib/types";
import { MediaCard } from "./MediaCard";

interface ExploreViewProps {
  type: MediaType;
  lang: LanguageCode;
  kidsMode: boolean;
  providerId: number | null;
  onClearProvider: () => void;
  isInWatchlist: (item: CatalogItem) => boolean;
  onSelect: (item: CatalogItem) => void;
  onPlayTrailer?: (item: CatalogItem) => void;
  onToggleWatchlist: (item: CatalogItem) => void;
}

const DECADES = ["2020", "2010", "2000", "1990", "1980", "1970"];
const RATINGS = [9, 8.5, 8, 7.5, 7, 6];

export function ExploreView({
  type,
  lang,
  kidsMode,
  providerId,
  onClearProvider,
  isInWatchlist,
  onSelect,
  onPlayTrailer,
  onToggleWatchlist,
}: ExploreViewProps) {
  const t = UI_TEXT[lang];
  const genres = getGenresForType(type, lang);
  const sortLabels = SORT_LABELS[lang];
  const languages = ORIGINAL_LANGUAGES[lang];

  const [inlineQuery, setInlineQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("popularity.desc");
  const [genre, setGenre] = useState<number | null>(null);
  const [decade, setDecade] = useState<string>("");
  const [year, setYear] = useState<string>("");
  const [minRating, setMinRating] = useState<string>("");
  const [originalLanguage, setOriginalLanguage] = useState<string>("");
  const [maxRuntime, setMaxRuntime] = useState<string>("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setPage(1);
      try {
        const params = new URLSearchParams({
          type,
          lang,
          kids: String(kidsMode),
          sortBy,
          page: "1",
        });
        if (inlineQuery.trim()) params.set("query", inlineQuery.trim());
        if (genre) params.set("genre", String(genre));
        if (year) params.set("year", year);
        else if (decade) params.set("decade", decade);
        if (minRating) params.set("minRating", minRating);
        if (originalLanguage) params.set("originalLanguage", originalLanguage);
        if (maxRuntime) params.set("maxRuntime", maxRuntime);
        if (providerId) params.set("providerId", String(providerId));

        const res = await fetch(`/api/discover?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as DiscoverResponse;
          setItems(data.results);
          setTotalPages(data.totalPages);
          setTotalResults(data.totalResults);
        }
      } catch {
        // Ignore aborted fetch
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    type,
    lang,
    kidsMode,
    inlineQuery,
    sortBy,
    genre,
    decade,
    year,
    minRating,
    originalLanguage,
    maxRuntime,
    providerId,
  ]);

  const handleLoadMore = async () => {
    if (loadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        type,
        lang,
        kids: String(kidsMode),
        sortBy,
        page: String(nextPage),
      });
      if (inlineQuery.trim()) params.set("query", inlineQuery.trim());
      if (genre) params.set("genre", String(genre));
      if (year) params.set("year", year);
      else if (decade) params.set("decade", decade);
      if (minRating) params.set("minRating", minRating);
      if (originalLanguage) params.set("originalLanguage", originalLanguage);
      if (maxRuntime) params.set("maxRuntime", maxRuntime);
      if (providerId) params.set("providerId", String(providerId));

      const res = await fetch(`/api/discover?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as DiscoverResponse;
        setItems((prev) => {
          const seen = new Set(prev.map((i) => `${i.mediaType}-${i.id}`));
          const unique = data.results.filter((i) => !seen.has(`${i.mediaType}-${i.id}`));
          return [...prev, ...unique];
        });
        setPage(nextPage);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const resetAll = () => {
    setInlineQuery("");
    setSortBy("popularity.desc");
    setGenre(null);
    setDecade("");
    setYear("");
    setMinRating("");
    setOriginalLanguage("");
    setMaxRuntime("");
    onClearProvider();
  };

  const activeFilterCount = [
    genre,
    decade,
    year,
    minRating,
    originalLanguage,
    maxRuntime,
    providerId,
  ].filter(Boolean).length;

  const activeProvider = providerId
    ? STREAMING_PROVIDERS.find((p) => p.id === providerId)
    : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-28 pb-16 sm:px-8 lg:px-12">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <span className="h-7 w-1.5 rounded-full bg-[#f5c518]" />
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {type === "movie" ? t.explore.moviesTitle : t.explore.tvTitle}
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-white/60">
            {totalResults.toLocaleString()} {t.explore.itemsLabel} · {sortLabels[sortBy]}
          </p>
        </div>

        {/* Inline Search, Sort, Filters Drawer Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-full bg-white/8 px-3.5 py-2 ring-1 ring-white/10 focus-within:ring-[#f5c518]/75">
            <Search className="mr-2 h-4 w-4 text-white/50" />
            <input
              type="text"
              value={inlineQuery}
              onChange={(e) => setInlineQuery(e.target.value)}
              placeholder={t.explore.inlineSearch}
              className="w-40 bg-transparent text-sm text-white placeholder:text-white/45 focus:outline-none sm:w-48"
            />
            {inlineQuery && (
              <button
                type="button"
                onClick={() => setInlineQuery("")}
                className="ml-1 text-white/50 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-full bg-[#14141f] px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/12 focus:outline-none focus:ring-[#f5c518]"
          >
            {(Object.keys(sortLabels) as SortOption[]).map((key) => (
              <option key={key} value={key} className="bg-[#12121b] text-white">
                {sortLabels[key]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${
              drawerOpen || activeFilterCount > 0
                ? "bg-[#f5c518] text-[#09090d]"
                : "bg-white/8 text-white ring-1 ring-white/12 hover:bg-white/15"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{t.explore.filters}</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-black/20 px-1.5 py-0.2 text-xs font-extrabold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Active Platform Chip */}
      {activeProvider && (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#f5c518]/15 px-3.5 py-1.5 text-xs font-bold text-[#f5c518] ring-1 ring-[#f5c518]/40">
            <span>
              {t.explore.activePlatform} {activeProvider.name}
            </span>
            <button
              type="button"
              onClick={onClearProvider}
              className="rounded-full bg-[#f5c518]/20 p-0.5 hover:bg-[#f5c518] hover:text-[#09090d]"
              title={t.explore.clearPlatform}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        </div>
      )}

      {/* Quick Genre Chips */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setGenre(null)}
          className={`flex-shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            genre === null
              ? "bg-[#f5c518] text-[#09090d]"
              : "bg-white/6 text-white/75 ring-1 ring-white/10 hover:bg-white/12 hover:text-white"
          }`}
        >
          {t.explore.allGenres}
        </button>
        {genres.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGenre(genre === g.id ? null : g.id)}
            className={`flex-shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              genre === g.id
                ? "bg-[#f5c518] text-[#09090d]"
                : "bg-white/6 text-white/75 ring-1 ring-white/10 hover:bg-white/12 hover:text-white"
            }`}
          >
            {g.name}
          </button>
        ))}
      </div>

      {/* Expandable Advanced Filters Drawer */}
      {drawerOpen && (
        <div className="glass-panel rounded-2xl p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            <label className="space-y-1.5 text-xs font-semibold text-white/70">
              <span>{t.explore.genre}</span>
              <select
                value={genre ?? ""}
                onChange={(e) => setGenre(e.target.value ? Number(e.target.value) : null)}
                className="w-full rounded-xl bg-[#0e0e16] px-3 py-2 text-sm text-white ring-1 ring-white/12 focus:outline-none focus:ring-[#f5c518]"
              >
                <option value="">{t.explore.allGenres}</option>
                {genres.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-white/70">
              <span>{t.explore.decade}</span>
              <select
                value={decade}
                onChange={(e) => {
                  setDecade(e.target.value);
                  if (e.target.value) setYear("");
                }}
                className="w-full rounded-xl bg-[#0e0e16] px-3 py-2 text-sm text-white ring-1 ring-white/12 focus:outline-none focus:ring-[#f5c518]"
              >
                <option value="">{t.explore.allDecades}</option>
                {DECADES.map((d) => (
                  <option key={d} value={d}>
                    {d}s
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-white/70">
              <span>{t.explore.year}</span>
              <input
                type="number"
                min={1920}
                max={2027}
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  if (e.target.value) setDecade("");
                }}
                placeholder={t.explore.anyYear}
                className="w-full rounded-xl bg-[#0e0e16] px-3 py-2 text-sm text-white placeholder:text-white/35 ring-1 ring-white/12 focus:outline-none focus:ring-[#f5c518]"
              />
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-white/70">
              <span>{t.explore.minRating}</span>
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="w-full rounded-xl bg-[#0e0e16] px-3 py-2 text-sm text-white ring-1 ring-white/12 focus:outline-none focus:ring-[#f5c518]"
              >
                <option value="">{t.explore.anyRating}</option>
                {RATINGS.map((r) => (
                  <option key={r} value={String(r)}>
                    ★ {r}+
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-white/70">
              <span>{t.explore.language}</span>
              <select
                value={originalLanguage}
                onChange={(e) => setOriginalLanguage(e.target.value)}
                className="w-full rounded-xl bg-[#0e0e16] px-3 py-2 text-sm text-white ring-1 ring-white/12 focus:outline-none focus:ring-[#f5c518]"
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-semibold text-white/70">
              <span>{t.explore.runtime}</span>
              <select
                value={maxRuntime}
                onChange={(e) => setMaxRuntime(e.target.value)}
                className="w-full rounded-xl bg-[#0e0e16] px-3 py-2 text-sm text-white ring-1 ring-white/12 focus:outline-none focus:ring-[#f5c518]"
              >
                <option value="">{t.explore.anyRuntime}</option>
                <option value="90">{t.explore.under90}</option>
                <option value="120">{t.explore.under120}</option>
                <option value="150">{t.explore.under150}</option>
              </select>
            </label>
          </div>

          <div className="mt-4 flex justify-end border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-1.5 text-xs font-bold text-white/80 transition hover:bg-[#f5c518] hover:text-[#09090d]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.explore.resetAll}</span>
            </button>
          </div>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[2/3] animate-pulse rounded-2xl bg-white/6 ring-1 ring-white/8"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center rounded-3xl py-20 text-center">
          <p className="text-base font-semibold text-white/75">{t.explore.noMatches}</p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-5 py-2.5 text-sm font-extrabold text-[#09090d]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{t.explore.resetAll}</span>
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {items.map((item) => (
              <MediaCard
                key={`${item.mediaType}-${item.id}`}
                item={item}
                lang={lang}
                inWatchlist={isInWatchlist(item)}
                onSelect={onSelect}
                onPlayTrailer={onPlayTrailer}
                onToggleWatchlist={onToggleWatchlist}
                compact
              />
            ))}
          </div>

          {page < totalPages && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="rounded-full bg-[#f5c518] px-7 py-3 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/25 transition hover:bg-[#ffcf2e] disabled:opacity-50"
              >
                {loadingMore ? t.explore.loadingMore : t.explore.loadMore}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
