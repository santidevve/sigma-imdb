"use client";

import { useCallback, useEffect, useState } from "react";
import { Clapperboard, Pencil, Sparkles, X } from "lucide-react";
import {
  loadUserProfile,
  saveUserProfile,
  signOutUser,
  subscribeToAuth,
} from "@/lib/firebase";
import { UI_TEXT } from "@/lib/i18n";
import { MOODS, computeArchetype } from "@/lib/personalization";
import type {
  AuthUserInfo,
  CatalogItem,
  HomeCatalogResponse,
  LanguageCode,
  MediaType,
  MoodId,
  NavTab,
  PersonalizedCatalogResponse,
  PersonalizedRow,
  StreamingProvider,
  TitleDetail,
  UserProfile,
} from "@/lib/types";
import { AuthScreen } from "./AuthScreen";
import { CatalogRow } from "./CatalogRow";
import { ExploreView } from "./ExploreView";
import { ForYouView } from "./ForYouView";
import { HeroCarousel } from "./HeroCarousel";
import { MiniTrailerPlayer } from "./MiniTrailerPlayer";
import { MobileBottomNav } from "./MobileBottomNav";
import { MyListView } from "./MyListView";
import { Navbar } from "./Navbar";
import { PersonalityQuiz, type QuizDraft } from "./PersonalityQuiz";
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

  // Firebase Auth & Personalized Profile state
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [unauthStage, setUnauthStage] = useState<"quiz" | "auth">("quiz");
  const [pendingDraft, setPendingDraft] = useState<QuizDraft | null>(null);
  const [editingQuizStep, setEditingQuizStep] = useState<"overview" | 1 | 2 | 3 | 4 | null>(
    null
  );

  const [homeData, setHomeData] = useState<HomeCatalogResponse | null>(null);
  const [personalizedRows, setPersonalizedRows] = useState<PersonalizedRow[]>([]);
  const [loadingPersonalized, setLoadingPersonalized] = useState(false);

  const [selectedProviderId, setSelectedProviderId] = useState<number | null>(null);
  const [modalTitle, setModalTitle] = useState<SelectedModalState | null>(null);
  const [playerSession, setPlayerSession] = useState<PlayerSession | null>(null);
  const [demoDismissed, setDemoDismissed] = useState(false);

  const t = UI_TEXT[lang];

  // 1. Hydrate local preferences & PWA shortcut tab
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
        if (
          urlTab === "movie" ||
          urlTab === "tv" ||
          urlTab === "watchlist" ||
          urlTab === "foryou"
        ) {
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

  // 2. Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setUserProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // 3. Load or initialize user profile in Cloud Firestore when authenticated
  const authUid = authUser?.uid ?? null;
  const authDisplayName = authUser?.displayName ?? null;

  useEffect(() => {
    if (!authUid) return;
    let active = true;

    Promise.resolve().then(async () => {
      if (!active) return;
      setProfileLoading(true);
      try {
        // If user just completed the onboarding quiz before signing in, persist that draft right away!
        if (pendingDraft) {
          const newProfile: UserProfile = {
            displayName: authDisplayName || "",
            mood: pendingDraft.mood,
            traits: pendingDraft.traits,
            favoriteTitles: pendingDraft.favoriteTitles,
            watchlist,
            recentTrailers,
            onboardingCompleted: true,
            lang,
            kidsMode,
            updatedAt: Date.now(),
          };
          await saveUserProfile(authUid, newProfile);
          if (!active) return;
          setUserProfile(newProfile);
          setPendingDraft(null);
          return;
        }

        const existing = await loadUserProfile(authUid);
        if (!active) return;
        if (existing) {
          setUserProfile(existing);
          if (Array.isArray(existing.watchlist) && existing.watchlist.length > 0) {
            setWatchlist(existing.watchlist);
          }
          if (Array.isArray(existing.recentTrailers) && existing.recentTrailers.length > 0) {
            setRecentTrailers(existing.recentTrailers);
          }
        } else {
          setUserProfile(null);
        }
      } finally {
        if (active) setProfileLoading(false);
      }
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUid]);

  // 4. Sync local preferences to localStorage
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

  // 5. Fetch Home catalog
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

  // 6. Fetch Personalized Recommendations whenever userProfile / mood / favorites / lang / kids change
  const profileMood = userProfile?.mood ?? null;
  const profileTraitsKey = userProfile?.traits?.join(",") ?? "";
  const profileFavsKey =
    userProfile?.favoriteTitles?.map((f) => `${f.mediaType}-${f.id}`).join(",") ?? "";

  useEffect(() => {
    if (!userProfile || !userProfile.onboardingCompleted) return;
    const controller = new AbortController();

    Promise.resolve().then(async () => {
      setLoadingPersonalized(true);
      try {
        const res = await fetch("/api/personalized", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mood: userProfile.mood,
            traits: userProfile.traits,
            favoriteTitles: userProfile.favoriteTitles,
            lang,
            kids: kidsMode,
          }),
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as PersonalizedCatalogResponse;
          setPersonalizedRows(data.rows);
        }
      } catch {
        // Ignore aborted fetches
      } finally {
        setLoadingPersonalized(false);
      }
    });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileMood, profileTraitsKey, profileFavsKey, lang, kidsMode, userProfile?.onboardingCompleted]);

  // 7. Fetch full TitleDetail + all YouTube videos for active trailer player session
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

  const persistProfileUpdate = useCallback(
    (updated: UserProfile) => {
      setUserProfile(updated);
      if (authUser) {
        void saveUserProfile(authUser.uid, updated);
      }
    },
    [authUser]
  );

  const handleChangeMood = useCallback(
    (newMood: MoodId) => {
      if (!userProfile) return;
      persistProfileUpdate({
        ...userProfile,
        mood: newMood,
        updatedAt: Date.now(),
      });
    },
    [userProfile, persistProfileUpdate]
  );

  const isInWatchlist = useCallback(
    (item: CatalogItem) =>
      watchlist.some((w) => w.id === item.id && w.mediaType === item.mediaType),
    [watchlist]
  );

  const toggleWatchlist = useCallback(
    (item: CatalogItem) => {
      setWatchlist((prev) => {
        const exists = prev.some((w) => w.id === item.id && w.mediaType === item.mediaType);
        const next = exists
          ? prev.filter((w) => !(w.id === item.id && w.mediaType === item.mediaType))
          : [item, ...prev];
        if (authUser && userProfile) {
          void saveUserProfile(authUser.uid, {
            ...userProfile,
            watchlist: next,
            updatedAt: Date.now(),
          });
        }
        return next;
      });
    },
    [authUser, userProfile]
  );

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
        const next = [item, ...filtered].slice(0, 12);
        if (authUser && userProfile) {
          void saveUserProfile(authUser.uid, {
            ...userProfile,
            recentTrailers: next,
            updatedAt: Date.now(),
          });
        }
        return next;
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [lang, authUser, userProfile]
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

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setPlayerSession(null);
    setModalTitle(null);
    setPersonalizedRows([]);
    setPendingDraft(null);
    setUnauthStage("quiz");
    setActiveTab("home");
  }, []);

  // =========================================================================
  // GATE 0: Auth Initializing Splash
  // =========================================================================
  if (!authReady || (authUser && profileLoading)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#07070b] text-white">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518] text-[#09090d] shadow-[0_0_32px_rgba(245,197,24,0.45)] animate-pulse">
          <Clapperboard className="h-7 w-7 stroke-[2.3]" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-white/55">
          SigmaIMDb
        </p>
      </div>
    );
  }

  // =========================================================================
  // GATE 1: Unauthenticated Flow -> QUIZ FIRST, THEN FIREBASE LOGIN
  // =========================================================================
  if (!authUser) {
    if (unauthStage === "quiz") {
      return (
        <PersonalityQuiz
          mode="onboarding"
          initialDraft={pendingDraft ?? undefined}
          initialStep={1}
          lang={lang}
          onToggleLang={() => setLang((prev) => (prev === "es" ? "en" : "es"))}
          onComplete={(draft) => {
            setPendingDraft(draft);
            setUnauthStage("auth");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onGoToLogin={() => {
            setUnauthStage("auth");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      );
    }

    return (
      <AuthScreen
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === "es" ? "en" : "es"))}
        pendingDraft={pendingDraft}
        onAuthenticated={(user) => {
          setAuthUser(user);
        }}
        onBackToQuiz={() => {
          setUnauthStage("quiz");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    );
  }

  // =========================================================================
  // GATE 2: Authenticated First-Time User (signed in via "Already have account"
  // without a saved profile yet) -> Show Quiz to complete their DNA
  // =========================================================================
  if (!userProfile || !userProfile.onboardingCompleted) {
    return (
      <PersonalityQuiz
        mode="edit"
        initialStep={1}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === "es" ? "en" : "es"))}
        onComplete={(draft) => {
          const completed: UserProfile = {
            displayName: authUser.displayName || "",
            mood: draft.mood,
            traits: draft.traits,
            favoriteTitles: draft.favoriteTitles,
            watchlist,
            recentTrailers,
            onboardingCompleted: true,
            lang,
            kidsMode,
            updatedAt: Date.now(),
          };
          persistProfileUpdate(completed);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    );
  }

  // =========================================================================
  // GATE 3: Editing Quiz from "Para Ti"
  // =========================================================================
  if (editingQuizStep !== null) {
    return (
      <PersonalityQuiz
        mode="edit"
        initialDraft={{
          mood: userProfile.mood,
          traits: userProfile.traits,
          favoriteTitles: userProfile.favoriteTitles,
        }}
        initialStep={editingQuizStep}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === "es" ? "en" : "es"))}
        onCancel={() => setEditingQuizStep(null)}
        onComplete={(draft) => {
          persistProfileUpdate({
            ...userProfile,
            mood: draft.mood,
            traits: draft.traits,
            favoriteTitles: draft.favoriteTitles,
            onboardingCompleted: true,
            updatedAt: Date.now(),
          });
          setEditingQuizStep(null);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    );
  }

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

  const archetype = computeArchetype(userProfile);
  const displayName =
    userProfile.displayName || authUser.displayName || t.forYou.guestName;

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
        user={authUser}
        onSelectTitle={openModal}
      />

      {/* Demo Mode Notice Banner */}
      {homeData?.isDemo && !demoDismissed && (
        <div
          className={`fixed bottom-20 z-30 max-w-md px-3 sm:px-0 md:bottom-4 ${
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

                    {/* Personal Mood & DNA Strip directly on Home */}
                    <section className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12">
                      <div className="glass-panel space-y-4 rounded-3xl p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-[#f5c518]/15 text-[#f5c518] ring-1 ring-[#f5c518]/35">
                              <Sparkles className="h-5 w-5" />
                            </div>
                            <div>
                              <p className="text-sm font-extrabold text-white">
                                {t.forYou.greeting}, {displayName} ·{" "}
                                <span className="text-[#f5c518]">
                                  {lang === "es" ? archetype.nameEs : archetype.nameEn}
                                </span>
                              </p>
                              <p className="text-xs text-white/60">{t.forYou.moodBarTitle}</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setEditingQuizStep("overview")}
                            className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-1.5 text-xs font-bold text-[#f5c518] ring-1 ring-[#f5c518]/30 transition hover:bg-[#f5c518] hover:text-[#09090d]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{t.forYou.editDna}</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {MOODS.map((m) => {
                            const active = userProfile.mood === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => handleChangeMood(m.id)}
                                className={`flex flex-shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                                  active
                                    ? "bg-[#f5c518] text-[#09090d] shadow-md shadow-[#f5c518]/30"
                                    : "bg-white/6 text-white/75 ring-1 ring-white/10 hover:bg-white/12 hover:text-white"
                                }`}
                              >
                                <span>{m.emoji}</span>
                                <span>{lang === "es" ? m.labelEs : m.labelEn}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </section>

                    {/* Top Personalized Rows on Home */}
                    {personalizedRows.slice(0, 2).map((row) => (
                      <CatalogRow
                        key={row.id}
                        title={row.title}
                        items={row.items}
                        lang={lang}
                        isInWatchlist={isInWatchlist}
                        onSelect={openModal}
                        onPlayTrailer={(item) => openTrailerPlayer(item)}
                        onToggleWatchlist={toggleWatchlist}
                        actionLabel={t.home.viewAll}
                        onAction={() => handleTabChange("foryou")}
                      />
                    ))}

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

            {activeTab === "foryou" && (
              <ForYouView
                user={authUser}
                profile={userProfile}
                rows={personalizedRows}
                loading={loadingPersonalized}
                lang={lang}
                isInWatchlist={isInWatchlist}
                onChangeMood={handleChangeMood}
                onEditStep={(step) => setEditingQuizStep(step)}
                onSelect={openModal}
                onPlayTrailer={(item) => openTrailerPlayer(item)}
                onToggleWatchlist={toggleWatchlist}
                onSignOut={handleSignOut}
              />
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
                onClearAll={() => {
                  setWatchlist([]);
                  if (authUser && userProfile) {
                    void saveUserProfile(authUser.uid, {
                      ...userProfile,
                      watchlist: [],
                      updatedAt: Date.now(),
                    });
                  }
                }}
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

      {/* Persistent Bottom-Right Mini Trailer Player */}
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
