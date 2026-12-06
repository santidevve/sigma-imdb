import {
  getDemoDiscoverCatalog,
  getDemoHomeCatalog,
  getDemoSearchCatalog,
  getDemoTitleDetail,
} from "./demo-data";
import { STREAMING_PROVIDERS } from "./i18n";
import type {
  CatalogItem,
  CastMember,
  DiscoverFilters,
  DiscoverResponse,
  HomeCatalogResponse,
  LanguageCode,
  MediaType,
  SearchResponse,
  TitleDetail,
  VideoItem,
  WatchProviderOption,
} from "./types";

const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
const OMDB_BASE = "https://www.omdbapi.com";

function getTmdbKey(): string | null {
  const key = process.env.TMDB_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

function getOmdbKey(): string | null {
  const key = process.env.OMDB_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

function toTmdbLang(lang: LanguageCode): string {
  return lang === "es" ? "es-MX" : "en-US";
}

interface TmdbRawItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
  original_language?: string;
  adult?: boolean;
  popularity?: number;
}

interface TmdbListResponse {
  page: number;
  total_pages: number;
  total_results: number;
  results: TmdbRawItem[];
}

async function tmdbFetch<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {}
): Promise<T | null> {
  const apiKey = getTmdbKey();
  if (!apiKey) return null;

  const url = new URL(`${TMDB_BASE}${path}`);
  const isV4Token = apiKey.length > 50 && apiKey.includes(".");
  if (!isV4Token) {
    url.searchParams.set("api_key", apiKey);
  }
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") {
      url.searchParams.set(k, String(v));
    }
  }

  try {
    const res = await fetch(url.toString(), {
      headers: isV4Token
        ? {
            Authorization: `Bearer ${apiKey}`,
            Accept: "application/json",
          }
        : { Accept: "application/json" },
      next: { revalidate: 1800 },
    });

    if (!res.ok) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function mapTmdbItem(raw: TmdbRawItem, fallbackType: MediaType): CatalogItem {
  const mediaType: MediaType =
    raw.media_type === "tv" || raw.media_type === "movie" ? raw.media_type : fallbackType;
  const title = raw.title || raw.name || raw.original_title || raw.original_name || "Untitled";
  const releaseDate = raw.release_date || raw.first_air_date || "";
  const posterUrl = raw.poster_path
    ? `${TMDB_IMAGE_BASE}/w500${raw.poster_path}`
    : `/api/artwork?type=${mediaType}&id=${raw.id}&variant=poster&title=${encodeURIComponent(title)}`;
  const backdropUrl = raw.backdrop_path
    ? `${TMDB_IMAGE_BASE}/w1280${raw.backdrop_path}`
    : posterUrl;

  return {
    id: raw.id,
    mediaType,
    title,
    originalTitle: raw.original_title || raw.original_name || title,
    overview: raw.overview || "",
    posterUrl,
    backdropUrl,
    releaseDate,
    releaseYear: releaseDate ? releaseDate.slice(0, 4) : "—",
    rating: Number((raw.vote_average ?? 0).toFixed(1)),
    voteCount: raw.vote_count ?? 0,
    genreIds: raw.genre_ids ?? [],
    originalLanguage: raw.original_language || "en",
    adult: Boolean(raw.adult),
    popularity: raw.popularity ?? 0,
  };
}

export async function getHomeCatalog(
  lang: LanguageCode,
  kids: boolean
): Promise<HomeCatalogResponse> {
  if (!getTmdbKey()) {
    return getDemoHomeCatalog(lang, kids);
  }

  const language = toTmdbLang(lang);
  const kidsMovieParams = kids
    ? { certification_country: "US", "certification.lte": "PG", with_genres: "16,10751" }
    : {};
  const kidsTvParams = kids ? { with_genres: "16,10751,10762" } : {};

  const [nowPlaying, trending, topRated, popularMovies, popularTv, anime] = await Promise.all([
    kids
      ? tmdbFetch<TmdbListResponse>("/discover/movie", {
          language,
          sort_by: "popularity.desc",
          include_adult: false,
          ...kidsMovieParams,
        })
      : tmdbFetch<TmdbListResponse>("/movie/now_playing", { language, page: 1 }),
    kids
      ? tmdbFetch<TmdbListResponse>("/discover/movie", {
          language,
          sort_by: "vote_count.desc",
          include_adult: false,
          ...kidsMovieParams,
        })
      : tmdbFetch<TmdbListResponse>("/trending/all/day", { language }),
    tmdbFetch<TmdbListResponse>("/discover/movie", {
      language,
      sort_by: "vote_average.desc",
      "vote_count.gte": 1500,
      include_adult: false,
      ...(kids ? kidsMovieParams : {}),
    }),
    tmdbFetch<TmdbListResponse>("/discover/movie", {
      language,
      sort_by: "popularity.desc",
      include_adult: false,
      ...(kids ? kidsMovieParams : {}),
    }),
    tmdbFetch<TmdbListResponse>("/discover/tv", {
      language,
      sort_by: "popularity.desc",
      include_adult: false,
      ...(kids ? kidsTvParams : {}),
    }),
    tmdbFetch<TmdbListResponse>("/discover/tv", {
      language,
      sort_by: "popularity.desc",
      with_genres: "16",
      with_original_language: "ja",
      include_adult: false,
    }),
  ]);

  if (!trending && !popularMovies) {
    return getDemoHomeCatalog(lang, kids);
  }

  const mapList = (res: TmdbListResponse | null, type: MediaType) =>
    (res?.results ?? [])
      .filter((r) => r.media_type !== "person")
      .map((r) => mapTmdbItem(r, type));

  const trendingItems = mapList(trending, "movie");
  const heroItems = trendingItems.filter((i) => i.backdropUrl).slice(0, 8);

  return {
    isDemo: false,
    hero: heroItems.length > 0 ? heroItems : mapList(popularMovies, "movie").slice(0, 6),
    providers: STREAMING_PROVIDERS,
    rows: [
      { id: "now-playing", titleKey: "nowPlaying", items: mapList(nowPlaying, "movie") },
      { id: "trending", titleKey: "trending", items: trendingItems },
      { id: "top-rated", titleKey: "topRatedImdb", items: mapList(topRated, "movie") },
      { id: "popular-movies", titleKey: "popularMovies", items: mapList(popularMovies, "movie") },
      { id: "popular-tv", titleKey: "popularTv", items: mapList(popularTv, "tv") },
      { id: "anime", titleKey: "anime", items: mapList(anime, "tv") },
    ].filter((r) => r.items.length > 0),
  };
}

export async function discoverCatalog(filters: DiscoverFilters): Promise<DiscoverResponse> {
  if (!getTmdbKey()) {
    return getDemoDiscoverCatalog(filters);
  }

  const language = toTmdbLang(filters.lang);
  const page = filters.page ?? 1;

  if (filters.query && filters.query.trim().length > 0) {
    const res = await tmdbFetch<TmdbListResponse>(`/search/${filters.type}`, {
      language,
      query: filters.query.trim(),
      include_adult: false,
      page,
      year: filters.type === "movie" && filters.year ? filters.year : undefined,
      first_air_date_year: filters.type === "tv" && filters.year ? filters.year : undefined,
    });
    if (!res) return getDemoDiscoverCatalog(filters);

    let mapped = res.results.map((r) => mapTmdbItem(r, filters.type));
    if (filters.genre) {
      mapped = mapped.filter((i) => i.genreIds.includes(filters.genre!));
    }
    if (filters.minRating) {
      mapped = mapped.filter((i) => i.rating >= filters.minRating!);
    }
    if (filters.originalLanguage) {
      mapped = mapped.filter((i) => i.originalLanguage === filters.originalLanguage);
    }

    return {
      isDemo: false,
      page: res.page,
      totalPages: Math.min(res.total_pages, 25),
      totalResults: res.total_results,
      results: mapped,
    };
  }

  const sortMap: Record<string, string> =
    filters.type === "tv"
      ? {
          "popularity.desc": "popularity.desc",
          "vote_average.desc": "vote_average.desc",
          "primary_release_date.desc": "first_air_date.desc",
          "primary_release_date.asc": "first_air_date.asc",
          "title.asc": "name.asc",
        }
      : {
          "popularity.desc": "popularity.desc",
          "vote_average.desc": "vote_average.desc",
          "primary_release_date.desc": "primary_release_date.desc",
          "primary_release_date.asc": "primary_release_date.asc",
          "title.asc": "original_title.asc",
        };

  const dateGteKey = filters.type === "movie" ? "primary_release_date.gte" : "first_air_date.gte";
  const dateLteKey = filters.type === "movie" ? "primary_release_date.lte" : "first_air_date.lte";

  const params: Record<string, string | number | boolean | undefined> = {
    language,
    page,
    include_adult: false,
    sort_by: sortMap[filters.sortBy || "popularity.desc"] || "popularity.desc",
  };

  if (filters.sortBy === "vote_average.desc") {
    params["vote_count.gte"] = 300;
  }

  const genres: string[] = [];
  if (filters.genre) genres.push(String(filters.genre));
  if (filters.kids) {
    if (filters.type === "movie") {
      params.certification_country = "US";
      params["certification.lte"] = "PG";
      if (!filters.genre) genres.push("10751");
    } else if (!filters.genre) {
      genres.push("10762");
    }
  }
  if (genres.length > 0) {
    params.with_genres = genres.join(",");
  }

  if (filters.year) {
    params[dateGteKey] = `${filters.year}-01-01`;
    params[dateLteKey] = `${filters.year}-12-31`;
  } else if (filters.decade) {
    const start = Number(filters.decade);
    if (!Number.isNaN(start)) {
      params[dateGteKey] = `${start}-01-01`;
      params[dateLteKey] = `${start + 9}-12-31`;
    }
  }

  if (filters.minRating) {
    params["vote_average.gte"] = filters.minRating;
    params["vote_count.gte"] = 100;
  }
  if (filters.originalLanguage) {
    params.with_original_language = filters.originalLanguage;
  }
  if (filters.maxRuntime) {
    params["with_runtime.lte"] = filters.maxRuntime;
  }
  if (filters.providerId) {
    params.with_watch_providers = filters.providerId;
    params.watch_region = "US";
  }

  const res = await tmdbFetch<TmdbListResponse>(`/discover/${filters.type}`, params);
  if (!res) {
    return getDemoDiscoverCatalog(filters);
  }

  return {
    isDemo: false,
    page: res.page,
    totalPages: Math.min(res.total_pages, 25),
    totalResults: res.total_results,
    results: res.results.map((r) => mapTmdbItem(r, filters.type)),
  };
}

export async function searchCatalog(
  query: string,
  filter: "all" | MediaType,
  lang: LanguageCode,
  kids: boolean
): Promise<SearchResponse> {
  if (!getTmdbKey()) {
    return getDemoSearchCatalog(query, filter, lang, kids);
  }
  if (!query.trim()) {
    return { isDemo: false, query, results: [] };
  }

  const language = toTmdbLang(lang);
  const path = filter === "all" ? "/search/multi" : `/search/${filter}`;
  const res = await tmdbFetch<TmdbListResponse>(path, {
    language,
    query: query.trim(),
    include_adult: false,
    page: 1,
  });

  if (!res) {
    return getDemoSearchCatalog(query, filter, lang, kids);
  }

  let items = res.results
    .filter((r) => (filter === "all" ? r.media_type === "movie" || r.media_type === "tv" : true))
    .map((r) => mapTmdbItem(r, filter === "tv" ? "tv" : "movie"));

  if (kids) {
    items = items.filter(
      (i) => i.genreIds.includes(16) || i.genreIds.includes(10751) || i.genreIds.includes(10762)
    );
  }

  return {
    isDemo: false,
    query,
    results: items.slice(0, 16),
  };
}

interface TmdbDetailResponse extends TmdbRawItem {
  tagline?: string;
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
  genres?: { id: number; name: string }[];
  imdb_id?: string;
  external_ids?: { imdb_id?: string | null };
  credits?: {
    cast?: { id: number; name: string; character?: string; profile_path?: string | null }[];
    crew?: { name: string; job?: string }[];
  };
  videos?: {
    results?: {
      id?: string;
      key: string;
      name?: string;
      site: string;
      type: string;
      official?: boolean;
      iso_639_1?: string;
    }[];
  };
  "watch/providers"?: {
    results?: Record<
      string,
      {
        flatrate?: { provider_id: number; provider_name: string; logo_path?: string }[];
      }
    >;
  };
  recommendations?: { results?: TmdbRawItem[] };
  similar?: { results?: TmdbRawItem[] };
}

interface OmdbResponse {
  Response?: string;
  imdbRating?: string;
  imdbVotes?: string;
  Rated?: string;
  Awards?: string;
}

async function fetchOmdbByImdbId(imdbId: string): Promise<OmdbResponse | null> {
  const omdbKey = getOmdbKey();
  if (!omdbKey || !imdbId) return null;
  try {
    const res = await fetch(`${OMDB_BASE}/?i=${encodeURIComponent(imdbId)}&apikey=${omdbKey}`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as OmdbResponse;
    return data.Response === "True" ? data : null;
  } catch {
    return null;
  }
}

type RawTmdbVideo = {
  id?: string;
  key: string;
  name?: string;
  site: string;
  type: string;
  official?: boolean;
  iso_639_1?: string;
};

function scoreVideo(v: RawTmdbVideo, preferredLang: LanguageCode): number {
  let score = 0;
  if (v.type === "Trailer") score += 40;
  else if (v.type === "Teaser") score += 25;
  else if (v.type === "Clip") score += 10;
  else if (v.type === "Featurette") score += 5;

  if (v.official) score += 20;
  if (v.iso_639_1 === preferredLang) score += 15;
  else if (v.iso_639_1 === "en") score += 8;
  return score;
}

function collectYoutubeVideos(
  primary: RawTmdbVideo[] | undefined,
  fallback: RawTmdbVideo[] | undefined,
  preferredLang: LanguageCode
): VideoItem[] {
  const combined = [...(primary ?? []), ...(fallback ?? [])].filter(
    (v) => v.site === "YouTube" && Boolean(v.key)
  );
  const seen = new Set<string>();
  const unique: RawTmdbVideo[] = [];
  for (const v of combined) {
    if (seen.has(v.key)) continue;
    seen.add(v.key);
    unique.push(v);
  }

  return unique
    .sort((a, b) => scoreVideo(b, preferredLang) - scoreVideo(a, preferredLang))
    .slice(0, 8)
    .map((v, idx) => ({
      id: v.id || `${v.key}-${idx}`,
      key: v.key,
      name: v.name || v.type || "Trailer",
      type: v.type || "Trailer",
      official: Boolean(v.official),
      language: v.iso_639_1 || preferredLang,
    }));
}

export async function getTitleDetails(
  type: MediaType,
  id: number,
  lang: LanguageCode
): Promise<TitleDetail | null> {
  if (!getTmdbKey()) {
    return getDemoTitleDetail(type, id, lang);
  }

  const language = toTmdbLang(lang);
  const detail = await tmdbFetch<TmdbDetailResponse>(`/${type}/${id}`, {
    language,
    append_to_response: "credits,videos,external_ids,watch/providers,recommendations,similar",
  });

  if (!detail) {
    return getDemoTitleDetail(type, id, lang);
  }

  // Always fetch English videos/overview fallback when browsing in Spanish so trailers are rich & reliable
  let fallbackEn: TmdbDetailResponse | null = null;
  if (lang === "es") {
    fallbackEn = await tmdbFetch<TmdbDetailResponse>(`/${type}/${id}`, {
      language: "en-US",
      append_to_response: "videos",
    });
  }

  const base = mapTmdbItem(detail, type);
  const overview = detail.overview || fallbackEn?.overview || "";
  const tagline = detail.tagline || fallbackEn?.tagline || "";
  const videos = collectYoutubeVideos(
    detail.videos?.results,
    fallbackEn?.videos?.results,
    lang
  );
  const trailerKey = videos[0]?.key ?? null;

  const imdbId = detail.external_ids?.imdb_id || detail.imdb_id || null;
  const omdb = imdbId ? await fetchOmdbByImdbId(imdbId) : null;

  const cast: CastMember[] = (detail.credits?.cast ?? []).slice(0, 12).map((c) => ({
    id: c.id,
    name: c.name,
    character: c.character || "",
    profileUrl: c.profile_path ? `${TMDB_IMAGE_BASE}/w185${c.profile_path}` : null,
  }));

  const director = detail.credits?.crew?.find((c) => c.job === "Director")?.name;

  const regionKey = lang === "es" ? "MX" : "US";
  const providerBucket =
    detail["watch/providers"]?.results?.[regionKey]?.flatrate ??
    detail["watch/providers"]?.results?.["US"]?.flatrate ??
    [];

  const watchProviders: WatchProviderOption[] = providerBucket.slice(0, 6).map((p) => ({
    id: p.provider_id,
    name: p.provider_name,
    logoUrl: p.logo_path ? `${TMDB_IMAGE_BASE}/w92${p.logo_path}` : undefined,
  }));

  const runtime =
    type === "movie" ? detail.runtime : detail.episode_run_time?.[0] ?? undefined;

  return {
    ...base,
    overview,
    tagline,
    runtime,
    status: detail.status || "",
    genres: detail.genres ?? [],
    cast,
    director,
    seasons: detail.number_of_seasons,
    episodes: detail.number_of_episodes,
    trailerKey,
    videos,
    imdbId,
    imdbUrl: imdbId ? `https://www.imdb.com/title/${imdbId}/` : null,
    imdbRating: omdb?.imdbRating && omdb.imdbRating !== "N/A" ? omdb.imdbRating : null,
    imdbVotes: omdb?.imdbVotes && omdb.imdbVotes !== "N/A" ? omdb.imdbVotes : null,
    rated: omdb?.Rated && omdb.Rated !== "N/A" ? omdb.Rated : null,
    awards: omdb?.Awards && omdb.Awards !== "N/A" ? omdb.Awards : null,
    watchProviders,
    recommendations: (detail.recommendations?.results ?? [])
      .slice(0, 12)
      .map((r) => mapTmdbItem(r, type)),
    similar: (detail.similar?.results ?? []).slice(0, 12).map((r) => mapTmdbItem(r, type)),
    isDemo: false,
  };
}

interface TmdbPersonSearchResponse {
  results: {
    id: number;
    name: string;
    known_for_department?: string;
    known_for?: TmdbRawItem[];
  }[];
}

interface TmdbPersonCreditsResponse {
  cast?: TmdbRawItem[];
  crew?: (TmdbRawItem & { job?: string })[];
}

export interface ReferenceRecsResult {
  isDemo: boolean;
  matchedLabel: string | null;
  items: CatalogItem[];
}

export async function searchReferenceRecommendations(
  query: string,
  kind: "title" | "person" | null,
  mediaType: "movie" | "tv" | "all",
  lang: LanguageCode,
  kids: boolean
): Promise<ReferenceRecsResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { isDemo: !getTmdbKey(), matchedLabel: null, items: [] };
  }

  if (!getTmdbKey()) {
    const demo = getDemoSearchCatalog(trimmed, mediaType === "all" ? "all" : mediaType, lang, kids);
    return {
      isDemo: true,
      matchedLabel: demo.results[0]?.title ?? null,
      items: demo.results,
    };
  }

  const language = toTmdbLang(lang);
  const todayIso = new Date().toISOString().slice(0, 10);

  const filterAndDedup = (rawItems: TmdbRawItem[], fallbackType: MediaType): CatalogItem[] => {
    const seen = new Set<string>();
    const out: CatalogItem[] = [];
    for (const raw of rawItems) {
      const mType: MediaType =
        raw.media_type === "tv" || raw.media_type === "movie" ? raw.media_type : fallbackType;
      if (mediaType !== "all" && mType !== mediaType) continue;
      if (raw.adult) continue;
      const item = mapTmdbItem(raw, mType);
      // Exclude unreleased future titles for tonight's watch
      if (item.releaseDate && item.releaseDate > todayIso) continue;
      if (kids) {
        if (
          item.genreIds.includes(27) ||
          item.genreIds.includes(80) ||
          item.genreIds.includes(53)
        ) {
          continue;
        }
        if (
          !(
            item.genreIds.includes(16) ||
            item.genreIds.includes(10751) ||
            item.genreIds.includes(10762)
          )
        ) {
          continue;
        }
      }
      const key = `${item.mediaType}-${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  };

  if (kind === "person") {
    const personRes = await tmdbFetch<TmdbPersonSearchResponse>("/search/person", {
      language,
      query: trimmed,
      include_adult: false,
      page: 1,
    });
    const person = personRes?.results?.[0];
    if (person) {
      const credits = await tmdbFetch<TmdbPersonCreditsResponse>(
        `/person/${person.id}/combined_credits`,
        { language }
      );
      const directing = (credits?.crew ?? []).filter((c) => c.job === "Director");
      const acting = credits?.cast ?? [];
      const combinedRaw =
        person.known_for_department === "Directing" && directing.length > 0
          ? [...directing, ...acting]
          : [...acting, ...directing];

      const items = filterAndDedup(combinedRaw, "movie")
        .filter((i) => i.voteCount >= 30 || i.rating >= 6.5)
        .sort((a, b) => b.rating * Math.log10(b.voteCount + 10) - a.rating * Math.log10(a.voteCount + 10))
        .slice(0, 18);

      if (items.length > 0) {
        return { isDemo: false, matchedLabel: person.name, items };
      }
    }
  }

  // Title-based recommendation lookup (also fallback if person had no results)
  const searchRes = await tmdbFetch<TmdbListResponse>("/search/multi", {
    language,
    query: trimmed,
    include_adult: false,
    page: 1,
  });

  const bestMatch = (searchRes?.results ?? []).find(
    (r) => r.media_type === "movie" || r.media_type === "tv"
  );

  if (!bestMatch || (bestMatch.media_type !== "movie" && bestMatch.media_type !== "tv")) {
    // If multi search matched a person even when kind wasn't explicitly "person"
    const personMatch = (searchRes?.results ?? []).find((r) => r.media_type === "person");
    if (personMatch && kind !== "person") {
      return searchReferenceRecommendations(trimmed, "person", mediaType, lang, kids);
    }
    return { isDemo: false, matchedLabel: null, items: [] };
  }

  const matchedType: MediaType = bestMatch.media_type;
  const matchedLabel =
    bestMatch.title || bestMatch.name || bestMatch.original_title || bestMatch.original_name || trimmed;
  const seedGenres = new Set(bestMatch.genre_ids ?? []);

  const [recs, sim] = await Promise.all([
    tmdbFetch<TmdbListResponse>(`/${matchedType}/${bestMatch.id}/recommendations`, {
      language,
      page: 1,
    }),
    tmdbFetch<TmdbListResponse>(`/${matchedType}/${bestMatch.id}/similar`, {
      language,
      page: 1,
    }),
  ]);

  const recItems = (recs?.results ?? []).filter((r) => r.id !== bestMatch.id);
  const simItems = (sim?.results ?? []).filter((r) => r.id !== bestMatch.id);
  const recIds = new Set(recItems.map((r) => r.id));
  const simIds = new Set(simItems.map((r) => r.id));

  // Combine both collaborative (/recommendations) and thematic (/similar) pools and rank by true similarity
  const combined = filterAndDedup([...recItems, ...simItems], matchedType).filter(
    (i) => i.voteCount >= 50 || i.rating >= 6.5
  );

  const items = combined
    .map((item) => {
      const inBoth = recIds.has(item.id) && simIds.has(item.id) ? 16 : 0;
      const inRec = recIds.has(item.id) ? 3 : 0;
      const sharedGenres =
        seedGenres.size > 0
          ? item.genreIds.filter((g) => seedGenres.has(g)).length
          : 0;
      const unionSize =
        seedGenres.size > 0
          ? new Set([...seedGenres, ...item.genreIds]).size
          : 1;
      const jaccard = seedGenres.size > 0 ? sharedGenres / Math.max(1, unionSize) : 0;
      const genreBonus =
        seedGenres.size > 0
          ? sharedGenres === 0
            ? -12
            : jaccard * 20
          : 0;
      const quality = item.rating * 1.2 + Math.min(4.6, Math.log10(item.voteCount + 10)) * 2.2;
      return { item, relevance: inBoth + inRec + genreBonus + quality };
    })
    .sort((a, b) => b.relevance - a.relevance)
    .map((entry) => entry.item)
    .slice(0, 20);

  return { isDemo: false, matchedLabel, items };
}

export interface VoiceDiscoverQuery {
  type: MediaType;
  lang: LanguageCode;
  kids: boolean;
  genreIds?: number[];
  excludeGenreIds?: number[];
  dateGte?: string | null;
  dateLte?: string | null;
  minRating?: number | null;
  originalLanguage?: string | null;
  maxRuntime?: number | null;
  minRuntime?: number | null;
  providerId?: number | null;
  sortBy?: "popularity.desc" | "vote_average.desc" | "primary_release_date.desc";
  page?: number;
}

export async function discoverVoiceCatalog(
  query: VoiceDiscoverQuery
): Promise<{ isDemo: boolean; results: CatalogItem[] }> {
  if (!getTmdbKey()) {
    const demo = getDemoDiscoverCatalog({
      type: query.type,
      lang: query.lang,
      kids: query.kids,
      genre: query.genreIds?.[0] ?? null,
      minRating: query.minRating ?? null,
      originalLanguage: query.originalLanguage ?? null,
      maxRuntime: query.maxRuntime ?? null,
      providerId: query.providerId ?? null,
      page: query.page ?? 1,
    });
    return { isDemo: true, results: demo.results };
  }

  const language = toTmdbLang(query.lang);
  const dateGteKey = query.type === "movie" ? "primary_release_date.gte" : "first_air_date.gte";
  const dateLteKey = query.type === "movie" ? "primary_release_date.lte" : "first_air_date.lte";

  const sortMap: Record<string, string> =
    query.type === "tv"
      ? {
          "popularity.desc": "popularity.desc",
          "vote_average.desc": "vote_average.desc",
          "primary_release_date.desc": "first_air_date.desc",
        }
      : {
          "popularity.desc": "popularity.desc",
          "vote_average.desc": "vote_average.desc",
          "primary_release_date.desc": "primary_release_date.desc",
        };

  const params: Record<string, string | number | boolean | undefined> = {
    language,
    page: query.page ?? 1,
    include_adult: false,
    sort_by: sortMap[query.sortBy ?? "popularity.desc"] ?? "popularity.desc",
  };

  const genres = [...(query.genreIds ?? [])];
  if (query.kids) {
    if (query.type === "movie") {
      params.certification_country = "US";
      params["certification.lte"] = "PG";
      if (genres.length === 0) genres.push(10751);
    } else if (genres.length === 0) {
      genres.push(10762);
    }
  }
  if (genres.length > 0) {
    // Use OR (pipe) when 2+ genres come from mood expansion or AND when specific; comma for strict first 2
    params.with_genres = genres.slice(0, 2).join(",");
  }
  if (query.excludeGenreIds && query.excludeGenreIds.length > 0) {
    params.without_genres = query.excludeGenreIds.join(",");
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  if (query.dateGte) params[dateGteKey] = query.dateGte;
  params[dateLteKey] = query.dateLte ?? todayIso;

  if (query.minRating) {
    params["vote_average.gte"] = query.minRating;
    params["vote_count.gte"] = query.minRating >= 7.8 ? 300 : 120;
  } else if (query.sortBy === "vote_average.desc") {
    params["vote_count.gte"] = 300;
  } else {
    params["vote_count.gte"] = 120;
  }

  if (query.originalLanguage) {
    params.with_original_language = query.originalLanguage;
  }
  if (query.maxRuntime && query.type === "movie") {
    params["with_runtime.lte"] = query.maxRuntime;
  }
  if (query.minRuntime && query.type === "movie") {
    params["with_runtime.gte"] = query.minRuntime;
  }
  if (query.providerId) {
    params.with_watch_providers = query.providerId;
    params.watch_region = query.lang === "es" ? "MX" : "US";
  }

  const res = await tmdbFetch<TmdbListResponse>(`/discover/${query.type}`, params);
  if (!res) {
    return { isDemo: false, results: [] };
  }

  return {
    isDemo: false,
    results: res.results.map((r) => mapTmdbItem(r, query.type)),
  };
}

interface TmdbCreditsPersonItem {
  id: number;
  name: string;
  known_for_department?: string;
}

interface TmdbCreditsPersonResponse {
  results: TmdbCreditsPersonItem[];
}

interface TmdbPersonCombinedCredits {
  cast?: (TmdbRawItem & { character?: string })[];
  crew?: (TmdbRawItem & { job?: string; department?: string })[];
}

export async function searchPersonCredits(
  personQuery: string,
  lang: LanguageCode,
  kids: boolean
): Promise<{ personName: string | null; department: string | null; items: CatalogItem[] }> {
  if (!getTmdbKey()) {
    return { personName: null, department: null, items: [] };
  }

  const language = toTmdbLang(lang);
  const searchRes = await tmdbFetch<TmdbCreditsPersonResponse>("/search/person", {
    query: personQuery,
    language,
    include_adult: false,
    page: 1,
  });

  const person = searchRes?.results?.[0];
  if (!person) {
    return { personName: null, department: null, items: [] };
  }

  const credits = await tmdbFetch<TmdbPersonCombinedCredits>(
    `/person/${person.id}/combined_credits`,
    { language }
  );

  const isDirector = (person.known_for_department || "").toLowerCase() === "directing";
  const crewDirecting = (credits?.crew ?? []).filter(
    (c) => c.job === "Director" || c.job === "Creator" || c.department === "Directing"
  );
  const castItems = credits?.cast ?? [];
  const rawPool = isDirector && crewDirecting.length > 0
    ? [...crewDirecting, ...castItems]
    : [...castItems, ...crewDirecting];

  const seen = new Set<string>();
  const mapped: CatalogItem[] = [];
  for (const raw of rawPool) {
    if (raw.media_type !== "movie" && raw.media_type !== "tv") continue;
    if (raw.adult) continue;
    const key = `${raw.media_type}:${raw.id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const item = mapTmdbItem(raw, raw.media_type);
    if (kids) {
      const kidSafe =
        item.genreIds.includes(16) ||
        item.genreIds.includes(10751) ||
        item.genreIds.includes(10762);
      if (!kidSafe || item.genreIds.includes(27) || item.genreIds.includes(80)) continue;
    }
    if (item.voteCount < 40 && item.rating < 6.5) continue;
    mapped.push(item);
  }

  mapped.sort(
    (a, b) =>
      b.rating * 1.4 +
      Math.log10(b.voteCount + 10) * 2.2 -
      (a.rating * 1.4 + Math.log10(a.voteCount + 10) * 2.2)
  );

  return {
    personName: person.name,
    department: person.known_for_department ?? null,
    items: mapped.slice(0, 12),
  };
}

export async function searchDirectTitles(
  query: string,
  lang: LanguageCode,
  kids: boolean
): Promise<CatalogItem[]> {
  if (!getTmdbKey()) {
    const demo = getDemoSearchCatalog(query, "all", lang, kids);
    return demo.results.slice(0, 8);
  }

  const language = toTmdbLang(lang);
  const res = await tmdbFetch<TmdbListResponse>("/search/multi", {
    query,
    language,
    include_adult: false,
    page: 1,
  });

  if (!res?.results?.length) return [];

  const seen = new Set<string>();
  const items: CatalogItem[] = [];
  for (const raw of res.results) {
    if (raw.media_type !== "movie" && raw.media_type !== "tv") continue;
    if (raw.adult) continue;
    const key = `${raw.media_type}:${raw.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const item = mapTmdbItem(raw, raw.media_type);
    if (kids) {
      const kidSafe =
        item.genreIds.includes(16) ||
        item.genreIds.includes(10751) ||
        item.genreIds.includes(10762);
      if (!kidSafe || item.genreIds.includes(27) || item.genreIds.includes(80)) continue;
    }
    items.push(item);
  }

  return items.slice(0, 8);
}
