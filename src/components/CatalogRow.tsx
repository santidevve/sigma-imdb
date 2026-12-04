"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CatalogItem, LanguageCode } from "@/lib/types";
import { MediaCard } from "./MediaCard";

interface CatalogRowProps {
  title: string;
  items: CatalogItem[];
  lang: LanguageCode;
  isInWatchlist: (item: CatalogItem) => boolean;
  onSelect: (item: CatalogItem) => void;
  onPlayTrailer?: (item: CatalogItem) => void;
  onToggleWatchlist: (item: CatalogItem) => void;
  actionLabel?: string;
  onAction?: () => void;
}

export function CatalogRow({
  title,
  items,
  lang,
  isInWatchlist,
  onSelect,
  onPlayTrailer,
  onToggleWatchlist,
  actionLabel,
  onAction,
}: CatalogRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.clientWidth * 0.78;
    el.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  if (items.length === 0) return null;

  return (
    <section className="relative space-y-4">
      <div className="flex items-center justify-between px-4 sm:px-8 lg:px-12">
        <div className="flex items-center gap-3">
          <span className="h-6 w-1.5 rounded-full bg-[#f5c518] shadow-[0_0_12px_rgba(245,197,24,0.7)]" />
          <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="mr-1 text-xs font-semibold text-[#f5c518] hover:underline sm:text-sm"
            >
              {actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => scroll("left")}
            aria-label="Scroll left"
            className="hidden h-8 w-8 items-center justify-center rounded-full bg-white/5 text-white/80 ring-1 ring-white/10 transition hover:bg-[#f5c518] hover:text-[#09090d] sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll("right")}
            aria-label="Scroll right"
            className="hidden h-8 w-8 items-center justify-center rounded-full bg-white/5 text-white/80 ring-1 ring-white/10 transition hover:bg-[#f5c518] hover:text-[#09090d] sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-3 pt-1 sm:px-8 lg:px-12"
      >
        {items.map((item) => (
          <MediaCard
            key={`${item.mediaType}-${item.id}`}
            item={item}
            lang={lang}
            inWatchlist={isInWatchlist(item)}
            onSelect={onSelect}
            onPlayTrailer={onPlayTrailer}
            onToggleWatchlist={onToggleWatchlist}
          />
        ))}
      </div>
    </section>
  );
}
