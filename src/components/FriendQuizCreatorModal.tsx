"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  ExternalLink,
  RefreshCw,
  Share2,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  createOrUpdateFriendQuiz,
  getFriendQuizAttempts,
  getUserFriendQuizzes,
} from "@/lib/firebase";
import {
  countUsableLiveDistractors,
  generateFriendQuizQuestions,
  quizHasPlaceholderFavoriteDistractors,
} from "@/lib/friend-quiz";
import { UI_TEXT } from "@/lib/i18n";
import { computeArchetype } from "@/lib/personalization";
import type {
  AuthUserInfo,
  CatalogItem,
  FriendQuiz,
  FriendQuizAttempt,
  HomeCatalogResponse,
  LanguageCode,
  UserProfile,
} from "@/lib/types";

interface FriendQuizCreatorModalProps {
  user: AuthUserInfo;
  displayName: string;
  profile: UserProfile;
  lang: LanguageCode;
  catalogItems?: CatalogItem[];
  onClose: () => void;
}

export function FriendQuizCreatorModal({
  user,
  displayName,
  profile,
  lang,
  catalogItems = [],
  onClose,
}: FriendQuizCreatorModalProps) {
  const t = UI_TEXT[lang];
  const [quiz, setQuiz] = useState<FriendQuiz | null>(null);
  const [attempts, setAttempts] = useState<FriendQuizAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [refreshingBoard, setRefreshingBoard] = useState(false);
  const [copied, setCopied] = useState(false);

  const catalogItemsRef = useRef<CatalogItem[]>(catalogItems);
  useEffect(() => {
    catalogItemsRef.current = catalogItems;
  }, [catalogItems]);

  const resolveLiveCatalogPool = useCallback(async (): Promise<CatalogItem[]> => {
    const current = catalogItemsRef.current;
    // Require at least 6 distinct, non-owned TMDB distractors so both Q3 and Q5 have unique real posters
    if (countUsableLiveDistractors(profile, current) >= 6) {
      return current;
    }

    try {
      const res = await fetch(`/api/home?lang=${lang}&kids=false`);
      if (res.ok) {
        const data = (await res.json()) as HomeCatalogResponse;
        const fetched = [
          ...(data.hero ?? []),
          ...(data.rows?.flatMap((row) => row.items) ?? []),
        ];
        if (fetched.length > 0) {
          return [...current, ...fetched];
        }
      }
    } catch {
      // Fall back to whatever catalog items are already available
    }
    return current;
  }, [lang, profile]);

  const buildAndSaveQuiz = useCallback(
    async (
      existingId?: string,
      existingCreatedAt?: number,
      preloadedCatalog?: CatalogItem[]
    ) => {
      const archetype = computeArchetype(profile);
      const liveCatalog = preloadedCatalog ?? (await resolveLiveCatalogPool());
      const questions = generateFriendQuizQuestions(
        profile,
        displayName,
        lang,
        Math.random,
        liveCatalog
      );
      return createOrUpdateFriendQuiz(user.uid, {
        id: existingId,
        createdAt: existingCreatedAt,
        ownerName: displayName,
        archetypeNameEs: archetype.nameEs,
        archetypeNameEn: archetype.nameEn,
        archetypeBadge: archetype.badge,
        lang,
        questions,
      });
    },
    [displayName, lang, profile, resolveLiveCatalogPool, user.uid]
  );

  const loadOrCreateQuiz = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const existingList = await getUserFriendQuizzes(user.uid);
      let activeQuiz = existingList[0] ?? null;
      if (!activeQuiz) {
        activeQuiz = await buildAndSaveQuiz();
      }
      const board = await getFriendQuizAttempts(activeQuiz.id);

      // Auto-upgrade legacy pre-fix quizzes that still hold /api/artwork distractors
      // when no friends have taken them yet and real TMDB distractors are available.
      if (board.length === 0 && quizHasPlaceholderFavoriteDistractors(activeQuiz)) {
        const liveCatalog = await resolveLiveCatalogPool();
        if (countUsableLiveDistractors(profile, liveCatalog) >= 3) {
          activeQuiz = await buildAndSaveQuiz(
            activeQuiz.id,
            activeQuiz.createdAt,
            liveCatalog
          );
        }
      }

      setQuiz(activeQuiz);
      setAttempts(board);
    } catch {
      setLoadError(
        lang === "es"
          ? "No pudimos generar tu quiz en este momento. Intenta de nuevo."
          : "Could not create your quiz right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [buildAndSaveQuiz, lang, profile, resolveLiveCatalogPool, user.uid]);

  useEffect(() => {
    let active = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    Promise.resolve().then(() => {
      if (active) void loadOrCreateQuiz();
    });

    return () => {
      active = false;
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [loadOrCreateQuiz, onClose]);

  const handleRegenerate = async () => {
    if (!quiz) return;
    setRegenerating(true);
    setLoadError(null);
    try {
      const updated = await buildAndSaveQuiz(quiz.id, quiz.createdAt);
      setQuiz(updated);
    } catch {
      setLoadError(
        lang === "es"
          ? "No pudimos actualizar las preguntas. Intenta de nuevo."
          : "Could not refresh quiz questions. Please try again."
      );
    } finally {
      setRegenerating(false);
    }
  };

  const handleRefreshBoard = async () => {
    if (!quiz) return;
    setRefreshingBoard(true);
    try {
      const board = await getFriendQuizAttempts(quiz.id);
      setAttempts(board);
    } finally {
      setRefreshingBoard(false);
    }
  };

  const quizUrl =
    typeof window !== "undefined" && quiz
      ? `${window.location.origin}/quiz/${quiz.id}`
      : "";

  const handleShare = async () => {
    if (!quizUrl) return;
    const shareText =
      lang === "es"
        ? `¿Qué tan bien conoces mis gustos de cine? Responde mi mini quiz en SigmaIMDb: ${quizUrl}`
        : `How well do you know my movie taste? Take my SigmaIMDb mini quiz: ${quizUrl}`;

    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `${t.friendQuiz.modalTitle} · SigmaIMDb`,
          text: shareText,
          url: quizUrl,
        });
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(quizUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 px-3 py-8 backdrop-blur-md sm:px-6"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.friendQuiz.modalTitle}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-[#101018] p-6 shadow-2xl ring-1 ring-white/15 sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.modal.close}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-white/80 ring-1 ring-white/15 transition hover:bg-[#f5c518] hover:text-[#09090d]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="space-y-2 pr-10">
          <span className="imdb-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] uppercase">
            <Trophy className="h-3 w-3" />
            <span>{t.friendQuiz.modalBadge}</span>
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight text-white">
            {t.friendQuiz.modalTitle}
          </h2>
          <p className="text-xs leading-relaxed text-white/65">
            {t.friendQuiz.modalSubtitle}
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-xs text-white/60">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#f5c518]/25 border-t-[#f5c518]" />
            <span>{t.friendQuiz.generating}</span>
          </div>
        ) : !quiz ? (
          <div className="flex flex-col items-center justify-center gap-4 py-14 text-center">
            <p className="max-w-sm text-xs font-semibold text-red-300">
              {loadError ??
                (lang === "es"
                  ? "No pudimos cargar tu quiz."
                  : "Could not load your quiz.")}
            </p>
            <button
              type="button"
              onClick={() => void loadOrCreateQuiz()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#f5c518] px-5 py-2 text-xs font-extrabold text-[#09090d]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{lang === "es" ? "Reintentar" : "Retry"}</span>
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {loadError && (
              <p className="rounded-xl bg-red-500/15 px-4 py-2.5 text-xs font-semibold text-red-300 ring-1 ring-red-400/30">
                {loadError}
              </p>
            )}
            {/* Shareable Link Card */}
            <div className="rounded-2xl bg-[#f5c518]/10 p-4 ring-1 ring-[#f5c518]/35">
              <p className="truncate font-mono text-xs font-bold text-[#f5c518]">
                {quizUrl}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f5c518] px-4 py-2 text-xs font-extrabold text-[#09090d] shadow-md shadow-[#f5c518]/25 transition hover:bg-[#ffcf2e]"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                  <span>{copied ? t.friendQuiz.copied : t.friendQuiz.shareLink}</span>
                </button>

                <a
                  href={`/quiz/${quiz.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition hover:bg-white/18"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#f5c518]" />
                  <span>{t.friendQuiz.openQuiz}</span>
                </a>

                <button
                  type="button"
                  disabled={regenerating}
                  onClick={handleRegenerate}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-xs font-bold text-white/80 ring-1 ring-white/12 transition hover:bg-white/15 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
                  <span>{t.friendQuiz.regenerate}</span>
                </button>
              </div>
            </div>

            {/* Questions Preview */}
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/55">
                {t.friendQuiz.questionsPreview} ({quiz.questions.length})
              </p>
              <div className="space-y-2">
                {quiz.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3.5 py-2.5 ring-1 ring-white/8"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        <span className="mr-1.5 text-[#f5c518]">{idx + 1}.</span>
                        {q.prompt}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] font-semibold text-emerald-300">
                        ✓ {q.options[q.correctIndex]?.label}
                      </p>
                    </div>
                    <Sparkles className="h-3.5 w-3.5 flex-shrink-0 text-[#f5c518]/65" />
                  </div>
                ))}
              </div>
            </div>

            {/* Live Friend Leaderboard */}
            <div className="space-y-3 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#f5c518]" />
                  <h3 className="text-sm font-extrabold text-white">
                    {t.friendQuiz.leaderboardTitle} ({attempts.length})
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={refreshingBoard}
                  onClick={handleRefreshBoard}
                  className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-1 text-[11px] font-bold text-white/75 ring-1 ring-white/10 transition hover:bg-white/15"
                >
                  <RefreshCw className={`h-3 w-3 ${refreshingBoard ? "animate-spin" : ""}`} />
                  <span>{t.friendQuiz.refreshBoard}</span>
                </button>
              </div>

              {attempts.length === 0 ? (
                <div className="rounded-2xl bg-white/[0.03] p-5 text-center text-xs text-white/55 ring-1 ring-white/8">
                  {t.friendQuiz.leaderboardEmpty}
                </div>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {attempts.map((a, idx) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3.5 py-2.5 ring-1 ring-white/8"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-black ${
                            idx === 0
                              ? "bg-[#f5c518] text-[#09090d]"
                              : "bg-white/10 text-white/75"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold text-white">{a.friendName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-white/55">
                          {a.score}/{a.total}
                        </span>
                        <span className="rounded-full bg-[#f5c518]/18 px-2.5 py-0.5 text-xs font-extrabold text-[#f5c518]">
                          {a.percentage}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
