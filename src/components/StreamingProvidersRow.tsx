"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight, Tv } from "lucide-react";
import type { LanguageCode, StreamingProvider } from "@/lib/types";
import { UI_TEXT } from "@/lib/i18n";

interface StreamingProvidersRowProps {
  providers: StreamingProvider[];
  lang: LanguageCode;
  onSelectProvider: (provider: StreamingProvider) => void;
}

export function StreamingProvidersRow({
  providers,
  lang,
  onSelectProvider,
}: StreamingProvidersRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const t = UI_TEXT[lang];

  const scroll = (dir: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -420 : 420, behavior: "smooth" });
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between px-4 sm:px-8 lg:px-12">
        <div className="flex items-center gap-2.5">
          <Tv className="h-4 w-4 text-[#f5c518]" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-white/80">
            {t.home.browseByPlatform}
          </h2>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => scroll("left")}
            aria-label="Previous providers"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-white/75 ring-1 ring-white/10 transition hover:bg-[#f5c518] hover:text-[#09090d]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll("right")}
            aria-label="Next providers"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-white/75 ring-1 ring-white/10 transition hover:bg-[#f5c518] hover:text-[#09090d]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1 sm:px-8 lg:px-12"
      >
        {providers.map((provider) => (
          <button
            key={provider.id}
            type="button"
            onClick={() => onSelectProvider(provider)}
            style={{
              background: `linear-gradient(135deg, ${provider.bg}, rgba(18,18,26,0.92))`,
            }}
            className="group relative flex h-14 min-w-[144px] flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl px-5 ring-1 ring-white/10 transition-all duration-200 hover:-translate-y-0.5 hover:ring-[#f5c518]/70 hover:shadow-[0_10px_24px_-8px_rgba(245,197,24,0.28)]"
          >
            <span
              className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 opacity-60 transition-opacity group-hover:opacity-100"
              style={{ backgroundColor: provider.accent }}
            />
            <span className="text-sm font-extrabold tracking-tight text-white/95 group-hover:text-[#f5c518] transition-colors">
              {provider.shortName}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
