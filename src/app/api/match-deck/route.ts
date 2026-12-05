import { NextRequest, NextResponse } from "next/server";
import { DEMO_RECORDS, demoRecordToItem } from "@/lib/demo-data";
import { getMoodById } from "@/lib/personalization";
import { discoverCatalog } from "@/lib/tmdb";
import type { CatalogItem, LanguageCode, MoodId } from "@/lib/types";

const VALID_MOODS = new Set<MoodId>([
  "adrenaline",
  "mindbender",
  "comfort",
  "emotional",
  "dark",
  "fantasy",
]);

export async function POST(request: NextRequest) {
  let body: {
    mood?: MoodId;
    mediaType?: "movie" | "tv" | "all";
    maxRuntime?: number | null;
    lang?: LanguageCode;
    kids?: boolean;
  } = {};

  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const mood: MoodId = body.mood && VALID_MOODS.has(body.mood) ? body.mood : "adrenaline";
  const mediaType =
    body.mediaType === "movie" || body.mediaType === "tv" ? body.mediaType : "all";
  const maxRuntime =
    typeof body.maxRuntime === "number" && body.maxRuntime > 0 ? body.maxRuntime : null;
  const lang: LanguageCode = body.lang === "en" ? "en" : "es";
  const kids = Boolean(body.kids);
  const moodDef = getMoodById(mood);

  const calls = [];
  if (mediaType === "movie" || mediaType === "all") {
    calls.push(
      discoverCatalog({
        type: "movie",
        lang,
        kids,
        genre: moodDef.movieGenres[0],
        minRating: moodDef.minRating,
        maxRuntime,
        sortBy: "popularity.desc",
        page: 1,
      })
    );
  }
  if (mediaType === "tv" || mediaType === "all") {
    calls.push(
      discoverCatalog({
        type: "tv",
        lang,
        kids,
        genre: moodDef.tvGenres[0],
        minRating: moodDef.minRating,
        sortBy: "popularity.desc",
        page: 1,
      })
    );
  }

  const responses = await Promise.all(calls);
  const isDemo = responses[0]?.isDemo ?? false;

  const seen = new Set<string>();
  let deck: CatalogItem[] = [];
  for (const res of responses) {
    for (const item of res.results) {
      const key = `${item.mediaType}-${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      deck.push(item);
    }
  }

  if (deck.length < 6 && isDemo) {
    for (const r of DEMO_RECORDS) {
      if (kids && !r.isKidFriendly) continue;
      const item = demoRecordToItem(r, lang);
      const key = `${item.mediaType}-${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      deck.push(item);
    }
  }

  // Shuffle deck for fresh room variety and cap at 12 crisp cards
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  deck = deck.slice(0, 12);

  return NextResponse.json({ isDemo, deck });
}
