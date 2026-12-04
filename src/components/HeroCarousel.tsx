"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  Play,
  Plus,
  Star,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { CatalogItem, LanguageCode } from "@/lib/types";

interface HeroCarouselProps {
  items: CatalogItem[];
  lang: LanguageCode;
  isInWatchlist: (item: CatalogItem) => boolean;
  onWatchTrailer: (item: CatalogItem) => void;
  onMoreInfo: (item: CatalogItem) => void;
  onToggleWatchlist: (item: CatalogItem) => void;
}

export function HeroCarousel({
  items,
  lang,
  isInWatchlist,
  onWatchTrailer,
  onMoreInfo,
  onToggleWatchlist,
}: HeroCarouselProps) {
  const t = UI_TEXT[lang];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = items.length > 0 ? index % items.length : 0;

  useEffect(() => {
    if (items.length <= 1 || paused) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 7000);
    return () => clearInterval(id);
  }, [items.length, paused]);

  if (items.length === 0) {
    return (
      <div className="h-[520px] w-full animate-pulse bg-[#11111a]" />
    );
  }

  const current = items[safeIndex];
  const saved = isInWatchlist(current);
  const typeLabel = current.mediaType === "tv" ? t.hero.tv : t.hero.movie;

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative flex min-h-[560px] w-full items-end overflow-hidden pt-28 pb-12 sm:min-h-[640px] sm:pb-16"
    >
      {/* Backdrop Artwork */}
      <div className="absolute inset-0">
        <img
          key={`${current.mediaType}-${current.id}`}
          src={current.backdropUrl}
          alt={current.title}
          className="h-full w-full object-cover object-center transition-opacity duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07070b] via-[#07070b]/75 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07070b] via-[#07070b]/35 to-[#07070b]/45" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl items-end justify-between gap-8 px-4 sm:px-8 lg:px-12">
        <div className="max-w-2xl space-y-4 sm:space-y-5">
          {/* Badges Row */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
            <span className="imdb-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs shadow-lg shadow-[#f5c518]/25">
              <span>IMDb</span>
              <Star className="h-3.5 w-3.5 fill-[#09090d] text-[#09090d]" />
              <span>{current.rating.toFixed(1)}</span>
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-white/90 backdrop-blur-md ring-1 ring-white/15">
              {current.releaseYear}
            </span>
            <span className="rounded-full bg-[#f5c518]/15 px-3 py-1 uppercase tracking-wider text-[#f5c518] ring-1 ring-[#f5c518]/30">
              {typeLabel}
            </span>
          </div>

          {/* Title */}
          <h1 className="text-3xl font-extrabold tracking-tight text-white drop-shadow-md sm:text-5xl lg:text-6xl">
            {current.title}
          </h1>

          {/* Synopsis */}
          <p className="line-clamp-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
            {current.overview}
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onWatchTrailer(current)}
              className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-6 py-3 text-sm font-extrabold text-[#09090d] shadow-[0_8px_28px_rgba(245,197,24,0.38)] transition hover:scale-[1.02] hover:bg-[#ffcf2e]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{t.hero.watchTrailer}</span>
            </button>

            <button
              type="button"
              onClick={() => onMoreInfo(current)}
              className="inline-flex items-center gap-2 rounded-full bg-white/12 px-5 py-3 text-sm font-bold text-white backdrop-blur-md ring-1 ring-white/20 transition hover:bg-white/20"
            >
              <Info className="h-4 w-4" />
              <span>{t.hero.moreInfo}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleWatchlist(current)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-bold backdrop-blur-md transition ${
                saved
                  ? "bg-[#f5c518]/20 text-[#f5c518] ring-1 ring-[#f5c518]/60"
                  : "bg-white/10 text-white/90 ring-1 ring-white/15 hover:bg-white/20"
              }`}
            >
              {saved ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{saved ? t.hero.inList : t.hero.addToList}</span>
            </button>

            {current.imdbId && (
              <a
                href={`https://www.imdb.com/title/${current.imdbId}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-black/50 px-4 py-3 text-xs font-extrabold text-[#f5c518] ring-1 ring-[#f5c518]/40 transition hover:bg-[#f5c518] hover:text-[#09090d]"
              >
                <span>{t.hero.openImdb}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Right Slide Controls */}
        {items.length > 1 && (
          <div className="hidden flex-col items-end gap-4 md:flex">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev - 1 + items.length) % items.length)}
                aria-label="Previous slide"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/15 backdrop-blur-md transition hover:bg-[#f5c518] hover:text-[#09090d]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev + 1) % items.length)}
                aria-label="Next slide"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/15 backdrop-blur-md transition hover:bg-[#f5c518] hover:text-[#09090d]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Pagination Dots */}
      {items.length > 1 && (
        <div className="absolute inset-x-0 bottom-4 z-10 flex justify-center gap-2">
          {items.map((item, i) => (
            <button
              key={`${item.mediaType}-${item.id}`}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Slide ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === safeIndex
                  ? "w-8 bg-[#f5c518] shadow-[0_0_12px_rgba(245,197,24,0.8)]"
                  : "w-2 bg-white/30 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
