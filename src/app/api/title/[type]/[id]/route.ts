import { NextRequest, NextResponse } from "next/server";
import { getTitleDetails } from "@/lib/tmdb";
import type { LanguageCode, MediaType } from "@/lib/types";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ type: string; id: string }> }
) {
  const { type: rawType, id: rawId } = await context.params;
  const type: MediaType | null = rawType === "movie" || rawType === "tv" ? rawType : null;
  const id = Number(rawId);

  if (!type || !Number.isFinite(id)) {
    return NextResponse.json({ error: "Invalid media type or id" }, { status: 400 });
  }

  const lang: LanguageCode = request.nextUrl.searchParams.get("lang") === "en" ? "en" : "es";
  const detail = await getTitleDetails(type, id, lang);

  if (!detail) {
    return NextResponse.json({ error: "Title not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
}
