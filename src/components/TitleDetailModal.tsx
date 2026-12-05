"use client";

import { useEffect, useState } from "react";
import {
  Award,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Film,
  FolderPlus,
  Play,
  Plus,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type {
  CatalogItem,
  LanguageCode,
  MediaType,
  SharedList,
  TitleDetail,
  WatchedEntry,
} from "@/lib/types";
import { MediaCard } from "./MediaCard";

interface TitleDetailModalProps {
  mediaType: MediaType;
  id: number;
  lang: LanguageCode;
  isInWatchlist: (item: CatalogItem) => boolean;
  onToggleWatchlist: (item: CatalogItem) => void;
  watchedEntry?: WatchedEntry | null;
  onSaveWatched?: (detail: TitleDetail, userRating?: number) => void;
  onRemoveWatched?: (mediaType: MediaType, id: number) => void;
  hasReleaseReminder?: boolean;
  onToggleReleaseReminder?: (item: CatalogItem) => void;
  sharedLists?: SharedList[];
  onToggleInSharedList?: (listId: string, item: CatalogItem) => void;
  onOpenPlayer: (item: CatalogItem, detail?: TitleDetail) => void;
  onSelectRelated: (item: CatalogItem) => void;
  onClose: () => void;
}

export function TitleDetailModal({
  mediaType,
  id,
  lang,
  isInWatchlist,
  onToggleWatchlist,
  watchedEntry,
  onSaveWatched,
  onRemoveWatched,
  hasReleaseReminder,
  onToggleReleaseReminder,
  sharedLists,
  onToggleInSharedList,
  onOpenPlayer,
  onSelectRelated,
  onClose,
}: TitleDetailModalProps) {
  const t = UI_TEXT[lang];
  const [detail, setDetail] = useState<TitleDetail | null>(null);
  const [muted, setMuted] = useState(true);
  const [relatedTab, setRelatedTab] = useState<"recommended" | "similar">("recommended");
  const [showListPicker, setShowListPicker] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/title/${mediaType}/${id}?lang=${lang}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: TitleDetail | null) => {
        if (data) setDetail(data);
      })
      .catch(() => {});

    return () => controller.abort();
  }, [mediaType, id, lang]);

  const loading = !detail || detail.id !== id || detail.mediaType !== mediaType;

  const relatedItems =
    detail == null
      ? []
      : relatedTab === "recommended"
        ? detail.recommendations.length > 0
          ? detail.recommendations
          : detail.similar
        : detail.similar.length > 0
          ? detail.similar
          : detail.recommendations;

  const saved = detail ? isInWatchlist(detail) : false;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 px-3 py-6 backdrop-blur-md sm:px-6 sm:py-10"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={detail?.title ?? t.modal.loadingDetail}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl overflow-hidden rounded-3xl bg-[#101018] shadow-[0_28px_90px_rgba(0,0,0,0.85)] ring-1 ring-white/12"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t.modal.close}
          className="absolute right-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-[#f5c518] hover:text-[#09090d]"
        >
          <X className="h-5 w-5" />
        </button>

        {loading || !detail ? (
          <div className="flex min-h-[460px] flex-col items-center justify-center gap-3 p-10 text-sm text-white/65">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f5c518]/25 border-t-[#f5c518]" />
            <span>{t.modal.loadingDetail}</span>
          </div>
        ) : (
          <>
            {/* Top Artwork + SigmaPlay Background YouTube Trailer Preview */}
            <div className="relative aspect-video w-full overflow-hidden bg-black">
              <img
                src={detail.backdropUrl}
                alt={detail.title}
                className="absolute inset-0 h-full w-full object-cover"
              />

              {detail.trailerKey && (
                <iframe
                  key={`${detail.trailerKey}-${muted ? "m" : "u"}`}
                  src={`https://www.youtube.com/embed/${detail.trailerKey}?autoplay=1&mute=${
                    muted ? 1 : 0
                  }&controls=0&loop=1&playlist=${detail.trailerKey}&rel=0&modestbranding=1`}
                  title={`${detail.title} Trailer Preview`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-[1.15] border-0 opacity-90"
                />
              )}

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101018] via-[#101018]/35 to-black/30" />

              {detail.trailerKey && (
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? t.modal.unmute : t.modal.mute}
                  title={muted ? t.modal.unmute : t.modal.mute}
                  className="absolute bottom-5 right-5 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/25 backdrop-blur-md transition hover:bg-[#f5c518] hover:text-[#09090d]"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              )}

              <div className="absolute inset-x-0 bottom-0 z-10 p-6 pr-20 sm:p-8 sm:pr-24">
                {detail.tagline && (
                  <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#f5c518]">
                    {detail.tagline}
                  </p>
                )}
                <h2 className="text-2xl font-extrabold tracking-tight text-white drop-shadow sm:text-4xl">
                  {detail.title}
                </h2>
              </div>
            </div>

            {/* Body */}
            <div className="space-y-6 p-6 sm:p-8">
              {/* Primary Action Bar */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenPlayer(detail, detail)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-6 py-2.5 text-sm font-extrabold text-[#09090d] shadow-[0_8px_24px_rgba(245,197,24,0.38)] transition hover:bg-[#ffcf2e]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{t.modal.watchTrailer}</span>
                </button>

                {!detail.trailerKey && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-xs font-semibold text-white/55">
                    <Film className="h-3.5 w-3.5" />
                    {t.modal.noTrailer}
                  </span>
                )}

                {detail.imdbUrl && (
                  <a
                    href={detail.imdbUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#f5c518]/15 px-5 py-2.5 text-sm font-extrabold text-[#f5c518] ring-1 ring-[#f5c518]/50 transition hover:bg-[#f5c518] hover:text-[#09090d]"
                  >
                    <span>{t.modal.openImdb}</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => onToggleWatchlist(detail)}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition ${
                    saved
                      ? "bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40"
                      : "bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/18"
                  }`}
                >
                  {saved ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  <span>{saved ? t.modal.removeFromList : t.modal.addToList}</span>
                </button>

                {onSaveWatched && (
                  <button
                    type="button"
                    onClick={() => {
                      if (watchedEntry && onRemoveWatched) {
                        onRemoveWatched(detail.mediaType, detail.id);
                      } else {
                        onSaveWatched(detail);
                      }
                    }}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition ${
                      watchedEntry
                        ? "bg-[#f5c518]/20 text-[#f5c518] ring-1 ring-[#f5c518]/50"
                        : "bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/18"
                    }`}
                  >
                    {watchedEntry ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4 text-[#f5c518]" />
                    )}
                    <span>
                      {watchedEntry
                        ? watchedEntry.userRating
                          ? `${t.watched.watchedDone} · ★ ${watchedEntry.userRating}`
                          : t.watched.watchedDone
                        : t.watched.markWatched}
                    </span>
                  </button>
                )}

                {onToggleReleaseReminder && (
                  <button
                    type="button"
                    onClick={() => onToggleReleaseReminder(detail)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition ${
                      hasReleaseReminder
                        ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/50"
                        : "bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/18"
                    }`}
                  >
                    {hasReleaseReminder ? (
                      <BellRing className="h-4 w-4 text-[#f5c518]" />
                    ) : (
                      <Bell className="h-4 w-4 text-[#f5c518]" />
                    )}
                    <span>
                      {hasReleaseReminder
                        ? t.watched.reminderActive
                        : t.watched.remindRelease}
                    </span>
                  </button>
                )}

                {onToggleInSharedList && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowListPicker((p) => !p)}
                      className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-bold text-white ring-1 ring-white/15 transition hover:bg-white/18"
                    >
                      <FolderPlus className="h-4 w-4 text-[#f5c518]" />
                      <span>{t.lists.addToCollection}</span>
                    </button>

                    {showListPicker && (
                      <div className="glass-panel absolute left-0 top-12 z-30 w-64 space-y-1.5 rounded-2xl p-3 shadow-2xl ring-1 ring-white/15">
                        {sharedLists && sharedLists.length > 0 ? (
                          sharedLists.map((list) => {
                            const inList = list.items.some(
                              (i) => i.id === detail.id && i.mediaType === detail.mediaType
                            );
                            return (
                              <button
                                key={list.id}
                                type="button"
                                onClick={() => onToggleInSharedList(list.id, detail)}
                                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                                  inList
                                    ? "bg-[#f5c518]/18 text-[#f5c518]"
                                    : "text-white/85 hover:bg-white/10"
                                }`}
                              >
                                <span className="truncate">
                                  {list.emoji} {list.title}
                                </span>
                                {inList ? (
                                  <Check className="h-3.5 w-3.5 flex-shrink-0" />
                                ) : (
                                  <Plus className="h-3.5 w-3.5 flex-shrink-0 text-white/50" />
                                )}
                              </button>
                            );
                          })
                        ) : (
                          <p className="px-2 py-2 text-xs leading-relaxed text-white/60">
                            {t.lists.noListsYetHint}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Personal Star Rating Strip (1-10) when marked as Watched */}
              {watchedEntry && onSaveWatched && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f5c518]/10 px-4 py-3 ring-1 ring-[#f5c518]/30">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#f5c518]">
                      {t.watched.yourScore}:
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
                        const active = watchedEntry.userRating === score;
                        return (
                          <button
                            key={score}
                            type="button"
                            onClick={() => onSaveWatched(detail, score)}
                            className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold transition ${
                              active
                                ? "bg-[#f5c518] text-[#09090d] shadow-sm shadow-[#f5c518]/40"
                                : "bg-black/40 text-white/75 hover:bg-white/15 hover:text-white"
                            }`}
                          >
                            {score}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {onRemoveWatched && (
                    <button
                      type="button"
                      onClick={() => onRemoveWatched(detail.mediaType, detail.id)}
                      className="text-xs font-bold text-white/55 hover:text-red-300"
                    >
                      {t.watched.removeWatched}
                    </button>
                  )}
                </div>
              )}

              {/* Ratings & Metadata Chips */}
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
                <div className="imdb-badge inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs">
                  <span>{detail.imdbRating ? t.modal.imdbScore : t.modal.tmdbScore}</span>
                  <Star className="h-3.5 w-3.5 fill-[#09090d]" />
                  <span>{detail.imdbRating ?? detail.rating.toFixed(1)} / 10</span>
                </div>

                {detail.imdbVotes && (
                  <span className="rounded-lg bg-white/8 px-2.5 py-1.5 text-white/75">
                    {detail.imdbVotes} {t.modal.votes}
                  </span>
                )}

                {detail.rated && (
                  <span className="rounded-lg bg-white/8 px-2.5 py-1.5 text-white/85 ring-1 ring-white/12">
                    {detail.rated}
                  </span>
                )}

                <span className="rounded-lg bg-white/8 px-2.5 py-1.5 text-white/85">
                  {detail.releaseYear}
                </span>

                {detail.runtime && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-white/85">
                    <Clock className="h-3.5 w-3.5 text-[#f5c518]" />
                    {detail.runtime} {t.modal.minutes}
                  </span>
                )}

                {detail.seasons && (
                  <span className="rounded-lg bg-white/8 px-2.5 py-1.5 text-white/85">
                    {detail.seasons} {t.modal.seasons}
                    {detail.episodes ? ` · ${detail.episodes} ${t.modal.episodes}` : ""}
                  </span>
                )}
              </div>

              {/* Awards Highlight */}
              {detail.awards && (
                <div className="flex items-center gap-2.5 rounded-2xl bg-[#f5c518]/10 px-4 py-3 text-xs font-semibold text-[#f5c518] ring-1 ring-[#f5c518]/25 sm:text-sm">
                  <Award className="h-4 w-4 flex-shrink-0" />
                  <span>{detail.awards}</span>
                </div>
              )}

              {/* Synopsis & Right Metadata */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="space-y-4 md:col-span-2">
                  <p className="text-sm leading-relaxed text-white/85 sm:text-base">
                    {detail.overview}
                  </p>

                  {/* Genres */}
                  {detail.genres.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {detail.genres.map((g) => (
                        <span
                          key={g.id}
                          className="rounded-full bg-white/8 px-3 py-1 text-xs font-semibold text-white/85 ring-1 ring-white/10"
                        >
                          {g.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Side Info */}
                <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4 text-xs ring-1 ring-white/8">
                  {detail.director && (
                    <div>
                      <span className="block font-bold uppercase tracking-wider text-white/45">
                        {t.modal.director}
                      </span>
                      <span className="mt-0.5 block text-sm font-semibold text-white">
                        {detail.director}
                      </span>
                    </div>
                  )}

                  {detail.status && (
                    <div>
                      <span className="block font-bold uppercase tracking-wider text-white/45">
                        {t.modal.status}
                      </span>
                      <span className="mt-0.5 block text-sm font-semibold text-white">
                        {detail.status}
                      </span>
                    </div>
                  )}

                  {detail.watchProviders.length > 0 && (
                    <div>
                      <span className="block font-bold uppercase tracking-wider text-white/45">
                        {t.modal.whereToWatch}
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {detail.watchProviders.map((p) => (
                          <span
                            key={p.id}
                            className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-bold text-white"
                          >
                            {p.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Cast */}
              {detail.cast.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-white/75">
                    {t.modal.cast}
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                    {detail.cast.slice(0, 8).map((actor) => (
                      <div
                        key={actor.id}
                        className="flex items-center gap-2.5 rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-white/8"
                      >
                        {actor.profileUrl ? (
                          <img
                            src={actor.profileUrl}
                            alt={actor.name}
                            className="h-10 w-10 flex-shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#f5c518]/15 text-xs font-extrabold text-[#f5c518]">
                            {actor.name
                              .split(" ")
                              .slice(0, 2)
                              .map((p) => p[0])
                              .join("")}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">{actor.name}</p>
                          <p className="truncate text-[11px] text-white/55">{actor.character}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* More Like This (Recommended / Similar) */}
              {relatedItems.length > 0 && (
                <div className="space-y-4 border-t border-white/10 pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-extrabold text-white">{t.modal.moreLikeThis}</h3>
                    <div className="flex items-center gap-1.5 rounded-full bg-white/6 p-1 ring-1 ring-white/10">
                      <button
                        type="button"
                        onClick={() => setRelatedTab("recommended")}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                          relatedTab === "recommended"
                            ? "bg-[#f5c518] text-[#09090d]"
                            : "text-white/70 hover:text-white"
                        }`}
                      >
                        {t.modal.recommended}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRelatedTab("similar")}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                          relatedTab === "similar"
                            ? "bg-[#f5c518] text-[#09090d]"
                            : "text-white/70 hover:text-white"
                        }`}
                      >
                        {t.modal.similar}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {relatedItems.slice(0, 8).map((item) => (
                      <MediaCard
                        key={`${item.mediaType}-${item.id}`}
                        item={item}
                        lang={lang}
                        inWatchlist={isInWatchlist(item)}
                        onSelect={onSelectRelated}
                        onPlayTrailer={(rel) => onOpenPlayer(rel)}
                        onToggleWatchlist={onToggleWatchlist}
                        compact
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
