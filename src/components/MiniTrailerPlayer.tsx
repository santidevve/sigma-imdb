"use client";

import { ArrowUpRight, Play, X } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { CatalogItem, LanguageCode } from "@/lib/types";

interface MiniTrailerPlayerProps {
  item: CatalogItem;
  videoKey: string | null;
  videoLabel?: string;
  lang: LanguageCode;
  onExpand: () => void;
  onClose: () => void;
}

export function MiniTrailerPlayer({
  item,
  videoKey,
  videoLabel,
  lang,
  onExpand,
  onClose,
}: MiniTrailerPlayerProps) {
  const t = UI_TEXT[lang];

  return (
    <aside
      aria-label={item.title}
      className="fixed bottom-20 right-3 z-40 w-[300px] overflow-hidden rounded-2xl bg-[#101019]/95 shadow-[0_24px_64px_rgba(0,0,0,0.85)] ring-1 ring-[#f5c518]/45 backdrop-blur-xl md:bottom-4 md:right-4 sm:w-[360px]"
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 flex-shrink-0 animate-pulse rounded-full bg-[#f5c518]" />
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-white">{item.title}</p>
            {videoLabel && (
              <p className="truncate text-[10px] font-medium text-white/55">{videoLabel}</p>
            )}
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onExpand}
            className="inline-flex items-center gap-1 rounded-full bg-[#f5c518] px-2.5 py-1 text-[11px] font-extrabold text-[#09090d] transition hover:bg-[#ffcf2e]"
          >
            <span>{t.player.openPlayer}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.player.closePlayer}
            title={t.player.closePlayer}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-white/75 transition hover:bg-red-500/80 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Video Preview */}
      <div className="relative aspect-video w-full bg-black">
        {videoKey ? (
          <iframe
            key={videoKey}
            src={`https://www.youtube.com/embed/${videoKey}?autoplay=1&rel=0&modestbranding=1`}
            title={`${item.title} Mini Player`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={onExpand}
            className="group relative flex h-full w-full items-center justify-center"
          >
            <img
              src={item.backdropUrl}
              alt={item.title}
              className="absolute inset-0 h-full w-full object-cover opacity-55 transition group-hover:scale-105"
            />
            <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] shadow-lg">
              <Play className="h-5 w-5 fill-current" />
            </div>
          </button>
        )}
      </div>
    </aside>
  );
}
