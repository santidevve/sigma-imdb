import { NextRequest, NextResponse } from "next/server";
import { getDemoRecordById } from "@/lib/demo-data";
import { getGenresForType } from "@/lib/i18n";
import type { LanguageCode, MediaType } from "@/lib/types";

function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTitle(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length <= maxChars) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const type: MediaType = searchParams.get("type") === "tv" ? "tv" : "movie";
  const id = Number(searchParams.get("id") || 0);
  const variant = searchParams.get("variant") === "backdrop" ? "backdrop" : "poster";
  const lang: LanguageCode = searchParams.get("lang") === "en" ? "en" : "es";

  const record = getDemoRecordById(type, id);
  const title = record
    ? lang === "es"
      ? record.titleEs
      : record.titleEn
    : searchParams.get("title") || "IMDb Catalog";
  const year = record ? record.releaseDate.slice(0, 4) : "";
  const rating = record ? record.imdbRating : "8.0";
  const director = record ? record.director : "";
  const [c1, c2, c3] = record ? record.palette : ["#0d111a", "#26334d", "#f5c518"];

  const genreMap = new Map(getGenresForType(type, lang).map((g) => [g.id, g.name]));
  const genreLine = record
    ? record.genreIds
        .slice(0, 2)
        .map((gid) => genreMap.get(gid))
        .filter(Boolean)
        .join("  ·  ")
    : type === "tv"
      ? "TV Series"
      : "Feature Film";

  const seed = (id * 9301 + 49297) % 233280;
  const cx1 = 15 + (seed % 70);
  const cy1 = 15 + ((seed >> 3) % 55);
  const cx2 = 85 - (seed % 45);
  const cy2 = 75 - ((seed >> 5) % 40);

  let svg: string;

  if (variant === "backdrop") {
    const lines = wrapTitle(title, 26);
    const titleTspans = lines
      .map(
        (line, i) =>
          `<tspan x="840" dy="${i === 0 ? 0 : 62}">${escapeXml(line.toUpperCase())}</tspan>`
      )
      .join("");

    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#07070c"/>
      <stop offset="48%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="glow1" cx="${cx1}%" cy="${cy1}%" r="55%">
      <stop offset="0%" stop-color="${c3}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${c3}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="${cx2}%" cy="${cy2}%" r="50%">
      <stop offset="0%" stop-color="${c2}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="vignette" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#07070c" stop-opacity="0.92"/>
      <stop offset="45%" stop-color="#07070c" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#07070c" stop-opacity="0.25"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <rect width="1280" height="720" fill="url(#glow2)"/>
  <rect width="1280" height="720" fill="url(#glow1)"/>
  <g opacity="0.14" stroke="#ffffff" fill="none">
    <circle cx="960" cy="340" r="240" stroke-width="1.2"/>
    <circle cx="960" cy="340" r="340" stroke-width="0.8"/>
    <line x1="680" y1="0" x2="1280" y2="720" stroke-width="0.8"/>
  </g>
  <rect width="1280" height="720" fill="url(#vignette)"/>
  <g opacity="0.9">
    <text x="840" y="255" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18" font-weight="700" letter-spacing="6" fill="#f5c518">${escapeXml(genreLine.toUpperCase())}</text>
    <text x="840" y="330" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="54" font-weight="900" letter-spacing="1" fill="#ffffff" fill-opacity="0.18">${titleTspans}</text>
  </g>
</svg>`;
  } else {
    const lines = wrapTitle(title, 15);
    const fontSize = lines.length >= 3 ? 34 : 40;
    const startY = 470 - (lines.length - 1) * 20;
    const titleTspans = lines
      .map(
        (line, i) =>
          `<tspan x="36" dy="${i === 0 ? 0 : fontSize + 8}">${escapeXml(line)}</tspan>`
      )
      .join("");

    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750" viewBox="0 0 500 750">
  <defs>
    <linearGradient id="pbg" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="${c2}"/>
      <stop offset="52%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="#07070c"/>
    </linearGradient>
    <radialGradient id="pglow" cx="${cx1}%" cy="28%" r="60%">
      <stop offset="0%" stop-color="${c3}" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="${c3}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="pbottom" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#07070c" stop-opacity="0"/>
      <stop offset="55%" stop-color="#07070c" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#07070c" stop-opacity="0.96"/>
    </linearGradient>
  </defs>
  <rect width="500" height="750" fill="url(#pbg)"/>
  <rect width="500" height="750" fill="url(#pglow)"/>
  <g opacity="0.16" stroke="#ffffff" fill="none">
    <circle cx="250" cy="240" r="145" stroke-width="1.5"/>
    <circle cx="250" cy="240" r="205" stroke-width="0.9"/>
    <rect x="24" y="24" width="452" height="702" rx="18" stroke-width="1" stroke-opacity="0.35"/>
  </g>
  <rect width="500" height="750" fill="url(#pbottom)"/>
  <rect x="36" y="42" width="106" height="32" rx="8" fill="#f5c518"/>
  <text x="89" y="64" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="16" font-weight="900" fill="#09090d">IMDb ${escapeXml(rating)}</text>
  ${
    year
      ? `<text x="464" y="64" text-anchor="end" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18" font-weight="700" fill="#ffffff" fill-opacity="0.72">${escapeXml(year)}</text>`
      : ""
  }
  <text x="36" y="${startY - 34}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="14" font-weight="700" letter-spacing="3" fill="#f5c518">${escapeXml(genreLine.toUpperCase())}</text>
  <text x="36" y="${startY}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="${fontSize}" font-weight="800" fill="#ffffff">${titleTspans}</text>
  ${
    director
      ? `<text x="36" y="694" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="15" font-weight="500" fill="#ffffff" fill-opacity="0.58">${escapeXml(director)}</text>`
      : ""
  }
</svg>`;
  }

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
