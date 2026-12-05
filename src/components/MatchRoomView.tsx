"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Flame,
  Heart,
  Info,
  LogOut,
  Play,
  Share2,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import {
  createMatchRoom,
  getCurrentUserIdToken,
  joinMatchRoom,
  recordMatchSwipe,
  subscribeToMatchRoom,
} from "@/lib/firebase";
import { UI_TEXT } from "@/lib/i18n";
import { MOODS, getMoodById } from "@/lib/personalization";
import type {
  AuthUserInfo,
  CatalogItem,
  LanguageCode,
  MatchRoom,
  MoodId,
} from "@/lib/types";

interface MatchRoomViewProps {
  user: AuthUserInfo;
  displayName: string;
  defaultMood: MoodId;
  initialJoinCode?: string | null;
  lang: LanguageCode;
  kidsMode: boolean;
  onWatchTrailer: (item: CatalogItem) => void;
  onOpenDetail: (item: CatalogItem) => void;
  onMatchNotification?: (payload: {
    type: "match_join" | "match_mutual";
    title: string;
    body: string;
    url: string;
    tag: string;
  }) => void;
}

export function MatchRoomView({
  user,
  displayName,
  defaultMood,
  initialJoinCode,
  lang,
  kidsMode,
  onWatchTrailer,
  onOpenDetail,
  onMatchNotification,
}: MatchRoomViewProps) {
  const t = UI_TEXT[lang];
  const [lobbyTab, setLobbyTab] = useState<"create" | "join">(
    initialJoinCode ? "join" : "create"
  );
  const [mood, setMood] = useState<MoodId>(defaultMood);
  const [mediaType, setMediaType] = useState<"movie" | "tv" | "all">("movie");
  const [maxRuntime, setMaxRuntime] = useState<number | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState(initialJoinCode?.toUpperCase() ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [room, setRoom] = useState<MatchRoom | null>(null);
  const [copied, setCopied] = useState(false);
  const [celebratingMatch, setCelebratingMatch] = useState<CatalogItem | null>(null);
  const [dragX, setDragX] = useState(0);
  const dragStartRef = useRef<number | null>(null);
  const prevMatchCountRef = useRef(0);
  const prevGuestUidRef = useRef<string | null>(null);

  // Sync incoming invite code changes (e.g., clicking a Match alert while Match tab is open)
  useEffect(() => {
    if (!initialJoinCode) return;
    const normalized = initialJoinCode.trim().toUpperCase();
    if (normalized.length < 4) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setJoinCodeInput(normalized);
      if (!room) {
        setLobbyTab("join");
      }
    });
    return () => {
      active = false;
    };
  }, [initialJoinCode, room]);

  const notifyServerMatchPush = async (body: {
    roomCode: string;
    event: "join" | "match";
    actorName?: string;
    titleName?: string;
    itemKey?: string;
  }) => {
    try {
      const token = await getCurrentUserIdToken();
      if (!token) return;
      await fetch("/api/push/match", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
    } catch {
      // Non-blocking best-effort server push
    }
  };

  // Subscribe to Firestore real-time updates for active room
  useEffect(() => {
    if (!activeCode) return;
    const unsubscribe = subscribeToMatchRoom(activeCode, (updated) => {
      if (updated) setRoom(updated);
    });
    return () => unsubscribe();
  }, [activeCode]);

  // Notify host when a guest joins their room in real time
  useEffect(() => {
    if (!room) {
      prevGuestUidRef.current = null;
      return;
    }
    const prevGuest = prevGuestUidRef.current;
    if (
      room.hostUid === user.uid &&
      !prevGuest &&
      room.guestUid &&
      room.guestUid !== user.uid
    ) {
      const guestLabel = room.guestName || (lang === "es" ? "Tu invitado" : "Your guest");
      onMatchNotification?.({
        type: "match_join",
        title:
          lang === "es"
            ? `🎬 ${guestLabel} se unió a tu sala Match`
            : `🎬 ${guestLabel} joined your Match room`,
        body:
          lang === "es"
            ? `Sala ${room.code} lista para deslizar juntos.`
            : `Room ${room.code} is ready to swipe together.`,
        url: `/?match=${encodeURIComponent(room.code)}`,
        tag: `match-join-${room.code}`,
      });
    }
    prevGuestUidRef.current = room.guestUid;
  }, [room, user.uid, lang, onMatchNotification]);

  const commonMatches = useMemo(() => {
    if (!room) return [];
    const guestSet = new Set(room.guestLikes);
    return room.deck.filter((item) => {
      const key = `${item.mediaType}-${item.id}`;
      return room.hostLikes.includes(key) && guestSet.has(key);
    });
  }, [room]);

  // Trigger celebration & PWA alert when a brand-new mutual match happens
  useEffect(() => {
    if (commonMatches.length > prevMatchCountRef.current) {
      const newest = commonMatches[commonMatches.length - 1];
      if (newest && room) {
        Promise.resolve().then(() => setCelebratingMatch(newest));
        onMatchNotification?.({
          type: "match_mutual",
          title:
            lang === "es"
              ? `💛 ¡MATCH en Sala ${room.code}!`
              : `💛 IT'S A MATCH in Room ${room.code}!`,
          body:
            lang === "es"
              ? `Ambos eligieron "${newest.title}" para ver hoy.`
              : `You both picked "${newest.title}" for tonight.`,
          url: `/?match=${encodeURIComponent(room.code)}`,
          tag: `match-mutual-${room.code}-${newest.mediaType}-${newest.id}`,
        });
      }
    }
    prevMatchCountRef.current = commonMatches.length;
  }, [commonMatches, room, lang, onMatchNotification]);

  const handleCreateRoom = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/match-deck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mood,
          mediaType,
          maxRuntime,
          lang,
          kids: kidsMode,
        }),
      });
      if (!res.ok) throw new Error("DECK_FAILED");
      const data = (await res.json()) as { deck: CatalogItem[] };
      if (!data.deck || data.deck.length === 0) throw new Error("EMPTY_DECK");

      const created = await createMatchRoom(
        user.uid,
        displayName,
        { mood, mediaType, maxRuntime },
        data.deck
      );
      prevMatchCountRef.current = 0;
      setRoom(created);
      setActiveCode(created.code);
    } catch {
      setError(
        lang === "es"
          ? "No pudimos crear la sala. Inténtalo de nuevo."
          : "Could not create the room. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (cleaned.length < 4) return;
    setError(null);
    setBusy(true);
    try {
      const joined = await joinMatchRoom(cleaned, user.uid, displayName);
      const guestSet = new Set(joined.guestLikes);
      const initialMatches = joined.deck.filter((item) => {
        const key = `${item.mediaType}-${item.id}`;
        return joined.hostLikes.includes(key) && guestSet.has(key);
      }).length;
      prevMatchCountRef.current = initialMatches;
      prevGuestUidRef.current = joined.guestUid;
      setRoom(joined);
      setActiveCode(joined.code);
      if (joined.guestUid === user.uid && joined.hostUid !== user.uid) {
        void notifyServerMatchPush({
          roomCode: joined.code,
          event: "join",
          actorName: displayName,
        });
      }
    } catch (err) {
      const msg = (err as Error)?.message;
      if (msg === "ROOM_NOT_FOUND") setError(t.match.roomNotFound);
      else if (msg === "ROOM_FULL") setError(t.match.roomFull);
      else
        setError(
          lang === "es"
            ? "No pudimos unirte a la sala. Verifica el código."
            : "Could not join room. Check the code."
        );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    const url = `${window.location.origin}/?match=${room.code}`;
    const shareText =
      lang === "es"
        ? `¡Únete a mi sala de Match de películas en SigmaIMDb! Código: ${room.code} — ${url}`
        : `Join my SigmaIMDb Movie Match room! Code: ${room.code} — ${url}`;

    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title: `SigmaIMDb Match · ${room.code}`, text: shareText, url });
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const isHost = room?.hostUid === user.uid;
  const myLikes = room ? (isHost ? room.hostLikes : room.guestLikes) : [];
  const myPasses = room ? (isHost ? room.hostPasses : room.guestPasses) : [];
  const myAnswered = new Set([...myLikes, ...myPasses]);
  const remainingCards = room
    ? room.deck.filter((item) => !myAnswered.has(`${item.mediaType}-${item.id}`))
    : [];
  const currentCard = remainingCards[0] ?? null;
  const swipedCount = room ? room.deck.length - remainingCards.length : 0;

  const handleSwipe = async (liked: boolean) => {
    if (!room || !currentCard) return;
    const key = `${currentCard.mediaType}-${currentCard.id}`;
    const hasPartner = Boolean(room.guestUid);
    setDragX(0);
    await recordMatchSwipe(room, user.uid, key, liked);
    // Let the server authoritatively verify mutual-match state in Firestore
    // (eliminates simultaneous-swipe race conditions between host & guest).
    if (liked && hasPartner) {
      void notifyServerMatchPush({
        roomCode: room.code,
        event: "match",
        titleName: currentCard.title,
        itemKey: key,
      });
    }
  };

  // =========================================================================
  // LOBBY VIEW (Create or Join Room)
  // =========================================================================
  if (!room) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 px-4 pt-28 pb-24 sm:px-8">
        <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_60%_at_50%_0%,rgba(245,197,24,0.14),transparent_70%)]" />

          <div className="relative z-10 space-y-6">
            <div className="text-center">
              <span className="imdb-badge inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] uppercase">
                <Users className="h-3.5 w-3.5" />
                <span>{t.match.badge}</span>
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {t.match.title}
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-sm text-white/65">{t.match.subtitle}</p>
            </div>

            {/* Mode Switcher */}
            <div className="flex justify-center">
              <div className="inline-flex rounded-full bg-white/6 p-1 ring-1 ring-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setLobbyTab("create");
                    setError(null);
                  }}
                  className={`rounded-full px-5 py-2 text-xs font-extrabold transition ${
                    lobbyTab === "create"
                      ? "bg-[#f5c518] text-[#09090d]"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  {t.match.createTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLobbyTab("join");
                    setError(null);
                  }}
                  className={`rounded-full px-5 py-2 text-xs font-extrabold transition ${
                    lobbyTab === "join"
                      ? "bg-[#f5c518] text-[#09090d]"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  {t.match.joinTab}
                </button>
              </div>
            </div>

            {lobbyTab === "create" ? (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                    {t.decider.moodLabel}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {MOODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMood(m.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                          mood === m.id
                            ? "bg-[#f5c518] text-[#09090d] shadow-md shadow-[#f5c518]/30"
                            : "bg-white/6 text-white/80 ring-1 ring-white/10 hover:bg-white/12"
                        }`}
                      >
                        <span>{m.emoji}</span>
                        <span>{lang === "es" ? m.labelEs : m.labelEn}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                      {t.decider.timeLabel}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { value: null, label: t.decider.anyTime },
                        { value: 120, label: t.decider.under120 },
                        { value: 150, label: t.decider.under150 },
                      ].map((opt) => (
                        <button
                          key={String(opt.value)}
                          type="button"
                          onClick={() => setMaxRuntime(opt.value)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                            maxRuntime === opt.value
                              ? "bg-[#f5c518] text-[#09090d]"
                              : "bg-white/6 text-white/75 ring-1 ring-white/10"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                      {t.decider.formatLabel}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ["movie", t.decider.moviesOnly],
                          ["tv", t.decider.tvOnly],
                          ["all", t.decider.anyFormat],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setMediaType(val)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                            mediaType === val
                              ? "bg-[#f5c518] text-[#09090d]"
                              : "bg-white/6 text-white/75 ring-1 ring-white/10"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl bg-red-500/15 px-4 py-2.5 text-xs font-semibold text-red-300 ring-1 ring-red-400/30">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateRoom}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#f5c518] py-3.5 text-sm font-extrabold text-[#09090d] shadow-[0_12px_32px_rgba(245,197,24,0.35)] transition hover:bg-[#ffcf2e] disabled:opacity-55"
                >
                  <Flame className="h-4 w-4" />
                  <span>{busy ? t.match.creating : t.match.createButton}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleJoinRoom} className="mx-auto max-w-sm space-y-4">
                <input
                  type="text"
                  maxLength={8}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder={t.match.roomCodePlaceholder}
                  className="w-full rounded-2xl bg-[#0a0a11] px-5 py-4 text-center text-2xl font-black tracking-[0.35em] text-[#f5c518] uppercase placeholder:tracking-normal placeholder:text-base placeholder:font-semibold placeholder:text-white/35 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#f5c518]"
                />

                {error && (
                  <p className="rounded-xl bg-red-500/15 px-4 py-2.5 text-center text-xs font-semibold text-red-300 ring-1 ring-red-400/30">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || joinCodeInput.trim().length < 4}
                  className="w-full rounded-full bg-[#f5c518] py-3.5 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e] disabled:opacity-50"
                >
                  {busy ? t.match.joining : t.match.joinButton}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE ROOM VIEW (Real-Time Swiping + Matches)
  // =========================================================================
  const roomMood = getMoodById(room.mood);
  const partnerName = isHost ? room.guestName : room.hostName;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-24 pb-24 sm:px-8 sm:pt-28">
      {/* Room Status Header */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-2xl bg-[#f5c518] px-4 py-2 text-center text-[#09090d] shadow-lg shadow-[#f5c518]/25">
            <p className="text-[9px] font-black uppercase tracking-widest opacity-70">CODE</p>
            <p className="text-lg font-black tracking-[0.2em] leading-none">{room.code}</p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span
                className={`h-2 w-2 rounded-full ${
                  partnerName ? "bg-emerald-400 animate-pulse" : "bg-[#f5c518] animate-pulse"
                }`}
              />
              <span className={partnerName ? "text-emerald-300" : "text-[#f5c518]"}>
                {partnerName
                  ? `${t.match.connectedWith} ${partnerName}`
                  : t.match.waitingPartner}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-white/60">
              {roomMood.emoji} {lang === "es" ? roomMood.labelEs : roomMood.labelEn} ·{" "}
              {swipedCount} {t.match.progressLabel} {room.deck.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f5c518]/15 px-4 py-2 text-xs font-extrabold text-[#f5c518] ring-1 ring-[#f5c518]/40 transition hover:bg-[#f5c518] hover:text-[#09090d]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
            <span>{copied ? t.match.copiedInvite : t.match.shareCode}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRoom(null);
              setActiveCode(null);
              setCelebratingMatch(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-xs font-bold text-white/75 ring-1 ring-white/12 hover:bg-red-500/20 hover:text-red-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.match.leaveRoom}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Stage: Swipe Deck + Common Matches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Swipe Card Deck */}
        <div className="flex flex-col items-center lg:col-span-7">
          {currentCard ? (
            <div className="w-full max-w-md space-y-5">
              <div
                onPointerDown={(e) => {
                  dragStartRef.current = e.clientX;
                }}
                onPointerMove={(e) => {
                  if (dragStartRef.current === null) return;
                  setDragX(e.clientX - dragStartRef.current);
                }}
                onPointerUp={() => {
                  if (dragX > 90) {
                    void handleSwipe(true);
                  } else if (dragX < -90) {
                    void handleSwipe(false);
                  } else {
                    setDragX(0);
                  }
                  dragStartRef.current = null;
                }}
                onPointerCancel={() => {
                  dragStartRef.current = null;
                  setDragX(0);
                }}
                style={{
                  transform: `translateX(${dragX}px) rotate(${dragX * 0.04}deg)`,
                  touchAction: "pan-y",
                }}
                className="relative select-none overflow-hidden rounded-[28px] bg-[#12121b] shadow-[0_28px_80px_rgba(0,0,0,0.85)] ring-1 ring-white/15 transition-transform duration-150 cursor-grab active:cursor-grabbing"
              >
                <div className="relative h-[470px] w-full bg-[#0c0c14] sm:h-[510px]">
                  <img
                    key={`${currentCard.mediaType}-${currentCard.id}`}
                    src={currentCard.posterUrl}
                    alt={currentCard.title}
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090f] via-[#09090f]/35 to-transparent" />

                  {/* Swipe Stamps */}
                  {dragX > 30 && (
                    <div className="absolute left-5 top-6 -rotate-12 rounded-xl border-4 border-emerald-400 bg-emerald-400/20 px-4 py-1 text-xl font-black text-emerald-300 backdrop-blur-sm">
                      YES ♥
                    </div>
                  )}
                  {dragX < -30 && (
                    <div className="absolute right-5 top-6 rotate-12 rounded-xl border-4 border-red-400 bg-red-500/20 px-4 py-1 text-xl font-black text-red-300 backdrop-blur-sm">
                      NOPE ✕
                    </div>
                  )}

                  {/* Rating badge */}
                  <div className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-xl bg-black/75 px-3 py-1.5 text-xs font-extrabold text-[#f5c518] backdrop-blur-md ring-1 ring-white/15">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    <span>{currentCard.rating.toFixed(1)}</span>
                  </div>

                  {/* Card Info */}
                  <div className="absolute inset-x-0 bottom-0 space-y-2 p-6">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span className="rounded bg-[#f5c518] px-2 py-0.5 text-[10px] font-black uppercase text-[#09090d]">
                        {currentCard.mediaType === "tv" ? t.hero.tv : t.hero.movie}
                      </span>
                      <span className="text-white/80">{currentCard.releaseYear}</span>
                    </div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-white">
                      {currentCard.title}
                    </h2>
                    <p className="line-clamp-3 text-xs leading-relaxed text-white/75">
                      {currentCard.overview}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => handleSwipe(false)}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15 text-red-300 ring-1 ring-red-400/40 transition hover:scale-105 hover:bg-red-500 hover:text-white"
                  aria-label={t.match.passBtn}
                  title={t.match.passBtn}
                >
                  <X className="h-7 w-7 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={() => onWatchTrailer(currentCard)}
                  className="inline-flex h-12 items-center gap-1.5 rounded-full bg-white/10 px-4 text-xs font-extrabold text-white ring-1 ring-white/15 transition hover:bg-white/20"
                >
                  <Play className="h-4 w-4 fill-current text-[#f5c518]" />
                  <span>{t.match.trailerBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwipe(true)}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] shadow-[0_0_28px_rgba(245,197,24,0.5)] transition hover:scale-105 hover:bg-[#ffcf2e]"
                  aria-label={t.match.likeBtn}
                  title={t.match.likeBtn}
                >
                  <Heart className="h-7 w-7 fill-current" />
                </button>
              </div>
            </div>
          ) : (
            <div className="glass-panel flex w-full max-w-md flex-col items-center justify-center rounded-3xl p-10 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518]/15 text-[#f5c518] ring-1 ring-[#f5c518]/35">
                <Sparkles className="h-7 w-7" />
              </div>
              <p className="text-base font-extrabold text-white">{t.match.finishedDeck}</p>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-5 py-2.5 text-xs font-extrabold text-[#09090d]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copied ? t.match.copiedInvite : t.match.shareCode}</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Live Common Matches List */}
        <div className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 fill-[#f5c518] text-[#f5c518]" />
              <h2 className="text-base font-extrabold text-white">
                {t.match.commonMatches} ({commonMatches.length})
              </h2>
            </div>
          </div>

          {commonMatches.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.03] p-6 text-center text-xs leading-relaxed text-white/55 ring-1 ring-white/8">
              {t.match.noMatchesYet}
            </div>
          ) : (
            <div className="space-y-3">
              {commonMatches.map((m) => (
                <div
                  key={`${m.mediaType}-${m.id}`}
                  className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-2.5 ring-1 ring-[#f5c518]/35"
                >
                  <img
                    src={m.posterUrl}
                    alt={m.title}
                    className="h-16 w-11 flex-shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-white">{m.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/60">
                      <span className="inline-flex items-center gap-0.5 text-[#f5c518]">
                        <Star className="h-3 w-3 fill-current" />
                        {m.rating.toFixed(1)}
                      </span>
                      <span>· {m.releaseYear}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onWatchTrailer(m)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] transition hover:bg-[#ffcf2e]"
                      title={t.match.trailerBtn}
                    >
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(m)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                      title={t.hero.moreInfo}
                    >
                      <Info className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* IT'S A MATCH Celebration Overlay */}
      {celebratingMatch && (
        <div
          onClick={() => setCelebratingMatch(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-5 rounded-3xl bg-[#12121b] p-6 text-center shadow-2xl ring-2 ring-[#f5c518]"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] shadow-[0_0_32px_rgba(245,197,24,0.65)]">
              <Heart className="h-7 w-7 fill-current" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-[#f5c518]">
                {t.match.itsAMatch}
              </p>
              <h3 className="mt-1 text-2xl font-extrabold text-white">
                {celebratingMatch.title}
              </h3>
              <p className="mt-1 text-xs text-white/65">{t.match.bothLiked}</p>
            </div>

            <img
              src={celebratingMatch.backdropUrl}
              alt={celebratingMatch.title}
              className="aspect-video w-full rounded-2xl object-cover ring-1 ring-white/15"
            />

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const chosen = celebratingMatch;
                  setCelebratingMatch(null);
                  onWatchTrailer(chosen);
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#f5c518] py-3 text-sm font-extrabold text-[#09090d]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t.decider.watchTrailer}</span>
              </button>
              <button
                type="button"
                onClick={() => setCelebratingMatch(null)}
                className="rounded-full bg-white/10 px-4 py-3 text-xs font-bold text-white"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
