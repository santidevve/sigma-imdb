"use client";

import { Check, Play, Plus, Star } from "lucide-react";
import type { CatalogItem, LanguageCode } from "@/lib/types";
import { UI_TEXT } from "@/lib/i18n";

interface MediaCardProps {
  item: CatalogItem;
  lang: LanguageCode;
  inWatchlist: boolean;
  onSelect: (item: CatalogItem) => void;
  onPlayTrailer?: (item: CatalogItem) => void;
  onToggleWatchlist: (item: CatalogItem) => void;
  compact?: boolean;
}

export function MediaCard({
  item,
  lang,
  inWatchlist,
  onSelect,
  onPlayTrailer,
  onToggleWatchlist,
  compact = false,
}: MediaCardProps) {
  const t = UI_TEXT[lang];
  const typeLabel = item.mediaType === "tv" ? t.hero.tv : t.hero.movie;

  return (
    <div
      onClick={() => onSelect(item)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(item);
        }
      }}
      className={`group relative flex-shrink-0 cursor-pointer overflow-hidden rounded-2xl bg-[#12121b] ring-1 ring-white/10 transition-all duration-300 hover:-translate-y-1.5 hover:ring-[#f5c518]/70 hover:shadow-[0_14px_36px_-10px_rgba(245,197,24,0.28)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5c518] ${
        compact ? "w-full" : "w-[158px] sm:w-[178px] md:w-[192px]"
      }`}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#161622]">
        <img
          src={item.posterUrl}
          alt={item.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Subtle gradient overlay */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07070b] via-[#07070b]/25 to-transparent opacity-85 transition-opacity group-hover:opacity-95" />

        {/* Top-left IMDb Rating pill */}
        <div className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 text-xs font-bold text-white backdrop-blur-md ring-1 ring-white/10">
          <Star className="h-3.5 w-3.5 fill-[#f5c518] text-[#f5c518]" />
          <span>{item.rating > 0 ? item.rating.toFixed(1) : "—"}</span>
        </div>

        {/* Top-right Watchlist toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWatchlist(item);
          }}
          aria-label={inWatchlist ? t.modal.removeFromList : t.modal.addToList}
          title={inWatchlist ? t.modal.removeFromList : t.modal.addToList}
          className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-all ${
            inWatchlist
              ? "bg-[#f5c518] text-[#09090d] shadow-lg shadow-[#f5c518]/30"
              : "bg-black/65 text-white/90 ring-1 ring-white/20 hover:bg-[#f5c518] hover:text-[#09090d]"
          }`}
        >
          {inWatchlist ? <Check className="h-4 w-4 stroke-[2.6]" /> : <Plus className="h-4 w-4" />}
        </button>

        {/* Quick Play Trailer Hover Button */}
        {onPlayTrailer && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlayTrailer(item);
            }}
            aria-label={t.player.playTrailerTooltip}
            title={t.player.playTrailerTooltip}
            className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 scale-90 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] opacity-0 shadow-[0_0_28px_rgba(245,197,24,0.65)] transition-all duration-200 group-hover:scale-100 group-hover:opacity-100 hover:bg-[#ffcf2e]"
          >
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </button>
        )}

        {/* Bottom metadata */}
        <div className="absolute inset-x-0 bottom-0 p-3">
          {item.matchScore !== undefined && (
            <div className="mb-1.5 inline-flex items-center rounded-md bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300 ring-1 ring-emerald-400/35 backdrop-blur-md">
              {item.matchScore}% Match
            </div>
          )}
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-white/70">
            <span className="rounded bg-[#f5c518]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f5c518]">
              {typeLabel}
            </span>
            <span>{item.releaseYear}</span>
          </div>
          <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white group-hover:text-[#f5c518] transition-colors">
            {item.title}
          </h3>
        </div>
      </div>
    </div>
  );
}
