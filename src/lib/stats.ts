import { MOVIE_GENRES, TV_GENRES } from "./i18n";
import type { LanguageCode, UserProfile, WatchedEntry } from "./types";

export interface GenreStatItem {
  id: number;
  name: string;
  count: number;
  percentOfMax: number;
  sharePercent: number;
}

export interface DirectorStatItem {
  name: string;
  count: number;
}

export interface MonthlyActivityItem {
  monthIndex: number; // 0..11
  label: string;
  count: number;
  hours: number;
}

export interface YearInCinemaStats {
  year: number;
  isPreview: boolean;
  totalTitles: number;
  moviesCount: number;
  tvCount: number;
  totalMinutes: number;
  totalHours: number;
  averageRating: number;
  ratedByUserCount: number;
  topGenres: GenreStatItem[];
  topDirectors: DirectorStatItem[];
  monthlyActivity: MonthlyActivityItem[];
  maxMonthCount: number;
}

const MONTH_LABELS: Record<LanguageCode, string[]> = {
  es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

const EXTRA_GENRES: Record<LanguageCode, Record<number, string>> = {
  es: {
    37: "Western",
    10402: "Música",
    10752: "Bélica",
    10770: "Película de TV",
    10763: "Noticias",
    10764: "Reality",
    10766: "Telenovela",
    10767: "Talk Show",
    10768: "Guerra y Política",
  },
  en: {
    37: "Western",
    10402: "Music",
    10752: "War",
    10770: "TV Movie",
    10763: "News",
    10764: "Reality",
    10766: "Soap",
    10767: "Talk",
    10768: "War & Politics",
  },
};

export function getGenreNameById(genreId: number, lang: LanguageCode): string {
  const movieMatch = MOVIE_GENRES[lang].find((g) => g.id === genreId);
  if (movieMatch) return movieMatch.name;
  const tvMatch = TV_GENRES[lang].find((g) => g.id === genreId);
  if (tvMatch) return tvMatch.name;
  return EXTRA_GENRES[lang][genreId] ?? (lang === "es" ? "Cine" : "Cinema");
}

function buildPreviewEntries(profile: UserProfile, nowMs: number): WatchedEntry[] {
  const seen = new Set<string>();
  const entries: WatchedEntry[] = [];

  for (const fav of profile.favoriteTitles ?? []) {
    const key = `${fav.mediaType}-${fav.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({
      id: fav.id,
      mediaType: fav.mediaType,
      title: fav.title,
      posterUrl: fav.posterUrl,
      releaseYear: fav.releaseYear,
      rating: fav.rating,
      runtime: fav.mediaType === "tv" ? 50 : 120,
      genreIds: fav.genreIds ?? [],
      watchedAt: nowMs,
    });
  }

  for (const recent of profile.recentTrailers ?? []) {
    const key = `${recent.mediaType}-${recent.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({
      id: recent.id,
      mediaType: recent.mediaType,
      title: recent.title,
      posterUrl: recent.posterUrl,
      releaseYear: recent.releaseYear,
      rating: recent.rating,
      runtime: recent.runtime && recent.runtime > 0 ? recent.runtime : recent.mediaType === "tv" ? 48 : 115,
      genreIds: recent.genreIds ?? [],
      watchedAt: nowMs,
    });
  }

  return entries;
}

export function computeYearInCinemaStats(
  profile: UserProfile,
  lang: LanguageCode,
  nowDate: Date = new Date()
): YearInCinemaStats {
  const year = nowDate.getFullYear();
  const watched = Array.isArray(profile.watchedHistory) ? profile.watchedHistory : [];
  const isPreview = watched.length === 0;
  const sourceEntries = isPreview ? buildPreviewEntries(profile, nowDate.getTime()) : watched;

  let totalMinutes = 0;
  let moviesCount = 0;
  let tvCount = 0;
  let ratingSum = 0;
  let ratingCount = 0;
  let ratedByUserCount = 0;

  const genreCounts = new Map<number, number>();
  const directorCounts = new Map<string, number>();

  const monthlyCounts = new Array<number>(12).fill(0);
  const monthlyMinutes = new Array<number>(12).fill(0);

  for (const entry of sourceEntries) {
    const runtime =
      typeof entry.runtime === "number" && Number.isFinite(entry.runtime) && entry.runtime > 0
        ? entry.runtime
        : entry.mediaType === "tv"
          ? 48
          : 112;
    totalMinutes += runtime;

    if (entry.mediaType === "tv") tvCount += 1;
    else moviesCount += 1;

    const effectiveRating =
      typeof entry.userRating === "number" &&
      Number.isFinite(entry.userRating) &&
      entry.userRating >= 1 &&
      entry.userRating <= 10
        ? entry.userRating
        : typeof entry.rating === "number" && Number.isFinite(entry.rating) && entry.rating > 0
          ? entry.rating
          : null;

    if (
      typeof entry.userRating === "number" &&
      entry.userRating >= 1 &&
      entry.userRating <= 10
    ) {
      ratedByUserCount += 1;
    }

    if (effectiveRating !== null) {
      ratingSum += effectiveRating;
      ratingCount += 1;
    }

    const uniqueGenres = new Set(entry.genreIds ?? []);
    for (const genreId of uniqueGenres) {
      genreCounts.set(genreId, (genreCounts.get(genreId) ?? 0) + 1);
    }

    const trimmedDirector = entry.director?.trim();
    if (trimmedDirector) {
      directorCounts.set(trimmedDirector, (directorCounts.get(trimmedDirector) ?? 0) + 1);
    }

    if (!isPreview && typeof entry.watchedAt === "number" && Number.isFinite(entry.watchedAt)) {
      const d = new Date(entry.watchedAt);
      if (d.getFullYear() === year) {
        const m = d.getMonth();
        monthlyCounts[m] += 1;
        monthlyMinutes[m] += runtime;
      }
    }
  }

  const totalGenreMentions = Array.from(genreCounts.values()).reduce((a, b) => a + b, 0);
  const sortedGenres = Array.from(genreCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 5);
  const maxGenreCount = sortedGenres[0]?.[1] ?? 1;

  const topGenres: GenreStatItem[] = sortedGenres.map(([id, count]) => ({
    id,
    name: getGenreNameById(id, lang),
    count,
    percentOfMax: Math.round((count / maxGenreCount) * 100),
    sharePercent:
      totalGenreMentions > 0 ? Math.round((count / totalGenreMentions) * 100) : 0,
  }));

  const topDirectors: DirectorStatItem[] = Array.from(directorCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(([name, count]) => ({ name, count }));

  const labels = MONTH_LABELS[lang];
  const monthlyActivity: MonthlyActivityItem[] = labels.map((label, idx) => ({
    monthIndex: idx,
    label,
    count: monthlyCounts[idx],
    hours: Math.round((monthlyMinutes[idx] / 60) * 10) / 10,
  }));

  const maxMonthCount = Math.max(0, ...monthlyCounts);

  return {
    year,
    isPreview,
    totalTitles: sourceEntries.length,
    moviesCount,
    tvCount,
    totalMinutes: Math.round(totalMinutes),
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    averageRating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0,
    ratedByUserCount,
    topGenres,
    topDirectors,
    monthlyActivity,
    maxMonthCount,
  };
}
