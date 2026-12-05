"use client";

import { Bookmark, Film, Heart, Home, Users } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { LanguageCode, NavTab } from "@/lib/types";

interface MobileBottomNavProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  lang: LanguageCode;
  watchlistCount: number;
}

export function MobileBottomNav({
  activeTab,
  onChangeTab,
  lang,
  watchlistCount,
}: MobileBottomNavProps) {
  const t = UI_TEXT[lang];

  const items: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "home", label: t.nav.home, icon: <Home className="h-5 w-5" /> },
    { id: "foryou", label: t.nav.foryou, icon: <Heart className="h-5 w-5" /> },
    { id: "match", label: t.nav.match, icon: <Users className="h-5 w-5" /> },
    { id: "movie", label: t.nav.movie, icon: <Film className="h-5 w-5" /> },
    {
      id: "watchlist",
      label: t.nav.watchlist,
      icon: <Bookmark className="h-5 w-5" />,
      badge: watchlistCount > 0 ? watchlistCount : undefined,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0a0a11]/92 backdrop-blur-2xl md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-1.5 py-1.5">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[10px] font-bold transition ${
                active ? "text-[#f5c518]" : "text-white/60 active:text-white"
              }`}
            >
              <div className="relative">
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#f5c518] px-1 text-[9px] font-black text-[#09090d]">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </div>
              <span className="truncate">{item.label}</span>
              {active && (
                <span className="h-1 w-5 rounded-full bg-[#f5c518] shadow-[0_0_10px_rgba(245,197,24,0.8)]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
