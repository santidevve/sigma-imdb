"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Award,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Film,
  Minimize2,
  Play,
  Plus,
  Search,
  Star,
  X,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type {
  CatalogItem,
  LanguageCode,
  MediaType,
  TitleDetail,
  WatchedEntry,
} from "@/lib/types";
import { MediaCard } from "./MediaCard";

interface TrailerPlayerViewProps {
  item: CatalogItem;
  detail: TitleDetail | null;
  loading: boolean;
  selectedVideoKey: string | null;
  onSelectVideoKey: (key: string) => void;
  lang: LanguageCode;
  isInWatchlist: (item: CatalogItem) => boolean;
  onToggleWatchlist: (item: CatalogItem) => void;
  watchedEntry?: WatchedEntry | null;
  onSaveWatched?: (item: CatalogItem, detail: TitleDetail | null, userRating?: number) => void;
  onRemoveWatched?: (mediaType: MediaType, id: number) => void;
  hasReleaseReminder?: boolean;
  onToggleReleaseReminder?: (item: CatalogItem) => void;
  onPlayRelated: (item: CatalogItem) => void;
  onSelectRelatedInfo: (item: CatalogItem) => void;
  onBack: () => void;
  onClosePlayer: () => void;
}

export function TrailerPlayerView({
  item,
  detail,
  loading,
  selectedVideoKey,
  onSelectVideoKey,
  lang,
  isInWatchlist,
  onToggleWatchlist,
  watchedEntry,
  onSaveWatched,
  onRemoveWatched,
  hasReleaseReminder,
  onToggleReleaseReminder,
  onPlayRelated,
  onSelectRelatedInfo,
  onBack,
  onClosePlayer,
}: TrailerPlayerViewProps) {
  const t = UI_TEXT[lang];
  const [relatedTab, setRelatedTab] = useState<"recommended" | "similar">("recommended");

  const activeData = detail ?? item;
  const videos = detail?.videos ?? [];
  const activeKey = selectedVideoKey ?? detail?.trailerKey ?? videos[0]?.key ?? null;
  const activeVideo = videos.find((v) => v.key === activeKey) ?? videos[0] ?? null;

  const saved = isInWatchlist(activeData);
  const imdbUrl =
    detail?.imdbUrl ??
    (activeData.imdbId ? `https://www.imdb.com/title/${activeData.imdbId}/` : null);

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

  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${activeData.title} ${activeData.releaseYear !== "—" ? activeData.releaseYear : ""} official trailer`
  )}`;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 pt-28 pb-20 sm:px-8 lg:px-10">
      {/* Top SigmaPlay-style Player Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-4 py-2 text-xs font-bold text-white ring-1 ring-white/12 transition hover:bg-[#f5c518] hover:text-[#09090d] sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.player.back}</span>
          </button>

          <div className="inline-flex items-center gap-2 rounded-full bg-[#f5c518]/12 px-3.5 py-1.5 text-[11px] font-extrabold tracking-wider text-[#f5c518] ring-1 ring-[#f5c518]/30">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#f5c518]" />
            <span>{t.player.nowPlaying}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeKey && (
            <a
              href={`https://www.youtube.com/watch?v=${activeKey}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-xs font-bold text-white/90 ring-1 ring-white/12 transition hover:bg-white/15"
            >
              <span>{t.modal.watchOnYoutube}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={onBack}
            title={t.player.minimize}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-xs font-bold text-white/85 ring-1 ring-white/12 transition hover:bg-[#f5c518] hover:text-[#09090d]"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.player.minimize}</span>
          </button>

          <button
            type="button"
            onClick={onClosePlayer}
            title={t.player.closePlayer}
            aria-label={t.player.closePlayer}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-white/80 ring-1 ring-white/12 transition hover:bg-red-500/80 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Cinema Video Container */}
      <div className="relative aspect-video w-full overflow-hidden rounded-3xl bg-black shadow-[0_28px_90px_rgba(0,0,0,0.85)] ring-1 ring-[#f5c518]/30">
        {loading && !activeKey ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-sm text-white/65">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f5c518]/25 border-t-[#f5c518]" />
            <span>{t.modal.loadingDetail}</span>
          </div>
        ) : activeKey ? (
          <iframe
            key={activeKey}
            src={`https://www.youtube.com/embed/${activeKey}?autoplay=1&rel=0&modestbranding=1`}
            title={`${activeData.title} — ${activeVideo?.name ?? "Trailer"}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : (
          <div className="relative flex h-full w-full items-center justify-center">
            <img
              src={activeData.backdropUrl}
              alt={activeData.title}
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
            <div className="relative z-10 max-w-md space-y-4 px-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518]/15 text-[#f5c518] ring-1 ring-[#f5c518]/35">
                <Film className="h-7 w-7" />
              </div>
              <p className="text-sm font-semibold text-white/85">{t.player.trailerUnavailable}</p>
              <a
                href={youtubeSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-5 py-2.5 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
              >
                <Search className="h-4 w-4" />
                <span>{t.player.searchYoutube}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Multi-Video Switcher (Official Trailer, Teaser, Clips...) */}
      {videos.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-white/55">
            {t.player.videosAvailable} ({videos.length})
          </p>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {videos.map((video) => {
              const selected = video.key === activeKey;
              return (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => onSelectVideoKey(video.key)}
                  className={`flex flex-shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-left text-xs font-bold transition ${
                    selected
                      ? "bg-[#f5c518] text-[#09090d] shadow-[0_8px_24px_rgba(245,197,24,0.3)]"
                      : "bg-white/6 text-white/80 ring-1 ring-white/10 hover:bg-white/12 hover:text-white"
                  }`}
                >
                  <Play className="h-3.5 w-3.5 flex-shrink-0 fill-current" />
                  <span className="max-w-[220px] truncate">{video.name}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      selected ? "bg-black/15 text-[#09090d]" : "bg-white/10 text-white/65"
                    }`}
                  >
                    {video.type}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      selected ? "bg-black/15 text-[#09090d]" : "bg-[#f5c518]/15 text-[#f5c518]"
                    }`}
                  >
                    {video.language}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Title Metadata Panel (SigmaPlay layout below player) */}
      <div className="glass-panel space-y-6 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            {detail?.tagline && (
              <p className="text-xs font-bold uppercase tracking-widest text-[#f5c518]">
                {detail.tagline}
              </p>
            )}
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {activeData.title}
            </h1>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-semibold">
              <div className="imdb-badge inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs">
                <span>{detail?.imdbRating ? t.modal.imdbScore : t.modal.tmdbScore}</span>
                <Star className="h-3.5 w-3.5 fill-[#09090d]" />
                <span>{detail?.imdbRating ?? activeData.rating.toFixed(1)} / 10</span>
              </div>

              {detail?.imdbVotes && (
                <span className="rounded-lg bg-white/8 px-2.5 py-1.5 text-white/75">
                  {detail.imdbVotes} {t.modal.votes}
                </span>
              )}

              {detail?.rated && (
                <span className="rounded-lg bg-white/8 px-2.5 py-1.5 text-white/85 ring-1 ring-white/12">
                  {detail.rated}
                </span>
              )}

              <span className="rounded-lg bg-white/8 px-2.5 py-1.5 text-white/85">
                {activeData.releaseYear}
              </span>

              {(detail?.runtime ?? activeData.runtime) && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-white/85">
                  <Clock className="h-3.5 w-3.5 text-[#f5c518]" />
                  {detail?.runtime ?? activeData.runtime} {t.modal.minutes}
                </span>
              )}

              {detail?.seasons && (
                <span className="rounded-lg bg-white/8 px-2.5 py-1.5 text-white/85">
                  {detail.seasons} {t.modal.seasons}
                  {detail.episodes ? ` · ${detail.episodes} ${t.modal.episodes}` : ""}
                </span>
              )}

              <span className="rounded-lg bg-white/8 px-2.5 py-1.5 uppercase text-white/75">
                {activeData.originalLanguage}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {imdbUrl && (
              <a
                href={imdbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-5 py-2.5 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/25 transition hover:bg-[#ffcf2e]"
              >
                <span>{t.modal.openImdb}</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            )}

            <button
              type="button"
              onClick={() => onToggleWatchlist(activeData)}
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
                    onRemoveWatched(activeData.mediaType, activeData.id);
                  } else {
                    onSaveWatched(activeData, detail);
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
                onClick={() => onToggleReleaseReminder(activeData)}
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
          </div>
        </div>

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
                      onClick={() => onSaveWatched(activeData, detail, score)}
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
                onClick={() => onRemoveWatched(activeData.mediaType, activeData.id)}
                className="text-xs font-bold text-white/55 hover:text-red-300"
              >
                {t.watched.removeWatched}
              </button>
            )}
          </div>
        )}

        {detail?.awards && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-[#f5c518]/10 px-4 py-3 text-xs font-semibold text-[#f5c518] ring-1 ring-[#f5c518]/25 sm:text-sm">
            <Award className="h-4 w-4 flex-shrink-0" />
            <span>{detail.awards}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-4 md:col-span-2">
            <p className="text-sm leading-relaxed text-white/85 sm:text-base">
              {activeData.overview}
            </p>

            {detail && detail.genres.length > 0 && (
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

          <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4 text-xs ring-1 ring-white/8">
            {detail?.director && (
              <div>
                <span className="block font-bold uppercase tracking-wider text-white/45">
                  {t.modal.director}
                </span>
                <span className="mt-0.5 block text-sm font-semibold text-white">
                  {detail.director}
                </span>
              </div>
            )}
            {detail?.status && (
              <div>
                <span className="block font-bold uppercase tracking-wider text-white/45">
                  {t.modal.status}
                </span>
                <span className="mt-0.5 block text-sm font-semibold text-white">
                  {detail.status}
                </span>
              </div>
            )}
            {detail && detail.watchProviders.length > 0 && (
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
        {detail && detail.cast.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-white/65">
              {t.modal.cast}
            </h2>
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
      </div>

      {/* More Like This (Recommended / Similar) */}
      {relatedItems.length > 0 && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="h-6 w-1.5 rounded-full bg-[#f5c518]" />
              <h2 className="text-lg font-extrabold text-white sm:text-xl">
                {t.modal.moreLikeThis}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 rounded-full bg-white/6 p-1 ring-1 ring-white/10">
              <button
                type="button"
                onClick={() => setRelatedTab("recommended")}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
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
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  relatedTab === "similar"
                    ? "bg-[#f5c518] text-[#09090d]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                {t.modal.similar}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {relatedItems.slice(0, 10).map((rel) => (
              <MediaCard
                key={`${rel.mediaType}-${rel.id}`}
                item={rel}
                lang={lang}
                inWatchlist={isInWatchlist(rel)}
                onSelect={onSelectRelatedInfo}
                onPlayTrailer={onPlayRelated}
                onToggleWatchlist={onToggleWatchlist}
                compact
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
