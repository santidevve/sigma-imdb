import { NextRequest, NextResponse } from "next/server";
import { searchCatalog } from "@/lib/tmdb";
import type { LanguageCode, MediaType } from "@/lib/types";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q") || "";
  const filterParam = searchParams.get("filter");
  const filter: "all" | MediaType =
    filterParam === "movie" || filterParam === "tv" ? filterParam : "all";
  const lang: LanguageCode = searchParams.get("lang") === "en" ? "en" : "es";
  const kids = searchParams.get("kids") === "true";

  const data = await searchCatalog(q, filter, lang, kids);
  return NextResponse.json(data);
}
