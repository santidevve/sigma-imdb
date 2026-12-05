"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Clapperboard, Share2, Star } from "lucide-react";
import { getSharedListById } from "@/lib/firebase";
import { UI_TEXT } from "@/lib/i18n";
import type { CatalogItem, SharedList } from "@/lib/types";
import { TitleDetailModal } from "./TitleDetailModal";

interface PublicListViewProps {
  listId: string;
}

export function PublicListView({ listId }: PublicListViewProps) {
  const t = UI_TEXT.es;
  const [list, setList] = useState<SharedList | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [selected, setSelected] = useState<CatalogItem | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      try {
        const fetched = await getSharedListById(listId);
        if (active) setList(fetched);
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [listId]);

  const handleShare = async () => {
    const url = window.location.href;
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: list ? `${list.emoji} ${list.title} · SigmaIMDb` : "SigmaIMDb",
          url,
        });
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07070b] text-white">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f5c518]/25 border-t-[#f5c518]" />
      </div>
    );
  }

  if (!list) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07070b] px-6 text-center text-white">
        <div className="glass-panel max-w-md space-y-4 rounded-3xl p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518] text-[#09090d]">
            <Clapperboard className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold">{t.lists.listNotFound}</h1>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-6 py-2.5 text-sm font-extrabold text-[#09090d]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.lists.backToApp}</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07070b] text-white">
      <header className="border-b border-white/8 bg-[#0b0b12]/90 px-4 py-4 backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d]">
              <Clapperboard className="h-5 w-5 stroke-[2.3]" />
            </div>
            <span className="text-sm font-extrabold text-white">
              Sigma
              <span className="ml-1 rounded bg-[#f5c518] px-1.5 py-0.5 text-xs font-black text-[#09090d]">
                IMDb
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#f5c518] px-4 py-2 text-xs font-extrabold text-[#09090d]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>{copied ? t.lists.linkCopied : t.lists.copyLink}</span>
            </button>
            <Link
              href="/"
              className="rounded-full bg-white/8 px-4 py-2 text-xs font-bold text-white/85 ring-1 ring-white/12 hover:bg-white/15"
            >
              {t.lists.backToApp}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-8">
        <div className="glass-panel rounded-3xl p-6 sm:p-8">
          <span className="text-4xl">{list.emoji}</span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {list.title}
          </h1>
          {list.description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">
              {list.description}
            </p>
          )}
          <p className="mt-4 text-xs font-bold text-[#f5c518]">
            {t.lists.curatedBy} {list.ownerName} · {list.items.length}{" "}
            {list.items.length === 1 ? "título" : t.lists.titlesCount}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {list.items.map((item) => (
            <button
              key={`${item.mediaType}-${item.id}`}
              type="button"
              onClick={() => setSelected(item)}
              className="group relative overflow-hidden rounded-2xl bg-[#12121b] text-left ring-1 ring-white/10 transition hover:-translate-y-1 hover:ring-[#f5c518]/70"
            >
              <div className="relative aspect-[2/3] w-full">
                <img
                  src={item.posterUrl}
                  alt={item.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07070b] via-transparent to-transparent" />
                <div className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 text-xs font-bold text-[#f5c518]">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <span>{item.rating.toFixed(1)}</span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <p className="text-[11px] font-semibold text-white/65">{item.releaseYear}</p>
                  <p className="line-clamp-2 text-sm font-bold text-white group-hover:text-[#f5c518]">
                    {item.title}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      </main>

      {selected && (
        <TitleDetailModal
          mediaType={selected.mediaType}
          id={selected.id}
          lang="es"
          isInWatchlist={() => false}
          onToggleWatchlist={() => {}}
          onOpenPlayer={(item) => {
            window.open(
              `https://www.youtube.com/results?search_query=${encodeURIComponent(
                `${item.title} official trailer`
              )}`,
              "_blank",
              "noopener,noreferrer"
            );
          }}
          onSelectRelated={(rel) => setSelected(rel)}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
