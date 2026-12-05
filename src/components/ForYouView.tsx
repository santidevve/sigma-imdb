"use client";

import {
  Check,
  Cloud,
  Dices,
  Flame,
  Heart,
  LogOut,
  Mic,
  Pencil,
  Share2,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import {
  MOODS,
  computeArchetype,
  getMoodById,
} from "@/lib/personalization";
import type {
  AuthUserInfo,
  CatalogItem,
  LanguageCode,
  MoodId,
  PersonalizedRow,
  UserProfile,
} from "@/lib/types";
import { CatalogRow } from "./CatalogRow";
import { YearInCinemaCard } from "./YearInCinemaCard";

interface ForYouViewProps {
  user: AuthUserInfo | null;
  profile: UserProfile;
  rows: PersonalizedRow[];
  loading: boolean;
  lang: LanguageCode;
  isInWatchlist: (item: CatalogItem) => boolean;
  onChangeMood: (mood: MoodId) => void;
  onEditStep: (step: "overview" | 1 | 2 | 3 | 4) => void;
  onOpenShareCard: () => void;
  onOpenFriendQuiz: () => void;
  onOpenDecider: () => void;
  onOpenVoiceAgent: () => void;
  onOpenMatch: () => void;
  onSelect: (item: CatalogItem) => void;
  onPlayTrailer: (item: CatalogItem) => void;
  onToggleWatchlist: (item: CatalogItem) => void;
  onSignOut: () => void;
}

export function ForYouView({
  user,
  profile,
  rows,
  loading,
  lang,
  isInWatchlist,
  onChangeMood,
  onEditStep,
  onOpenShareCard,
  onOpenFriendQuiz,
  onOpenDecider,
  onOpenVoiceAgent,
  onOpenMatch,
  onSelect,
  onPlayTrailer,
  onToggleWatchlist,
  onSignOut,
}: ForYouViewProps) {
  const t = UI_TEXT[lang];
  const archetype = computeArchetype(profile);
  const currentMood = getMoodById(profile.mood);
  const displayName =
    profile.displayName || user?.displayName || t.forYou.guestName;

  const stepsSummary = [
    {
      num: 1 as const,
      title: t.quiz.parts.moodTitle,
      value: `${currentMood.emoji} ${lang === "es" ? currentMood.labelEs : currentMood.labelEn}`,
      done: true,
      icon: <Flame className="h-4 w-4" />,
    },
    {
      num: 2 as const,
      title: t.quiz.parts.traitsTitle,
      value: `${profile.traits.length} ${t.quiz.parts.favoritesSelected}`,
      done: profile.traits.length > 0,
      icon: <Sparkles className="h-4 w-4" />,
    },
    {
      num: 3 as const,
      title: t.quiz.parts.favoritesTitle,
      value: `${profile.favoriteTitles.length} ${t.quiz.parts.favoritesSelected}`,
      done: profile.favoriteTitles.length >= 2,
      icon: <Heart className="h-4 w-4" />,
    },
    {
      num: 4 as const,
      title: t.quiz.parts.archetypeTitle,
      value: lang === "es" ? archetype.nameEs : archetype.nameEn,
      done: true,
      icon: <UserCheck className="h-4 w-4" />,
    },
  ];

  const completionPercent = Math.round(
    (stepsSummary.filter((s) => s.done).length / 4) * 100
  );
  const ringR = 26;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc - (completionPercent / 100) * ringCirc;

  return (
    <div className="space-y-10 pt-24 pb-20 sm:pt-28">
      {/* Top Personal Hero & Reference-2 Profile Questionnaire Hub */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 sm:px-8 lg:grid-cols-12 lg:px-12">
        {/* Left: Cinephile DNA Card + Instant Mood Switcher */}
        <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8 lg:col-span-7">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_70%_at_90%_0%,rgba(245,197,24,0.14),transparent_70%)]" />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  className="h-14 w-14 rounded-2xl object-cover ring-2 ring-[#f5c518]"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518] text-xl font-black text-[#09090d] shadow-lg shadow-[#f5c518]/30">
                  {displayName.slice(0, 1).toUpperCase()}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="imdb-badge rounded-md px-2 py-0.5 text-[10px] uppercase">
                    {archetype.badge}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    <Cloud className="h-3 w-3" />
                    {t.forYou.syncCloud}
                  </span>
                </div>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {t.forYou.greeting}, {displayName}
                </h1>
                <p className="text-xs font-semibold text-[#f5c518]">
                  {lang === "es" ? archetype.nameEs : archetype.nameEn}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-xs font-bold text-white/80 ring-1 ring-white/12 transition hover:bg-red-500/20 hover:text-red-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.forYou.signOut}</span>
            </button>
          </div>

          <p className="relative z-10 mt-4 text-sm leading-relaxed text-white/75">
            “{lang === "es" ? archetype.quoteEs : archetype.quoteEn}”
          </p>

          {/* Action Buttons: Voice Concierge + Share Archetype Card + Tonight Decider + Match Mode */}
          <div className="relative z-10 mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenVoiceAgent}
              className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-4 py-2 text-xs font-extrabold text-[#09090d] shadow-md shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{t.voiceAgent.ctaFull}</span>
            </button>

            <button
              type="button"
              onClick={onOpenShareCard}
              className="inline-flex items-center gap-2 rounded-full bg-[#f5c518]/18 px-4 py-2 text-xs font-extrabold text-[#f5c518] ring-1 ring-[#f5c518]/45 transition hover:bg-[#f5c518] hover:text-[#09090d]"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{t.forYou.shareDna}</span>
            </button>

            <button
              type="button"
              onClick={onOpenFriendQuiz}
              className="inline-flex items-center gap-2 rounded-full bg-[#f5c518]/18 px-4 py-2 text-xs font-extrabold text-[#f5c518] ring-1 ring-[#f5c518]/45 transition hover:bg-[#f5c518] hover:text-[#09090d]"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>{t.friendQuiz.ctaButton}</span>
            </button>

            <button
              type="button"
              onClick={onOpenDecider}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition hover:bg-white/18"
            >
              <Dices className="h-3.5 w-3.5 text-[#f5c518]" />
              <span>{t.forYou.deciderCta}</span>
            </button>

            <button
              type="button"
              onClick={onOpenMatch}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition hover:bg-white/18"
            >
              <Users className="h-3.5 w-3.5 text-[#f5c518]" />
              <span>{t.nav.match}</span>
            </button>
          </div>

          {/* 1-Click Mood Switcher */}
          <div className="relative z-10 mt-6 space-y-3 border-t border-white/10 pt-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
              {t.forYou.moodBarTitle}
            </p>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => {
                const active = profile.mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeMood(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? "bg-[#f5c518] text-[#09090d] shadow-[0_6px_20px_rgba(245,197,24,0.35)]"
                        : "bg-white/6 text-white/80 ring-1 ring-white/10 hover:bg-white/12 hover:text-white"
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{lang === "es" ? m.labelEs : m.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved Favorites Strip */}
          {profile.favoriteTitles.length > 0 && (
            <div className="relative z-10 mt-6 space-y-2.5 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                  {t.forYou.yourFavorites}
                </p>
                <button
                  type="button"
                  onClick={() => onEditStep(3)}
                  className="text-xs font-bold text-[#f5c518] hover:underline"
                >
                  {t.forYou.editFavorites}
                </button>
              </div>
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                {profile.favoriteTitles.map((fav) => (
                  <div
                    key={`${fav.mediaType}-${fav.id}`}
                    className="flex flex-shrink-0 items-center gap-2 rounded-xl bg-white/[0.04] p-1.5 pr-3 ring-1 ring-white/10"
                  >
                    <img
                      src={fav.posterUrl}
                      alt={fav.title}
                      className="h-11 w-8 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="max-w-[130px] truncate text-xs font-bold text-white">
                        {fav.title}
                      </p>
                      <p className="text-[10px] text-white/55">{fav.releaseYear}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Reference-2 Profile Questionnaire Vertical Stepper Card */}
        <div className="overflow-hidden rounded-3xl bg-[#12121b] ring-1 ring-white/10 lg:col-span-5">
          <div className="relative flex items-center justify-between bg-gradient-to-r from-[#1a160c] to-[#12121b] px-6 py-5 border-b border-white/8">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#f5c518]">
                {t.forYou.profilePreferences}
              </p>
              <h2 className="text-lg font-extrabold text-white">
                {t.quiz.questionnaireTitle}
              </h2>
            </div>

            {/* Compact Progress Ring */}
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[#0c0c13] ring-2 ring-white/10">
              <svg className="h-14 w-14 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={ringR}
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringR}
                  fill="none"
                  stroke="#f5c518"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <span className="absolute text-xs font-extrabold text-white">
                {completionPercent}%
              </span>
            </div>
          </div>

          <div className="space-y-1 p-5">
            {stepsSummary.map((s, idx) => (
              <div key={s.num} className="relative flex items-center gap-3.5 py-2.5">
                {idx < stepsSummary.length - 1 && (
                  <span className="absolute left-[19px] top-[48px] h-[34px] w-[2px] bg-[#f5c518]/60" />
                )}

                <div className="relative z-10 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#f5c518]/15 text-[#f5c518] ring-2 ring-[#f5c518]">
                  {s.icon}
                  {s.done && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d]">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onEditStep(s.num)}
                  className="group flex flex-1 items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-white/[0.05]"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-white/45">
                      {t.quiz.partLabel} {s.num}
                    </p>
                    <p className="truncate text-sm font-extrabold text-white group-hover:text-[#f5c518]">
                      {s.title}
                    </p>
                    <p className="truncate text-xs text-white/55">{s.value}</p>
                  </div>
                  <Pencil className="h-4 w-4 flex-shrink-0 text-white/45 group-hover:text-[#f5c518]" />
                </button>
              </div>
            ))}

            <div className="pt-3">
              <button
                type="button"
                onClick={() => onEditStep("overview")}
                className="w-full rounded-full bg-white/8 py-2.5 text-xs font-extrabold text-white ring-1 ring-white/12 transition hover:bg-[#f5c518] hover:text-[#09090d]"
              >
                {t.forYou.editDna}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Year in Cinema Stats Dashboard */}
      <YearInCinemaCard
        profile={profile}
        lang={lang}
        onOpenFriendQuiz={onOpenFriendQuiz}
      />

      {/* Personalized Recommendation Rows */}
      {loading && rows.length === 0 ? (
        <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-white/60 sm:px-8 lg:px-12">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#f5c518]/25 border-t-[#f5c518]" />
          {t.forYou.loadingRecs}
        </div>
      ) : (
        <div className="space-y-10">
          {rows.map((row) => (
            <CatalogRow
              key={row.id}
              title={row.title}
              items={row.items}
              lang={lang}
              isInWatchlist={isInWatchlist}
              onSelect={onSelect}
              onPlayTrailer={onPlayTrailer}
              onToggleWatchlist={onToggleWatchlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}
