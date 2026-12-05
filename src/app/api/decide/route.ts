import { NextRequest, NextResponse } from "next/server";
import { DEMO_RECORDS, demoRecordToItem } from "@/lib/demo-data";
import { computeMatchScore, getMoodById, getMoodLabel } from "@/lib/personalization";
import { discoverCatalog } from "@/lib/tmdb";
import type {
  CatalogItem,
  DecideRequest,
  DecideResponse,
  LanguageCode,
  MoodId,
  PersonalityTraitId,
} from "@/lib/types";

const VALID_MOODS = new Set<MoodId>([
  "adrenaline",
  "mindbender",
  "comfort",
  "emotional",
  "dark",
  "fantasy",
]);

function shuffleTopTier(items: CatalogItem[]): CatalogItem[] {
  // Keep strong matches near top while introducing pleasant variety
  const top = items.slice(0, 10);
  for (let i = top.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [top[i], top[j]] = [top[j], top[i]];
  }
  return [...top, ...items.slice(10)];
}

export async function POST(request: NextRequest) {
  let body: Partial<DecideRequest> = {};
  try {
    body = (await request.json()) as Partial<DecideRequest>;
  } catch {
    body = {};
  }

  const mood: MoodId = body.mood && VALID_MOODS.has(body.mood) ? body.mood : "mindbender";
  const mediaType =
    body.mediaType === "movie" || body.mediaType === "tv" ? body.mediaType : "all";
  const maxRuntime =
    typeof body.maxRuntime === "number" && body.maxRuntime > 0 ? body.maxRuntime : null;
  const providerIds = Array.isArray(body.providerIds)
    ? body.providerIds.filter((n) => typeof n === "number")
    : [];
  const traits: PersonalityTraitId[] = Array.isArray(body.traits) ? body.traits : [];
  const favoriteGenreIds = Array.isArray(body.favoriteGenreIds) ? body.favoriteGenreIds : [];
  const excludeSet = new Set(Array.isArray(body.excludeKeys) ? body.excludeKeys : []);
  const lang: LanguageCode = body.lang === "en" ? "en" : "es";
  const kids = Boolean(body.kids);

  const moodDef = getMoodById(mood);
  const providerId = providerIds.length > 0 ? providerIds[0] : null;
  const page = Math.min(3, Math.floor(excludeSet.size / 8) + 1);

  const queries = [];
  if (mediaType === "movie" || mediaType === "all") {
    queries.push(
      discoverCatalog({
        type: "movie",
        lang,
        kids,
        genre: moodDef.movieGenres[0],
        minRating: moodDef.minRating,
        maxRuntime,
        providerId,
        sortBy: "popularity.desc",
        page,
      })
    );
  }
  if (mediaType === "tv" || mediaType === "all") {
    queries.push(
      discoverCatalog({
        type: "tv",
        lang,
        kids,
        genre: moodDef.tvGenres[0],
        minRating: moodDef.minRating,
        providerId,
        sortBy: "popularity.desc",
        page,
      })
    );
  }

  const results = await Promise.all(queries);
  const isDemo = results[0]?.isDemo ?? false;

  let pool: CatalogItem[] = [];
  const seen = new Set<string>();
  for (const res of results) {
    for (const item of res.results) {
      const key = `${item.mediaType}-${item.id}`;
      if (excludeSet.has(key) || seen.has(key)) continue;
      seen.add(key);
      pool.push({
        ...item,
        matchScore: computeMatchScore(item, mood, traits, favoriteGenreIds, false),
      });
    }
  }

  // Fallback broadening if strict provider/runtime returned empty
  if (pool.length === 0) {
    const broad = await discoverCatalog({
      type: mediaType === "tv" ? "tv" : "movie",
      lang,
      kids,
      genre: mediaType === "tv" ? moodDef.tvGenres[0] : moodDef.movieGenres[0],
      minRating: 6.5,
      sortBy: "popularity.desc",
      page: 1,
    });
    for (const item of broad.results) {
      const key = `${item.mediaType}-${item.id}`;
      if (excludeSet.has(key) || seen.has(key)) continue;
      seen.add(key);
      pool.push({
        ...item,
        matchScore: computeMatchScore(item, mood, traits, favoriteGenreIds, false),
      });
    }
  }

  if (pool.length === 0 && isDemo) {
    pool = DEMO_RECORDS.filter((r) => !kids || r.isKidFriendly)
      .map((r) => demoRecordToItem(r, lang))
      .filter((i) => !excludeSet.has(`${i.mediaType}-${i.id}`))
      .map((item) => ({
        ...item,
        matchScore: computeMatchScore(item, mood, traits, favoriteGenreIds, false),
      }));
  }

  pool.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
  const randomized = shuffleTopTier(pool);
  const pick = randomized[0] ?? null;

  const moodLabel = getMoodLabel(mood, lang);
  const reason = pick
    ? lang === "es"
      ? `Elegida para tu ánimo ${moodDef.emoji} ${moodLabel} con ${pick.matchScore ?? 92}% de afinidad y puntaje ${pick.rating.toFixed(1)} en IMDb/TMDB.`
      : `Picked for your ${moodDef.emoji} ${moodLabel} mood with ${pick.matchScore ?? 92}% match and a ${pick.rating.toFixed(1)} rating.`
    : lang === "es"
      ? "No quedaron más opciones con estos filtros. Prueba ampliando el tiempo o quitando plataformas."
      : "No more picks left for these filters. Try relaxing runtime or streaming services.";

  const response: DecideResponse = {
    isDemo,
    pick,
    alternativesCount: Math.max(0, randomized.length - 1),
    reason,
  };

  return NextResponse.json(response);
}
