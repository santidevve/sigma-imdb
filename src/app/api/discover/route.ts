import { NextRequest, NextResponse } from "next/server";
import { discoverCatalog } from "@/lib/tmdb";
import type { LanguageCode, MediaType, SortOption } from "@/lib/types";

const VALID_SORTS = new Set<SortOption>([
  "popularity.desc",
  "vote_average.desc",
  "primary_release_date.desc",
  "primary_release_date.asc",
  "title.asc",
]);

function parseNumberParam(value: string | null): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const type: MediaType = searchParams.get("type") === "tv" ? "tv" : "movie";
  const lang: LanguageCode = searchParams.get("lang") === "en" ? "en" : "es";
  const kids = searchParams.get("kids") === "true";
  const sortRaw = searchParams.get("sortBy") as SortOption | null;
  const sortBy: SortOption = sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : "popularity.desc";

  const data = await discoverCatalog({
    type,
    lang,
    kids,
    query: searchParams.get("query") || undefined,
    sortBy,
    genre: parseNumberParam(searchParams.get("genre")),
    decade: searchParams.get("decade") || null,
    year: parseNumberParam(searchParams.get("year")),
    minRating: parseNumberParam(searchParams.get("minRating")),
    originalLanguage: searchParams.get("originalLanguage") || null,
    maxRuntime: parseNumberParam(searchParams.get("maxRuntime")),
    providerId: parseNumberParam(searchParams.get("providerId")),
    page: parseNumberParam(searchParams.get("page")) ?? 1,
  });

  return NextResponse.json(data);
}
