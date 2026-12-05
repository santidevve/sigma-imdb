"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Clapperboard,
  Film,
  Globe,
  Heart,
  Home,
  Mic,
  Search,
  Sparkles,
  Star,
  Tv,
  Users,
  X,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type {
  AppNotification,
  AuthUserInfo,
  CatalogItem,
  LanguageCode,
  MediaType,
  NavTab,
  ReleaseReminder,
  SearchResponse,
} from "@/lib/types";
import { NotificationsPopover } from "./NotificationsPopover";

interface NavbarProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  lang: LanguageCode;
  onToggleLang: () => void;
  kidsMode: boolean;
  onToggleKidsMode: () => void;
  watchlistCount: number;
  user?: AuthUserInfo | null;
  onSelectTitle: (item: CatalogItem) => void;
  notificationsEnabled: boolean;
  serverPushActive: boolean;
  alerts: AppNotification[];
  reminders: ReleaseReminder[];
  onToggleNotifications: (nextEnabled: boolean) => Promise<void>;
  onSendTestNotification: () => Promise<"server" | "local" | "failed">;
  onMarkAllRead: () => void;
  onRemoveReminder: (mediaType: "movie" | "tv", id: number) => void;
  onNavigateUrl: (url: string) => void;
  onOpenVoiceAgent: () => void;
}

export function Navbar({
  activeTab,
  onChangeTab,
  lang,
  onToggleLang,
  kidsMode,
  onToggleKidsMode,
  watchlistCount,
  user,
  onSelectTitle,
  notificationsEnabled,
  serverPushActive,
  alerts,
  reminders,
  onToggleNotifications,
  onSendTestNotification,
  onMarkAllRead,
  onRemoveReminder,
  onNavigateUrl,
  onOpenVoiceAgent,
}: NavbarProps) {
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState<"all" | MediaType>("all");
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setOpenDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          q: trimmed,
          filter: searchFilter,
          lang,
          kids: String(kidsMode),
        });
        const res = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as SearchResponse;
          setResults(data.results);
        }
      } catch {
        // Ignore aborted fetches
      } finally {
        setLoading(false);
      }
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchFilter, lang, kidsMode]);

  const displayedResults = query.trim().length > 0 ? results : [];
  const isSearching = query.trim().length > 0 && loading;

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "home", label: t.nav.home, icon: <Home className="h-4 w-4" /> },
    { id: "foryou", label: t.nav.foryou, icon: <Heart className="h-4 w-4" /> },
    { id: "match", label: t.nav.match, icon: <Users className="h-4 w-4" /> },
    { id: "movie", label: t.nav.movie, icon: <Film className="h-4 w-4" /> },
    { id: "tv", label: t.nav.tv, icon: <Tv className="h-4 w-4" /> },
    {
      id: "watchlist",
      label: t.nav.watchlist,
      icon: <Bookmark className="h-4 w-4" />,
      badge: watchlistCount > 0 ? watchlistCount : undefined,
    },
  ];

  return (
    <header
      style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
      className="fixed inset-x-0 top-0 z-40 px-2 sm:px-6"
    >
      <div className="mx-auto max-w-7xl">
        <div className="glass-pill relative flex items-center justify-between gap-1.5 rounded-full px-2 py-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.55)] sm:gap-2 sm:px-3 sm:py-2 md:flex-wrap md:rounded-3xl xl:flex-nowrap xl:rounded-full xl:px-4">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => onChangeTab("home")}
            className="group flex flex-shrink-0 items-center gap-2 rounded-full p-0.5 text-left transition sm:gap-2.5 sm:py-1 sm:pl-1 sm:pr-2"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] shadow-[0_0_20px_rgba(245,197,24,0.45)] transition-transform group-hover:scale-105 sm:h-9 sm:w-9">
              <Clapperboard className="h-4 w-4 stroke-[2.3] sm:h-5 sm:w-5" />
            </div>
            <div className="hidden leading-tight sm:block">
              <div className="flex items-center gap-1 text-sm font-extrabold tracking-tight text-white">
                <span>Sigma</span>
                <span className="rounded bg-[#f5c518] px-1.5 py-0.5 text-[11px] font-black text-[#09090d]">
                  IMDb
                </span>
              </div>
              <p className="text-[10px] font-medium text-white/55">{t.brandSubtitle}</p>
            </div>
          </button>

          {/* Center Navigation Tabs (Desktop/Tablet; mobile uses MobileBottomNav) */}
          <nav className="order-3 hidden w-full items-center justify-around gap-1 border-t border-white/10 pt-2 md:flex xl:order-2 xl:w-auto xl:justify-center xl:border-t-0 xl:pt-0">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold transition-all 2xl:px-3 2xl:text-sm ${
                    active
                      ? "bg-[#f5c518] text-[#09090d] shadow-[0_0_20px_rgba(245,197,24,0.35)]"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        active ? "bg-black/20 text-[#09090d]" : "bg-[#f5c518]/20 text-[#f5c518]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Kids Mode, ES/EN, Live Search */}
          <div className="order-2 flex min-w-0 flex-1 items-center justify-end gap-1 sm:flex-initial sm:flex-shrink-0 sm:gap-2 xl:order-3">
            {/* Voice Concierge Quick Trigger */}
            <button
              type="button"
              onClick={onOpenVoiceAgent}
              title={t.voiceAgent.ctaFull}
              aria-label={t.voiceAgent.ctaFull}
              className="flex flex-shrink-0 items-center gap-1 rounded-full bg-[#f5c518]/15 px-2 py-1.5 text-[11px] font-extrabold text-[#f5c518] ring-1 ring-[#f5c518]/40 transition hover:bg-[#f5c518] hover:text-[#09090d] sm:gap-1.5 sm:px-2.5 sm:text-xs"
            >
              <Mic className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">{t.voiceAgent.ctaShort}</span>
            </button>

            {/* Kids Mode Toggle */}
            <button
              type="button"
              onClick={onToggleKidsMode}
              title={t.nav.kidsMode}
              className={`flex flex-shrink-0 items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-bold transition-all sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                kidsMode
                  ? "bg-emerald-400 text-[#07150e] shadow-[0_0_16px_rgba(52,211,153,0.45)]"
                  : "bg-white/8 text-white/75 ring-1 ring-white/10 hover:bg-white/15 hover:text-white"
              }`}
            >
              <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span className="hidden 2xl:inline">{t.nav.kidsMode}</span>
              <span className="2xl:hidden">Kids</span>
            </button>

            {/* ES / EN Switcher */}
            <button
              type="button"
              onClick={onToggleLang}
              aria-label="Switch language"
              className="flex flex-shrink-0 items-center gap-1 rounded-full bg-white/8 px-2 py-1.5 text-[11px] font-extrabold text-white/85 ring-1 ring-white/10 transition hover:bg-[#f5c518] hover:text-[#09090d] sm:px-2.5 sm:text-xs"
            >
              <Globe className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{lang.toUpperCase()}</span>
            </button>

            {/* Live Search Box */}
            <div ref={searchBoxRef} className="min-w-0 flex-1 sm:relative sm:flex-initial">
              <div className="flex items-center rounded-full bg-white/8 px-2 py-1.5 ring-1 ring-white/12 transition focus-within:bg-black/65 focus-within:ring-[#f5c518]/75 sm:px-3">
                <Search className="mr-1.5 h-3.5 w-3.5 flex-shrink-0 text-white/55 sm:mr-2 sm:h-4 sm:w-4" />
                <input
                  type="text"
                  value={query}
                  onFocus={() => setOpenDropdown(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setOpenDropdown(true);
                  }}
                  placeholder={t.nav.searchPlaceholder}
                  className="w-full min-w-0 bg-transparent text-xs text-white placeholder:text-white/45 focus:outline-none sm:w-32 sm:text-sm xl:w-36 2xl:w-44"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setResults([]);
                    }}
                    aria-label="Clear search"
                    className="ml-1 flex-shrink-0 text-white/50 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Search Dropdown */}
              {openDropdown && query.trim().length > 0 && (
                <div className="absolute inset-x-0 top-[calc(100%+0.625rem)] z-50 overflow-hidden rounded-2xl border border-white/15 bg-[#0e0e16] shadow-[0_24px_64px_rgba(0,0,0,0.92)] ring-1 ring-white/10 sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[390px]">
                  <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      {(["all", "movie", "tv"] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setSearchFilter(f)}
                          className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                            searchFilter === f
                              ? "bg-[#f5c518] text-[#09090d]"
                              : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          {t.search[f]}
                        </button>
                      ))}
                    </div>
                    {!isSearching && (
                      <span className="text-[11px] font-medium text-white/50">
                        {displayedResults.length} {t.search.resultsCount}
                      </span>
                    )}
                  </div>

                  <div className="max-h-[380px] overflow-y-auto p-2">
                    {isSearching ? (
                      <div className="py-8 text-center text-xs text-white/60">
                        {t.search.searching}
                      </div>
                    ) : displayedResults.length === 0 ? (
                      <div className="py-8 text-center text-xs text-white/60">
                        {t.search.noResults}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {displayedResults.map((item) => (
                          <button
                            key={`${item.mediaType}-${item.id}`}
                            type="button"
                            onClick={() => {
                              onSelectTitle(item);
                              setOpenDropdown(false);
                            }}
                            className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/10"
                          >
                            <img
                              src={item.posterUrl}
                              alt={item.title}
                              className="h-14 w-10 flex-shrink-0 rounded-lg object-cover ring-1 ring-white/10"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-white">{item.title}</p>
                              <div className="mt-0.5 flex items-center gap-2 text-xs text-white/60">
                                <span className="rounded bg-[#f5c518]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#f5c518]">
                                  {item.mediaType === "tv" ? t.hero.tv : t.hero.movie}
                                </span>
                                <span>{item.releaseYear}</span>
                                <span className="flex items-center gap-0.5 text-[#f5c518]">
                                  <Star className="h-3 w-3 fill-[#f5c518]" />
                                  {item.rating.toFixed(1)}
                                </span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {/* Notifications & Release Reminders Bell */}
            <NotificationsPopover
              lang={lang}
              notificationsEnabled={notificationsEnabled}
              serverPushActive={serverPushActive}
              alerts={alerts}
              reminders={reminders}
              onToggleNotifications={onToggleNotifications}
              onSendTestNotification={onSendTestNotification}
              onMarkAllRead={onMarkAllRead}
              onRemoveReminder={onRemoveReminder}
              onNavigateUrl={onNavigateUrl}
            />

            {/* User Profile Avatar Button */}
            {user && (
              <button
                type="button"
                onClick={() => onChangeTab("foryou")}
                title={user.displayName || user.email || t.nav.foryou}
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f5c518] text-xs font-black text-[#09090d] ring-2 ring-[#f5c518]/40 transition hover:scale-105"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "Profile"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (user.displayName || user.email || "S").slice(0, 1).toUpperCase()
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
