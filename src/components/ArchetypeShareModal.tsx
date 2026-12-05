"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Download, Share2, Sparkles, X } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import {
  PERSONALITY_TRAITS,
  computeArchetype,
  getMoodById,
} from "@/lib/personalization";
import type { LanguageCode, UserProfile } from "@/lib/types";

interface ArchetypeShareModalProps {
  displayName: string;
  profile: UserProfile;
  lang: LanguageCode;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function ArchetypeShareModal({
  displayName,
  profile,
  lang,
  onClose,
}: ArchetypeShareModalProps) {
  const t = UI_TEXT[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sharedFeedback, setSharedFeedback] = useState(false);

  const archetype = computeArchetype(profile);
  const mood = getMoodById(profile.mood);
  const archetypeName = lang === "es" ? archetype.nameEs : archetype.nameEn;
  const archetypeQuote = lang === "es" ? archetype.quoteEs : archetype.quoteEn;
  const moodLabel = lang === "es" ? mood.labelEs : mood.labelEn;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    // 1. Rich dark obsidian background + golden cinematic auras
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#141108");
    bgGrad.addColorStop(0.45, "#090910");
    bgGrad.addColorStop(1, "#050508");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const glow1 = ctx.createRadialGradient(W * 0.8, H * 0.16, 40, W * 0.8, H * 0.16, 680);
    glow1.addColorStop(0, "rgba(245, 197, 24, 0.34)");
    glow1.addColorStop(1, "rgba(245, 197, 24, 0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(W * 0.18, H * 0.78, 20, W * 0.18, H * 0.78, 620);
    glow2.addColorStop(0, `${mood.accent}44`);
    glow2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // Subtle editorial outer frame
    drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 56);
    ctx.strokeStyle = "rgba(245, 197, 24, 0.28)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Decorative cinema rings
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W * 0.82, H * 0.2, 260, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W * 0.82, H * 0.2, 360, 0, Math.PI * 2);
    ctx.stroke();

    // 2. Top Brand Pill + DNA Badge
    drawRoundedRect(ctx, 96, 110, 290, 74, 37);
    ctx.fillStyle = "#f5c518";
    ctx.fill();
    ctx.fillStyle = "#09090d";
    ctx.font = "900 34px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("SIGMA IMDb", 138, 159);

    drawRoundedRect(ctx, W - 296, 110, 200, 74, 37);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();
    ctx.strokeStyle = "rgba(245,197,24,0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#f5c518";
    ctx.font = "800 30px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(archetype.badge, W - 252, 158);

    // 3. User subtitle + Huge Archetype Title
    ctx.fillStyle = "rgba(255,255,255,0.62)";
    ctx.font = "700 34px 'Segoe UI', system-ui, sans-serif";
    const ownerLine =
      lang === "es"
        ? `ADN CINÉFILO DE ${displayName.toUpperCase()}`
        : `${displayName.toUpperCase()}'S CINEPHILE DNA`;
    ctx.fillText(ownerLine.slice(0, 34), 96, 320);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 94px 'Segoe UI', system-ui, sans-serif";
    const titleLines = wrapCanvasText(ctx, archetypeName, W - 192);
    let y = 435;
    for (const line of titleLines.slice(0, 3)) {
      ctx.fillText(line, 96, y);
      y += 108;
    }

    // Gold accent divider bar
    drawRoundedRect(ctx, 96, y - 40, 140, 10, 5);
    ctx.fillStyle = "#f5c518";
    ctx.fill();

    // 4. Quote
    ctx.fillStyle = "rgba(255,255,255,0.84)";
    ctx.font = "500 38px 'Segoe UI', system-ui, sans-serif";
    const quoteLines = wrapCanvasText(ctx, `“${archetypeQuote}”`, W - 192);
    y += 38;
    for (const line of quoteLines.slice(0, 4)) {
      ctx.fillText(line, 96, y);
      y += 54;
    }

    // 5. Active Mood Card
    y = Math.max(y + 44, 900);
    drawRoundedRect(ctx, 96, y, W - 192, 165, 36);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#f5c518";
    ctx.font = "800 26px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(lang === "es" ? "ÁNIMO ACTUAL" : "CURRENT MOOD", 140, y + 60);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 48px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`${mood.emoji}  ${moodLabel}`, 140, y + 125);

    // 6. Personality Traits Chips
    y += 210;
    const traitLabels = profile.traits
      .map((tid) => PERSONALITY_TRAITS.find((tr) => tr.id === tid))
      .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr))
      .slice(0, 3);

    if (traitLabels.length > 0) {
      let cx = 96;
      ctx.font = "700 28px 'Segoe UI', system-ui, sans-serif";
      for (const tr of traitLabels) {
        const label = `${tr.emoji} ${lang === "es" ? tr.labelEs : tr.labelEn}`;
        const tw = ctx.measureText(label).width + 58;
        if (cx + tw > W - 96) {
          cx = 96;
          y += 82;
        }
        drawRoundedRect(ctx, cx, y, tw, 64, 32);
        ctx.fillStyle = "rgba(245,197,24,0.14)";
        ctx.fill();
        ctx.strokeStyle = "rgba(245,197,24,0.45)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#f5c518";
        ctx.fillText(label, cx + 28, y + 42);
        cx += tw + 18;
      }
      y += 108;
    }

    // 7. Favorite Titles Card
    const favs = profile.favoriteTitles.slice(0, 4);
    if (favs.length > 0) {
      drawRoundedRect(ctx, 96, y, W - 192, 95 + favs.length * 76, 36);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.font = "800 26px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(
        lang === "es" ? "TÍTULOS QUE ME MARCARON" : "TITLES THAT DEFINED ME",
        140,
        y + 58
      );

      let fy = y + 122;
      for (const fav of favs) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 34px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText(fav.title.slice(0, 32), 140, fy);

        ctx.fillStyle = "#f5c518";
        ctx.font = "800 30px 'Segoe UI', system-ui, sans-serif";
        const ratingStr = `★ ${fav.rating.toFixed(1)}`;
        const rw = ctx.measureText(ratingStr).width;
        ctx.fillText(ratingStr, W - 140 - rw, fy);
        fy += 74;
      }
    }

    // 8. Footer Branding
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "700 28px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(
      lang === "es" ? "DESCUBRE TU ADN CINÉFILO EN" : "DISCOVER YOUR CINEPHILE DNA AT",
      96,
      H - 160
    );
    ctx.fillStyle = "#f5c518";
    ctx.font = "900 38px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("sigma-imdb.vercel.app", 96, H - 108);
  }, [archetype.badge, archetypeName, archetypeQuote, displayName, lang, mood.accent, mood.emoji, moodLabel, profile.favoriteTitles, profile.traits]);

  const exportBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) return resolve(null);
      canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
    });

  const handleDownload = async () => {
    const blob = await exportBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sigmaimdb-adn-${archetype.id}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setSharedFeedback(true);
    setTimeout(() => setSharedFeedback(false), 2200);
  };

  const handleNativeShare = async () => {
    const blob = await exportBlob();
    if (!blob) return;

    const file = new File([blob], `sigmaimdb-adn-${archetype.id}.png`, {
      type: "image/png",
    });

    const shareText =
      lang === "es"
        ? `Mi ADN Cinéfilo en SigmaIMDb es "${archetypeName}" (${mood.emoji} ${moodLabel}). Descubre el tuyo en https://sigma-imdb.vercel.app`
        : `My SigmaIMDb Cinephile DNA is "${archetypeName}" (${mood.emoji} ${moodLabel}). Discover yours at https://sigma-imdb.vercel.app`;

    if (
      typeof navigator !== "undefined" &&
      "share" in navigator &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          title: `SigmaIMDb · ${archetypeName}`,
          text: shareText,
          files: [file],
        });
        setSharedFeedback(true);
        setTimeout(() => setSharedFeedback(false), 2200);
        return;
      } catch {
        // Fall through to PNG download if user cancels or desktop rejects files
      }
    }

    await handleDownload();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/82 px-4 py-6 backdrop-blur-md"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.shareCard.title}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl bg-[#101019] p-6 shadow-2xl ring-1 ring-[#f5c518]/35"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.modal.close}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-white ring-1 ring-white/15 transition hover:bg-[#f5c518] hover:text-[#09090d]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 pr-10">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#f5c518]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>9:16 Stories</span>
          </div>
          <h2 className="mt-1 text-xl font-extrabold text-white">{t.shareCard.title}</h2>
          <p className="mt-0.5 text-xs text-white/60">{t.shareCard.subtitle}</p>
        </div>

        {/* Live 9:16 HD Story Canvas Preview */}
        <div className="mx-auto w-full max-w-[270px] overflow-hidden rounded-2xl bg-black shadow-[0_20px_50px_rgba(0,0,0,0.75)] ring-1 ring-white/15">
          <canvas
            ref={canvasRef}
            className="block aspect-[9/16] w-full"
          />
        </div>

        {/* Share & Download Buttons */}
        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#f5c518] px-5 py-3 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
          >
            {sharedFeedback ? (
              <Check className="h-4 w-4 stroke-[2.6]" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            <span>{sharedFeedback ? t.shareCard.copied : t.shareCard.shareNative}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-white/10 px-4 py-3 text-sm font-bold text-white ring-1 ring-white/15 transition hover:bg-white/18"
          >
            <Download className="h-4 w-4" />
            <span>{t.shareCard.downloadPng}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
