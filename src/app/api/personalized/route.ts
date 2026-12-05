import { NextRequest, NextResponse } from "next/server";
import { DEMO_RECORDS, demoRecordToItem } from "@/lib/demo-data";
import {
  computeArchetype,
  computeMatchScore,
  getMoodById,
  getMoodLabel,
} from "@/lib/personalization";
import { discoverCatalog, getTitleDetails } from "@/lib/tmdb";
import type {
  CatalogItem,
  FavoriteTitleSeed,
  LanguageCode,
  MoodId,
  PersonalizedCatalogResponse,
  PersonalizedRow,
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

interface PersonalizedRequestBody {
  mood?: MoodId;
  traits?: PersonalityTraitId[];
  favoriteTitles?: FavoriteTitleSeed[];
  lang?: LanguageCode;
  kids?: boolean;
}

function dedupeAndScore(
  items: CatalogItem[],
  excludeKeys: Set<string>,
  mood: MoodId,
  traits: PersonalityTraitId[],
  favoriteGenreIds: number[],
  fromFavoriteRec: boolean
): CatalogItem[] {
  const seen = new Set<string>();
  const out: CatalogItem[] = [];
  for (const item of items) {
    const key = `${item.mediaType}-${item.id}`;
    if (excludeKeys.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push({
      ...item,
      matchScore: computeMatchScore(item, mood, traits, favoriteGenreIds, fromFavoriteRec),
    });
  }
  return out.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
}

export async function POST(request: NextRequest) {
  let body: PersonalizedRequestBody = {};
  try {
    body = (await request.json()) as PersonalizedRequestBody;
  } catch {
    body = {};
  }

  const mood: MoodId = body.mood && VALID_MOODS.has(body.mood) ? body.mood : "mindbender";
  const traits: PersonalityTraitId[] = Array.isArray(body.traits) ? body.traits.slice(0, 5) : [];
  const favoriteTitles: FavoriteTitleSeed[] = Array.isArray(body.favoriteTitles)
    ? body.favoriteTitles.slice(0, 6)
    : [];
  const lang: LanguageCode = body.lang === "en" ? "en" : "es";
  const kids = Boolean(body.kids);

  const moodDef = getMoodById(mood);
  const moodLabel = getMoodLabel(mood, lang);
  const archetype = computeArchetype({ mood, traits });
  const archetypeName = lang === "es" ? archetype.nameEs : archetype.nameEn;

  const excludeKeys = new Set(favoriteTitles.map((f) => `${f.mediaType}-${f.id}`));
  const favoriteGenreIds = Array.from(
    new Set(favoriteTitles.flatMap((f) => f.genreIds ?? []))
  );

  // Determine trait-driven filters
  const minRating = traits.includes("masterpieces")
    ? Math.max(8.0, moodDef.minRating)
    : moodDef.minRating;
  const decade = traits.includes("classics")
    ? "1990"
    : traits.includes("new_releases")
      ? "2020"
      : null;
  const originalLanguage = traits.includes("international")
    ? mood === "fantasy"
      ? "ja"
      : "ko"
    : null;

  const primaryType = traits.includes("binge_series") ? "tv" : "movie";
  const primaryGenre =
    primaryType === "tv" ? moodDef.tvGenres[0] : moodDef.movieGenres[0];
  const secondaryGenre =
    primaryType === "tv"
      ? moodDef.tvGenres[1] ?? moodDef.tvGenres[0]
      : moodDef.movieGenres[1] ?? moodDef.movieGenres[0];

  const [moodDiscoverPrimary, moodDiscoverSecondary, fav1Detail, fav2Detail] =
    await Promise.all([
      discoverCatalog({
        type: primaryType,
        lang,
        kids,
        genre: primaryGenre,
        minRating,
        decade: decade ?? undefined,
        sortBy: traits.includes("masterpieces") ? "vote_average.desc" : "popularity.desc",
        page: 1,
      }),
      discoverCatalog({
        type: primaryType === "movie" ? "tv" : "movie",
        lang,
        kids,
        genre: secondaryGenre,
        minRating: Math.max(6.8, minRating - 0.3),
        originalLanguage: originalLanguage ?? undefined,
        sortBy: "vote_average.desc",
        page: 1,
      }),
      favoriteTitles[0]
        ? getTitleDetails(favoriteTitles[0].mediaType, favoriteTitles[0].id, lang)
        : Promise.resolve(null),
      favoriteTitles[1]
        ? getTitleDetails(favoriteTitles[1].mediaType, favoriteTitles[1].id, lang)
        : Promise.resolve(null),
    ]);

  const isDemo = moodDiscoverPrimary.isDemo;
  const rows: PersonalizedRow[] = [];

  // Row 1: For Your Current Mood
  let moodItems = dedupeAndScore(
    [...moodDiscoverPrimary.results, ...moodDiscoverSecondary.results.slice(0, 6)],
    excludeKeys,
    mood,
    traits,
    favoriteGenreIds,
    false
  );

  // If filters were too strict (e.g. kids + classics), broaden smoothly
  if (moodItems.length < 4 && isDemo) {
    const fallbackDemo = DEMO_RECORDS.filter((r) => !kids || r.isKidFriendly).map((r) =>
      demoRecordToItem(r, lang)
    );
    moodItems = dedupeAndScore(
      fallbackDemo,
      excludeKeys,
      mood,
      traits,
      favoriteGenreIds,
      false
    );
  }

  if (moodItems.length > 0) {
    rows.push({
      id: `mood-${mood}`,
      title:
        lang === "es"
          ? `${moodDef.emoji} Para tu ánimo de hoy: ${moodLabel}`
          : `${moodDef.emoji} For your mood right now: ${moodLabel}`,
      subtitle: lang === "es" ? moodDef.subtitleEs : moodDef.subtitleEn,
      items: moodItems.slice(0, 14),
    });
  }

  // Row 2: Because you loved Favorite #1
  if (favoriteTitles[0] && fav1Detail) {
    const rawRecs = [...fav1Detail.recommendations, ...fav1Detail.similar];
    const filteredRecs = kids
      ? rawRecs.filter(
          (i) =>
            i.isKidFriendly ||
            i.genreIds.includes(16) ||
            i.genreIds.includes(10751) ||
            i.genreIds.includes(10762)
        )
      : rawRecs;
    const scored = dedupeAndScore(
      filteredRecs,
      excludeKeys,
      mood,
      traits,
      favoriteGenreIds,
      true
    );
    if (scored.length > 0) {
      rows.push({
        id: `because-${favoriteTitles[0].id}`,
        title:
          lang === "es"
            ? `Porque te encantó ${favoriteTitles[0].title}`
            : `Because you loved ${favoriteTitles[0].title}`,
        items: scored.slice(0, 12),
      });
    }
  }

  // Row 3: Because you loved Favorite #2
  if (favoriteTitles[1] && fav2Detail) {
    const rawRecs = [...fav2Detail.recommendations, ...fav2Detail.similar];
    const filteredRecs = kids
      ? rawRecs.filter(
          (i) =>
            i.isKidFriendly ||
            i.genreIds.includes(16) ||
            i.genreIds.includes(10751) ||
            i.genreIds.includes(10762)
        )
      : rawRecs;
    const scored = dedupeAndScore(
      filteredRecs,
      excludeKeys,
      mood,
      traits,
      favoriteGenreIds,
      true
    );
    if (scored.length > 0) {
      rows.push({
        id: `because-${favoriteTitles[1].id}`,
        title:
          lang === "es"
            ? `Porque te encantó ${favoriteTitles[1].title}`
            : `Because you loved ${favoriteTitles[1].title}`,
        items: scored.slice(0, 12),
      });
    }
  }

  // Row 4: Gems for your Cinephile Archetype DNA
  const dnaPool = [
    ...moodDiscoverSecondary.results,
    ...(fav1Detail?.similar ?? []),
    ...(fav2Detail?.recommendations ?? []),
  ];
  const dnaItems = dedupeAndScore(
    dnaPool,
    new Set([
      ...excludeKeys,
      ...(rows[0]?.items.slice(0, 6).map((i) => `${i.mediaType}-${i.id}`) ?? []),
    ]),
    mood,
    traits,
    favoriteGenreIds,
    false
  );

  if (dnaItems.length > 0) {
    rows.push({
      id: `dna-${archetype.id}`,
      title:
        lang === "es"
          ? `Joyas para tu ADN: ${archetypeName}`
          : `Gems for your DNA: ${archetypeName}`,
      subtitle: lang === "es" ? archetype.summaryEs : archetype.summaryEn,
      items: dnaItems.slice(0, 12),
    });
  }

  const response: PersonalizedCatalogResponse = {
    isDemo,
    mood,
    rows,
  };

  return NextResponse.json(response);
}
