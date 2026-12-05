"use client";

import { useMemo } from "react";
import { Award, BarChart3, Clock, Film, Sparkles, Star, Trophy } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import { computeYearInCinemaStats } from "@/lib/stats";
import type { LanguageCode, UserProfile } from "@/lib/types";

interface YearInCinemaCardProps {
  profile: UserProfile;
  lang: LanguageCode;
  onOpenFriendQuiz: () => void;
}

export function YearInCinemaCard({
  profile,
  lang,
  onOpenFriendQuiz,
}: YearInCinemaCardProps) {
  const t = UI_TEXT[lang];
  const stats = useMemo(() => computeYearInCinemaStats(profile, lang), [profile, lang]);

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12">
      <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_0%_0%,rgba(245,197,24,0.12),transparent_70%)]" />

        {/* Header */}
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="imdb-badge inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[10px] uppercase">
                <BarChart3 className="h-3 w-3" />
                <span>
                  {t.yearStats.badge} · {stats.year}
                </span>
              </span>
              {stats.isPreview && (
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-white/75 ring-1 ring-white/15">
                  {t.yearStats.previewBadge}
                </span>
              )}
            </div>
            <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {t.yearStats.title}
            </h2>
            {stats.isPreview && (
              <p className="max-w-2xl text-xs leading-relaxed text-white/60">
                {t.yearStats.previewNote}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenFriendQuiz}
            className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-4 py-2 text-xs font-extrabold text-[#09090d] shadow-md shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>{t.friendQuiz.ctaButton}</span>
          </button>
        </div>

        {/* 3 KPIs */}
        <div className="relative z-10 mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
            <div className="flex items-center justify-between text-xs font-bold text-white/55">
              <span>{t.yearStats.hoursWatched}</span>
              <Clock className="h-4 w-4 text-[#f5c518]" />
            </div>
            <p className="mt-2 text-3xl font-black tracking-tight text-white">
              {stats.totalHours.toFixed(1)}{" "}
              <span className="text-base font-extrabold text-[#f5c518]">h</span>
            </p>
            <p className="mt-0.5 text-[11px] text-white/50">
              {stats.totalMinutes.toLocaleString()} {t.modal.minutes}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
            <div className="flex items-center justify-between text-xs font-bold text-white/55">
              <span>{t.yearStats.titlesWatched}</span>
              <Film className="h-4 w-4 text-[#f5c518]" />
            </div>
            <p className="mt-2 text-3xl font-black tracking-tight text-white">
              {stats.totalTitles}
            </p>
            <p className="mt-0.5 text-[11px] text-white/50">
              {stats.moviesCount} {t.yearStats.moviesLabel} · {stats.tvCount}{" "}
              {t.yearStats.tvLabel}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
            <div className="flex items-center justify-between text-xs font-bold text-white/55">
              <span>{t.yearStats.avgRating}</span>
              <Star className="h-4 w-4 fill-[#f5c518] text-[#f5c518]" />
            </div>
            <p className="mt-2 text-3xl font-black tracking-tight text-[#f5c518]">
              {stats.averageRating > 0 ? `★ ${stats.averageRating.toFixed(1)}` : "—"}
            </p>
            <p className="mt-0.5 text-[11px] text-white/50">
              {stats.ratedByUserCount > 0
                ? `${stats.ratedByUserCount} ${t.yearStats.yourRatingsSuffix}`
                : "IMDb / TMDB"}
            </p>
          </div>
        </div>

        {/* Lower Grid: Top Genres + Favorite Directors + Monthly Activity */}
        <div className="relative z-10 mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Top 5 Genres Bar Chart */}
          <div className="space-y-3 rounded-2xl bg-[#0c0c14]/80 p-5 ring-1 ring-white/8 lg:col-span-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-white/65">
              {t.yearStats.topGenres}
            </p>

            {stats.topGenres.length === 0 ? (
              <p className="py-6 text-xs text-white/45">{t.yearStats.noGenresYet}</p>
            ) : (
              <div className="space-y-3">
                {stats.topGenres.map((genre, idx) => (
                  <div key={genre.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white/90">
                        <span className="mr-1.5 text-[10px] font-black text-[#f5c518]">
                          0{idx + 1}
                        </span>
                        {genre.name}
                      </span>
                      <span className="font-semibold text-white/55">
                        {genre.count} · {genre.sharePercent}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/8">
                      <div
                        style={{ width: `${Math.max(10, genre.percentOfMax)}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#f5c518] to-amber-300 transition-all duration-700"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Favorite Directors */}
          <div className="space-y-3 rounded-2xl bg-[#0c0c14]/80 p-5 ring-1 ring-white/8 lg:col-span-3">
            <div className="flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5 text-[#f5c518]" />
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/65">
                {t.yearStats.topDirectors}
              </p>
            </div>

            {stats.topDirectors.length === 0 ? (
              <div className="flex flex-col items-start gap-2 rounded-xl bg-white/[0.03] p-3.5 text-xs leading-relaxed text-white/55 ring-1 ring-white/8">
                <Sparkles className="h-4 w-4 text-[#f5c518]" />
                <p>{t.yearStats.noDirectorsYet}</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {stats.topDirectors.map((dir, idx) => (
                  <div
                    key={dir.name}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/8"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#f5c518]/18 text-[11px] font-black text-[#f5c518]">
                        {idx + 1}
                      </span>
                      <span className="truncate text-xs font-bold text-white">{dir.name}</span>
                    </div>
                    <span className="flex-shrink-0 rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-extrabold text-[#f5c518]">
                      {dir.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Monthly Activity Mini Bar Chart (Jan–Dec) */}
          <div className="flex flex-col justify-between space-y-3 rounded-2xl bg-[#0c0c14]/80 p-5 ring-1 ring-white/8 lg:col-span-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/65">
                {t.yearStats.monthlyActivity} ({stats.year})
              </p>
              <span className="text-[11px] font-bold text-[#f5c518]">
                {stats.monthlyActivity.reduce((acc, m) => acc + m.count, 0)}{" "}
                {t.yearStats.titlesShort}
              </span>
            </div>

            <div className="grid h-36 grid-cols-12 items-end gap-1.5 pt-4">
              {stats.monthlyActivity.map((m) => {
                const heightPct =
                  stats.maxMonthCount > 0
                    ? Math.max(m.count > 0 ? 18 : 6, Math.round((m.count / stats.maxMonthCount) * 100))
                    : 8;
                return (
                  <div
                    key={m.monthIndex}
                    title={`${m.label}: ${m.count} ${t.yearStats.titlesShort} (${m.hours}h)`}
                    className="flex h-full flex-col items-center justify-end gap-1.5"
                  >
                    <span className="text-[9px] font-bold text-white/55">
                      {m.count > 0 ? m.count : ""}
                    </span>
                    <div className="flex w-full flex-1 items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-md transition-all duration-500 ${
                          m.count > 0
                            ? "bg-gradient-to-t from-[#f5c518]/80 to-[#ffe066] shadow-[0_0_12px_rgba(245,197,24,0.3)]"
                            : "bg-white/10"
                        }`}
                      />
                    </div>
                    <span className="text-[9px] font-semibold text-white/45">{m.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
