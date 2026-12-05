"use client";

import { useState } from "react";
import {
  Bookmark,
  Check,
  ExternalLink,
  FolderPlus,
  Globe,
  Lock,
  Plus,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { CatalogItem, LanguageCode, MediaType, SharedList } from "@/lib/types";
import { MediaCard } from "./MediaCard";

interface MyListViewProps {
  items: CatalogItem[];
  sharedLists: SharedList[];
  lang: LanguageCode;
  isInWatchlist: (item: CatalogItem) => boolean;
  onSelect: (item: CatalogItem) => void;
  onPlayTrailer?: (item: CatalogItem) => void;
  onToggleWatchlist: (item: CatalogItem) => void;
  onCreateList: (input: {
    title: string;
    description: string;
    emoji: string;
    isPublic: boolean;
  }) => Promise<void>;
  onRemoveFromList: (listId: string, item: CatalogItem) => Promise<void>;
  onDeleteList: (listId: string) => Promise<void>;
  onClearAll: () => void;
  onExplore: () => void;
}

const LIST_EMOJIS = ["🎬", "🔥", "🧠", "🍿", "🌙", "👻", "💛", "🏆", "✨", "❤️"];

export function MyListView({
  items,
  sharedLists,
  lang,
  isInWatchlist,
  onSelect,
  onPlayTrailer,
  onToggleWatchlist,
  onCreateList,
  onRemoveFromList,
  onDeleteList,
  onClearAll,
  onExplore,
}: MyListViewProps) {
  const t = UI_TEXT[lang];
  const [section, setSection] = useState<"saved" | "collections">("saved");
  const [filter, setFilter] = useState<"all" | MediaType>("all");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newEmoji, setNewEmoji] = useState("🎬");
  const [newPublic, setNewPublic] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedListId, setExpandedListId] = useState<string | null>(null);

  const filtered =
    filter === "all" ? items : items.filter((item) => item.mediaType === filter);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      await onCreateList({
        title: newTitle.trim(),
        description: newDesc.trim(),
        emoji: newEmoji,
        isPublic: newPublic,
      });
      setNewTitle("");
      setNewDesc("");
      setNewEmoji("🎬");
      setNewPublic(true);
      setShowCreateForm(false);
    } finally {
      setCreating(false);
    }
  };

  const handleShareList = async (list: SharedList) => {
    const url = `${window.location.origin}/list/${list.id}`;
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `${list.emoji} ${list.title} · SigmaIMDb`,
          text: list.description || list.title,
          url,
        });
        setCopiedId(list.id);
        setTimeout(() => setCopiedId(null), 2000);
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(list.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-28 pb-16 sm:px-8 lg:px-12">
      {/* Header + Section Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <span className="h-7 w-1.5 rounded-full bg-[#f5c518]" />
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {section === "saved" ? t.watchlist.title : t.lists.tabCollections}
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-white/60">
            {section === "saved" ? t.watchlist.subtitle : t.lists.emptyCollectionsDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-white/6 p-1 ring-1 ring-white/10">
            <button
              type="button"
              onClick={() => setSection("saved")}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                section === "saved"
                  ? "bg-[#f5c518] text-[#09090d]"
                  : "text-white/70 hover:text-white"
              }`}
            >
              {t.lists.tabSaved} ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setSection("collections")}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                section === "collections"
                  ? "bg-[#f5c518] text-[#09090d]"
                  : "text-white/70 hover:text-white"
              }`}
            >
              {t.lists.tabCollections} ({sharedLists.length})
            </button>
          </div>

          {section === "collections" && (
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#f5c518] px-4 py-2 text-xs font-extrabold text-[#09090d] shadow-md shadow-[#f5c518]/25 transition hover:bg-[#ffcf2e]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.lists.createNew}</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: SAVED WATCHLIST */}
      {section === "saved" && (
        <>
          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["all", t.watchlist.all],
                  ["movie", t.watchlist.movies],
                  ["tv", t.watchlist.tv],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    filter === key
                      ? "bg-[#f5c518] text-[#09090d]"
                      : "bg-white/8 text-white/75 ring-1 ring-white/10 hover:bg-white/15"
                  }`}
                >
                  {label}
                </button>
              ))}

              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-3.5 py-1.5 text-xs font-bold text-red-300 ring-1 ring-red-400/30 transition hover:bg-red-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.watchlist.clearAll}</span>
              </button>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="glass-panel flex flex-col items-center justify-center rounded-3xl px-6 py-24 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518]/15 text-[#f5c518] ring-1 ring-[#f5c518]/30">
                <Bookmark className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-extrabold text-white">{t.watchlist.emptyTitle}</h2>
              <p className="mt-1.5 max-w-md text-sm text-white/60">{t.watchlist.emptyDesc}</p>
              <button
                type="button"
                onClick={onExplore}
                className="mt-6 rounded-full bg-[#f5c518] px-6 py-2.5 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/25 transition hover:bg-[#ffcf2e]"
              >
                {t.watchlist.exploreNow}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {filtered.map((item) => (
                <MediaCard
                  key={`${item.mediaType}-${item.id}`}
                  item={item}
                  lang={lang}
                  inWatchlist={isInWatchlist(item)}
                  onSelect={onSelect}
                  onPlayTrailer={onPlayTrailer}
                  onToggleWatchlist={onToggleWatchlist}
                  compact
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* SECTION 2: SHAREABLE CUSTOM COLLECTIONS */}
      {section === "collections" && (
        <div className="space-y-6">
          {showCreateForm && (
            <form
              onSubmit={handleCreateSubmit}
              className="glass-panel space-y-4 rounded-3xl p-6 ring-1 ring-[#f5c518]/35"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-white">{t.lists.createNew}</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="text-white/50 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="block space-y-1.5 text-xs font-bold text-white/75">
                  <span>{t.lists.titleLabel}</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={t.lists.titlePlaceholder}
                    className="w-full rounded-xl bg-[#0a0a11] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-[#f5c518]"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-bold text-white/75">
                  <span>{t.lists.descLabel}</span>
                  <input
                    type="text"
                    maxLength={300}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder={t.lists.descPlaceholder}
                    className="w-full rounded-xl bg-[#0a0a11] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 ring-1 ring-white/12 focus:outline-none focus:ring-2 focus:ring-[#f5c518]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-bold text-white/60">{t.lists.emojiLabel}:</span>
                  {LIST_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setNewEmoji(em)}
                      className={`flex h-8 w-8 items-center justify-center rounded-xl text-base transition ${
                        newEmoji === em
                          ? "bg-[#f5c518]/25 ring-2 ring-[#f5c518]"
                          : "bg-white/6 hover:bg-white/12"
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-white/85">
                  <input
                    type="checkbox"
                    checked={newPublic}
                    onChange={(e) => setNewPublic(e.target.checked)}
                    className="h-4 w-4 accent-[#f5c518]"
                  />
                  <span>{t.lists.publicLabel}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-full bg-white/8 px-4 py-2 text-xs font-bold text-white/75"
                >
                  {t.lists.cancel}
                </button>
                <button
                  type="submit"
                  disabled={creating || !newTitle.trim()}
                  className="rounded-full bg-[#f5c518] px-6 py-2 text-xs font-extrabold text-[#09090d] disabled:opacity-50"
                >
                  {t.lists.saveList}
                </button>
              </div>
            </form>
          )}

          {sharedLists.length === 0 ? (
            <div className="glass-panel flex flex-col items-center justify-center rounded-3xl px-6 py-20 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518]/15 text-[#f5c518] ring-1 ring-[#f5c518]/30">
                <FolderPlus className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-extrabold text-white">{t.lists.emptyCollections}</h2>
              <p className="mt-1.5 max-w-md text-sm text-white/60">
                {t.lists.emptyCollectionsDesc}
              </p>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-6 py-2.5 text-sm font-extrabold text-[#09090d]"
              >
                <Plus className="h-4 w-4" />
                <span>{t.lists.createNew}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {sharedLists.map((list) => {
                const expanded = expandedListId === list.id;
                return (
                  <div
                    key={list.id}
                    className="glass-panel flex flex-col justify-between space-y-4 rounded-3xl p-5 ring-1 ring-white/10"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setExpandedListId(expanded ? null : list.id)}
                          className="flex items-start gap-3 text-left"
                        >
                          <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-white/8 text-2xl ring-1 ring-white/10">
                            {list.emoji}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-base font-extrabold text-white hover:text-[#f5c518]">
                                {list.title}
                              </h3>
                              <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-bold text-white/70">
                                {list.isPublic ? (
                                  <Globe className="h-3 w-3 text-[#f5c518]" />
                                ) : (
                                  <Lock className="h-3 w-3" />
                                )}
                                {list.items.length}{" "}
                                {list.items.length === 1
                                  ? lang === "es"
                                    ? "título"
                                    : "title"
                                  : t.lists.titlesCount}
                              </span>
                            </div>
                            {list.description && (
                              <p className="mt-1 text-xs text-white/60">{list.description}</p>
                            )}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteList(list.id)}
                          title={t.lists.deleteList}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/6 text-white/50 hover:bg-red-500/20 hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Mini poster strip */}
                      {list.items.length > 0 && (
                        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                          {list.items.slice(0, expanded ? 60 : 6).map((item) => (
                            <div
                              key={`${item.mediaType}-${item.id}`}
                              className="group relative h-24 w-16 flex-shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10"
                            >
                              <button
                                type="button"
                                onClick={() => onSelect(item)}
                                className="h-full w-full"
                              >
                                <img
                                  src={item.posterUrl}
                                  alt={item.title}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveFromList(list.id, item)}
                                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white opacity-0 transition group-hover:opacity-100 hover:bg-red-500"
                                aria-label="Remove from collection"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
                      {list.isPublic && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleShareList(list)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#f5c518] px-4 py-1.5 text-xs font-extrabold text-[#09090d] transition hover:bg-[#ffcf2e]"
                          >
                            {copiedId === list.id ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Share2 className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {copiedId === list.id ? t.lists.linkCopied : t.lists.copyLink}
                            </span>
                          </button>

                          <a
                            href={`/list/${list.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-1.5 text-xs font-bold text-white/85 ring-1 ring-white/12 hover:bg-white/15"
                          >
                            <span>{t.lists.openPublic}</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
