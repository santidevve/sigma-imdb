"use client";

import { useCallback, useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type {
  CatalogItem,
  HomeCatalogResponse,
  LanguageCode,
  MediaType,
  NavTab,
  StreamingProvider,
  TitleDetail,
} from "@/lib/types";
import { CatalogRow } from "./CatalogRow";
import { ExploreView } from "./ExploreView";
import { HeroCarousel } from "./HeroCarousel";
import { MiniTrailerPlayer } from "./MiniTrailerPlayer";
import { MobileBottomNav } from "./MobileBottomNav";
import { MyListView } from "./MyListView";
import { Navbar } from "./Navbar";
import { PwaManager } from "./PwaManager";
import { StreamingProvidersRow } from "./StreamingProvidersRow";
import { TitleDetailModal } from "./TitleDetailModal";
import { TrailerPlayerView } from "./TrailerPlayerView";

const WATCHLIST_KEY = "sigmaimdb_watchlist_v1";
const RECENT_TRAILERS_KEY = "sigmaimdb_recent_trailers_v1";
const LANG_KEY = "sigmaimdb_lang_v1";
const KIDS_KEY = "sigmaimdb_kids_v1";

interface SelectedModalState {
  mediaType: MediaType;
  id: number;
}

interface PlayerSession {
  item: CatalogItem;
  detail: TitleDetail | null;
  detailLang: LanguageCode | null;
  selectedVideoKey: string | null;
  minimized: boolean;
}

function isKidSafeItem(item: CatalogItem): boolean {
  return (
    Boolean(item.isKidFriendly) ||
    item.genreIds.includes(16) ||
    item.genreIds.includes(10751) ||
    item.genreIds.includes(10762)
  );
}

export function CatalogApp() {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [lang, setLang] = useState<LanguageCode>("es");
  const [kidsMode, setKidsMode] = useState(false);
  const [watchlist, setWatchlist] = useState<CatalogItem[]>([]);
  const [recentTrailers, setRecentTrailers] = useState<CatalogItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [homeData, setHomeData] = useState<HomeCatalogResponse | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState<number | null>(null);
  const [modalTitle, setModalTitle] = useState<SelectedModalState | null>(null);
  const [playerSession, setPlayerSession] = useState<PlayerSession | null>(null);
  const [demoDismissed, setDemoDismissed] = useState(false);

  const t = UI_TEXT[lang];

  // Hydrate saved preferences from localStorage after mount
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedList = localStorage.getItem(WATCHLIST_KEY);
        if (savedList) {
          const parsed = JSON.parse(savedList) as CatalogItem[];
          if (Array.isArray(parsed)) setWatchlist(parsed);
        }
        const savedRecent = localStorage.getItem(RECENT_TRAILERS_KEY);
        if (savedRecent) {
          const parsed = JSON.parse(savedRecent) as CatalogItem[];
          if (Array.isArray(parsed)) setRecentTrailers(parsed);
        }
        const savedLang = localStorage.getItem(LANG_KEY);
        if (savedLang === "en" || savedLang === "es") {
          setLang(savedLang);
        }
        const savedKids = localStorage.getItem(KIDS_KEY);
        if (savedKids === "true") {
          setKidsMode(true);
        }
        const urlTab = new URLSearchParams(window.location.search).get("tab");
        if (urlTab === "movie" || urlTab === "tv" || urlTab === "watchlist") {
          setActiveTab(urlTab);
        }
      } catch {
        // Ignore storage errors
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist));
    } catch {}
  }, [watchlist, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(RECENT_TRAILERS_KEY, JSON.stringify(recentTrailers));
    } catch {}
  }, [recentTrailers, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(LANG_KEY, lang);
      document.documentElement.lang = lang;
      document.title =
        lang === "es"
          ? "SigmaIMDb — Catálogo de Películas y Series IMDb"
          : "SigmaIMDb — IMDb Movies & TV Catalog";
    } catch {}
  }, [lang, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(KIDS_KEY, String(kidsMode));
    } catch {}
  }, [kidsMode, hydrated]);

  // Fetch Home catalog
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/home?lang=${lang}&kids=${kidsMode}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HomeCatalogResponse | null) => {
        if (data) setHomeData(data);
      })
      .catch(() => {});

    return () => controller.abort();
  }, [lang, kidsMode]);

  // Fetch full TitleDetail + all YouTube videos for the active player session
  const playerTargetType = playerSession?.item.mediaType ?? null;
  const playerTargetId = playerSession?.item.id ?? null;
  const playerDetailMatches =
    playerSession?.detail != null &&
    playerSession.detail.id === playerTargetId &&
    playerSession.detail.mediaType === playerTargetType &&
    playerSession.detailLang === lang;

  useEffect(() => {
    if (!playerTargetType || !playerTargetId || playerDetailMatches) return;

    const controller = new AbortController();
    fetch(`/api/title/${playerTargetType}/${playerTargetId}?lang=${lang}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: TitleDetail | null) => {
        if (!data) return;
        setPlayerSession((prev) => {
          if (
            !prev ||
            prev.item.id !== playerTargetId ||
            prev.item.mediaType !== playerTargetType
          ) {
            return prev;
          }
          const keepCurrentKey =
            prev.selectedVideoKey && data.videos.some((v) => v.key === prev.selectedVideoKey);
          return {
            ...prev,
            detail: data,
            detailLang: lang,
            selectedVideoKey: keepCurrentKey
              ? prev.selectedVideoKey
              : data.trailerKey ?? data.videos[0]?.key ?? null,
          };
        });
      })
      .catch(() => {});

    return () => controller.abort();
  }, [playerTargetType, playerTargetId, playerDetailMatches, lang]);

  const isInWatchlist = useCallback(
    (item: CatalogItem) =>
      watchlist.some((w) => w.id === item.id && w.mediaType === item.mediaType),
    [watchlist]
  );

  const toggleWatchlist = useCallback((item: CatalogItem) => {
    setWatchlist((prev) => {
      const exists = prev.some((w) => w.id === item.id && w.mediaType === item.mediaType);
      if (exists) {
        return prev.filter((w) => !(w.id === item.id && w.mediaType === item.mediaType));
      }
      return [item, ...prev];
    });
  }, []);

  const openModal = useCallback((item: CatalogItem) => {
    setModalTitle({
      mediaType: item.mediaType,
      id: item.id,
    });
  }, []);

  const openTrailerPlayer = useCallback(
    (item: CatalogItem, preloadedDetail?: TitleDetail) => {
      setModalTitle(null);
      setPlayerSession({
        item,
        detail: preloadedDetail ?? null,
        detailLang: preloadedDetail ? lang : null,
        selectedVideoKey:
          preloadedDetail?.trailerKey ?? preloadedDetail?.videos?.[0]?.key ?? null,
        minimized: false,
      });
      setRecentTrailers((prev) => {
        const filtered = prev.filter(
          (r) => !(r.id === item.id && r.mediaType === item.mediaType)
        );
        return [item, ...filtered].slice(0, 12);
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [lang]
  );

  const minimizePlayer = useCallback(() => {
    setPlayerSession((prev) => (prev ? { ...prev, minimized: true } : null));
  }, []);

  const expandPlayer = useCallback(() => {
    setModalTitle(null);
    setPlayerSession((prev) => (prev ? { ...prev, minimized: false } : null));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const closePlayer = useCallback(() => {
    setPlayerSession(null);
  }, []);

  const handleSelectProvider = useCallback((provider: StreamingProvider) => {
    setSelectedProviderId(provider.id);
    setPlayerSession((prev) => (prev ? { ...prev, minimized: true } : null));
    setActiveTab("movie");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleTabChange = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    setPlayerSession((prev) => (prev ? { ...prev, minimized: true } : null));
    if (tab !== "movie" && tab !== "tv") {
      setSelectedProviderId(null);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const getRowTitle = (titleKey: string): string => {
    const map = t.home as Record<string, string>;
    return map[titleKey] ?? titleKey;
  };

  const visibleWatchlistOnHome = kidsMode
    ? watchlist.filter(isKidSafeItem)
    : watchlist;

  const visibleRecentOnHome = kidsMode
    ? recentTrailers.filter(isKidSafeItem)
    : recentTrailers;

  const showingFullPlayer = Boolean(playerSession && !playerSession.minimized);
  const showingMiniPlayer = Boolean(playerSession && playerSession.minimized);

  const activeMiniVideo = playerSession?.detail?.videos.find(
    (v) => v.key === (playerSession.selectedVideoKey ?? playerSession.detail?.trailerKey)
  );

  return (
    <div className="min-h-screen bg-[#07070b] text-white">
      <Navbar
        activeTab={activeTab}
        onChangeTab={handleTabChange}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === "es" ? "en" : "es"))}
        kidsMode={kidsMode}
        onToggleKidsMode={() => setKidsMode((prev) => !prev)}
        watchlistCount={watchlist.length}
        onSelectTitle={openModal}
      />

      {/* Demo Mode Notice Banner (shifts left when Mini Player is docked bottom-right) */}
      {homeData?.isDemo && !demoDismissed && (
        <div
          className={`fixed bottom-4 z-30 max-w-md px-3 sm:px-0 ${
            showingMiniPlayer ? "left-4" : "right-4"
          }`}
        >
          <div className="glass-panel flex items-start gap-3 rounded-2xl p-3.5 shadow-2xl ring-1 ring-[#f5c518]/35">
            <div className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-[#f5c518] text-[#09090d]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 text-xs leading-relaxed text-white/80">
              <span className="mr-1.5 rounded bg-[#f5c518]/20 px-1.5 py-0.5 font-extrabold text-[#f5c518]">
                {t.demo.badge}
              </span>
              {t.demo.message}
            </div>
            <button
              type="button"
              onClick={() => setDemoDismissed(true)}
              aria-label={t.demo.dismiss}
              className="text-white/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main>
        {showingFullPlayer && playerSession ? (
          <TrailerPlayerView
            item={playerSession.item}
            detail={playerDetailMatches ? playerSession.detail : null}
            loading={!playerDetailMatches}
            selectedVideoKey={playerSession.selectedVideoKey}
            onSelectVideoKey={(key) =>
              setPlayerSession((prev) => (prev ? { ...prev, selectedVideoKey: key } : null))
            }
            lang={lang}
            isInWatchlist={isInWatchlist}
            onToggleWatchlist={toggleWatchlist}
            onPlayRelated={(rel) => openTrailerPlayer(rel)}
            onSelectRelatedInfo={(rel) => openTrailerPlayer(rel)}
            onBack={minimizePlayer}
            onClosePlayer={closePlayer}
          />
        ) : (
          <>
            {activeTab === "home" && (
              <div className="space-y-10 pb-20">
                {!homeData ? (
                  <div className="h-[600px] w-full animate-pulse bg-[#11111a]" />
                ) : (
                  <>
                    <HeroCarousel
                      items={homeData.hero}
                      lang={lang}
                      isInWatchlist={isInWatchlist}
                      onWatchTrailer={(item) => openTrailerPlayer(item)}
                      onMoreInfo={openModal}
                      onToggleWatchlist={toggleWatchlist}
                    />

                    <StreamingProvidersRow
                      providers={homeData.providers}
                      lang={lang}
                      onSelectProvider={handleSelectProvider}
                    />

                    {visibleRecentOnHome.length > 0 && (
                      <CatalogRow
                        title={t.home.recentlyWatched}
                        items={visibleRecentOnHome}
                        lang={lang}
                        isInWatchlist={isInWatchlist}
                        onSelect={openModal}
                        onPlayTrailer={(item) => openTrailerPlayer(item)}
                        onToggleWatchlist={toggleWatchlist}
                      />
                    )}

                    {visibleWatchlistOnHome.length > 0 && (
                      <CatalogRow
                        title={t.home.myListRow}
                        items={visibleWatchlistOnHome}
                        lang={lang}
                        isInWatchlist={isInWatchlist}
                        onSelect={openModal}
                        onPlayTrailer={(item) => openTrailerPlayer(item)}
                        onToggleWatchlist={toggleWatchlist}
                        actionLabel={t.home.viewAll}
                        onAction={() => handleTabChange("watchlist")}
                      />
                    )}

                    {homeData.rows.map((row) => (
                      <CatalogRow
                        key={row.id}
                        title={getRowTitle(row.titleKey)}
                        items={row.items}
                        lang={lang}
                        isInWatchlist={isInWatchlist}
                        onSelect={openModal}
                        onPlayTrailer={(item) => openTrailerPlayer(item)}
                        onToggleWatchlist={toggleWatchlist}
                        actionLabel={
                          row.id === "popular-movies" || row.id === "popular-tv"
                            ? t.home.viewAll
                            : undefined
                        }
                        onAction={
                          row.id === "popular-movies"
                            ? () => handleTabChange("movie")
                            : row.id === "popular-tv"
                              ? () => handleTabChange("tv")
                              : undefined
                        }
                      />
                    ))}
                  </>
                )}
              </div>
            )}

            {(activeTab === "movie" || activeTab === "tv") && (
              <ExploreView
                key={activeTab}
                type={activeTab}
                lang={lang}
                kidsMode={kidsMode}
                providerId={selectedProviderId}
                onClearProvider={() => setSelectedProviderId(null)}
                isInWatchlist={isInWatchlist}
                onSelect={openModal}
                onPlayTrailer={(item) => openTrailerPlayer(item)}
                onToggleWatchlist={toggleWatchlist}
              />
            )}

            {activeTab === "watchlist" && (
              <MyListView
                items={watchlist}
                lang={lang}
                isInWatchlist={isInWatchlist}
                onSelect={openModal}
                onPlayTrailer={(item) => openTrailerPlayer(item)}
                onToggleWatchlist={toggleWatchlist}
                onClearAll={() => setWatchlist([])}
                onExplore={() => handleTabChange("home")}
              />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/8 bg-[#050508] px-4 pt-8 pb-24 text-center text-xs text-white/45 sm:px-8 md:pb-8">
        <p>{t.footer.credit}</p>
      </footer>

      {/* Mobile App Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        onChangeTab={handleTabChange}
        lang={lang}
        watchlistCount={watchlist.length}
      />

      {/* PWA Service Worker, Offline Indicator & Install Prompt */}
      <PwaManager lang={lang} hasMiniPlayer={showingMiniPlayer && !modalTitle} />

      {/* Persistent Bottom-Right Mini Trailer Player (SigmaPlay PiP) */}
      {showingMiniPlayer && !modalTitle && playerSession && (
        <MiniTrailerPlayer
          item={playerSession.item}
          videoKey={
            playerSession.selectedVideoKey ??
            playerSession.detail?.trailerKey ??
            playerSession.detail?.videos[0]?.key ??
            null
          }
          videoLabel={activeMiniVideo?.name}
          lang={lang}
          onExpand={expandPlayer}
          onClose={closePlayer}
        />
      )}

      {/* Title Detail Modal */}
      {modalTitle && (
        <TitleDetailModal
          key={`${modalTitle.mediaType}-${modalTitle.id}`}
          mediaType={modalTitle.mediaType}
          id={modalTitle.id}
          lang={lang}
          isInWatchlist={isInWatchlist}
          onToggleWatchlist={toggleWatchlist}
          onOpenPlayer={openTrailerPlayer}
          onSelectRelated={openModal}
          onClose={() => setModalTitle(null)}
        />
      )}
    </div>
  );
}
