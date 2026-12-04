import { NextRequest, NextResponse } from "next/server";
import { getHomeCatalog } from "@/lib/tmdb";
import type { LanguageCode } from "@/lib/types";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const lang: LanguageCode = searchParams.get("lang") === "en" ? "en" : "es";
  const kids = searchParams.get("kids") === "true";

  const data = await getHomeCatalog(lang, kids);
  return NextResponse.json(data);
}
