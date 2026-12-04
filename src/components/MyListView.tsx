"use client";

import { useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { CatalogItem, LanguageCode, MediaType } from "@/lib/types";
import { MediaCard } from "./MediaCard";

interface MyListViewProps {
  items: CatalogItem[];
  lang: LanguageCode;
  isInWatchlist: (item: CatalogItem) => boolean;
  onSelect: (item: CatalogItem) => void;
  onPlayTrailer?: (item: CatalogItem) => void;
  onToggleWatchlist: (item: CatalogItem) => void;
  onClearAll: () => void;
  onExplore: () => void;
}

export function MyListView({
  items,
  lang,
  isInWatchlist,
  onSelect,
  onPlayTrailer,
  onToggleWatchlist,
  onClearAll,
  onExplore,
}: MyListViewProps) {
  const t = UI_TEXT[lang];
  const [filter, setFilter] = useState<"all" | MediaType>("all");

  const filtered =
    filter === "all" ? items : items.filter((item) => item.mediaType === filter);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-28 pb-16 sm:px-8 lg:px-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <span className="h-7 w-1.5 rounded-full bg-[#f5c518]" />
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {t.watchlist.title}
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-white/60">{t.watchlist.subtitle}</p>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", t.watchlist.all],
                ["movie", t.watchlist.movies],
                ["tv", t.watchlist.tv],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  filter === key
                    ? "bg-[#f5c518] text-[#09090d]"
                    : "bg-white/8 text-white/75 ring-1 ring-white/10 hover:bg-white/15"
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-3.5 py-1.5 text-xs font-bold text-red-300 ring-1 ring-red-400/30 transition hover:bg-red-500/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.watchlist.clearAll}</span>
            </button>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center rounded-3xl px-6 py-24 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518]/15 text-[#f5c518] ring-1 ring-[#f5c518]/30">
            <Bookmark className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-extrabold text-white">{t.watchlist.emptyTitle}</h2>
          <p className="mt-1.5 max-w-md text-sm text-white/60">{t.watchlist.emptyDesc}</p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-6 rounded-full bg-[#f5c518] px-6 py-2.5 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/25 transition hover:bg-[#ffcf2e]"
          >
            {t.watchlist.exploreNow}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {filtered.map((item) => (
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
      )}
    </div>
  );
}
