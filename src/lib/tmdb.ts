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
