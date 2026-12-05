"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clapperboard,
  Globe,
  Share2,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  getFriendQuizAttempts,
  getFriendQuizById,
  submitFriendQuizAttempt,
} from "@/lib/firebase";
import { getFriendQuizTier } from "@/lib/friend-quiz";
import { UI_TEXT } from "@/lib/i18n";
import type { FriendQuiz, FriendQuizAttempt, LanguageCode } from "@/lib/types";

interface FriendQuizPlayViewProps {
  quizId: string;
}

export function FriendQuizPlayView({ quizId }: FriendQuizPlayViewProps) {
  const [quiz, setQuiz] = useState<FriendQuiz | null>(null);
  const [lang, setLang] = useState<LanguageCode>("es");
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<"intro" | "playing" | "result">("intro");
  const [friendName, setFriendName] = useState("");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState<FriendQuizAttempt[]>([]);
  const [myAttemptId, setMyAttemptId] = useState<string | null>(null);
  const [savingScore, setSavingScore] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [copied, setCopied] = useState(false);

  const t = UI_TEXT[lang];

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      try {
        const fetched = await getFriendQuizById(quizId);
        if (!active) return;
        setQuiz(fetched);
        if (fetched) {
          setLang(fetched.lang);
          const board = await getFriendQuizAttempts(fetched.id);
          if (active) setAttempts(board);
        }
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [quizId]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendName.trim()) return;
    setCurrentIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setStage("playing");
  };

  const handleSelectOption = (optionIndex: number) => {
    if (!quiz || selectedOpt !== null) return;
    const question = quiz.questions[currentIdx];
    setSelectedOpt(optionIndex);
    if (optionIndex === question.correctIndex) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNext = async () => {
    if (!quiz || selectedOpt === null) return;
    const isLast = currentIdx >= quiz.questions.length - 1;
    if (!isLast) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOpt(null);
      return;
    }

    setStage("result");
    setSavingScore(true);
    setSaveError(false);
    try {
      const saved = await submitFriendQuizAttempt(quiz.id, {
        friendName: friendName.trim(),
        score,
        total: quiz.questions.length,
      });
      setMyAttemptId(saved.id);
      const updatedBoard = await getFriendQuizAttempts(quiz.id);
      setAttempts(
        updatedBoard.length > 0
          ? updatedBoard
          : [saved, ...attempts].sort((a, b) => b.percentage - a.percentage)
      );
    } catch {
      setSaveError(true);
    } finally {
      setSavingScore(false);
    }
  };

  const handleShareResult = async () => {
    if (!quiz) return;
    const total = quiz.questions.length;
    const pct = Math.round((score / total) * 100);
    const url = window.location.href;
    const text =
      lang === "es"
        ? `Saqué ${pct}% (${score}/${total}) en el quiz cinéfilo de ${quiz.ownerName} en SigmaIMDb 🎬 ¿Puedes superarme? ${url}`
        : `I scored ${pct}% (${score}/${total}) on ${quiz.ownerName}'s SigmaIMDb cinema quiz 🎬 Can you beat me? ${url}`;

    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title: `SigmaIMDb Quiz · ${pct}%`, text, url });
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
        return;
      } catch {}
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07070b] text-white">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f5c518]/25 border-t-[#f5c518]" />
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07070b] px-6 text-center text-white">
        <div className="glass-panel max-w-md space-y-4 rounded-3xl p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5c518] text-[#09090d]">
            <Clapperboard className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold">{t.friendQuiz.notFound}</h1>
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

  const total = quiz.questions.length;
  const percentage = Math.round((score / total) * 100);
  const tier = getFriendQuizTier(percentage);
  const currentQuestion = quiz.questions[currentIdx];

  return (
    <div className="min-h-screen bg-[#07070b] text-white">
      {/* Header */}
      <header className="border-b border-white/8 bg-[#0b0b12]/90 px-4 py-4 backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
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
              onClick={() => setLang((prev) => (prev === "es" ? "en" : "es"))}
              className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-1.5 text-xs font-extrabold text-white/85 ring-1 ring-white/12 transition hover:bg-[#f5c518] hover:text-[#09090d]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang.toUpperCase()}</span>
            </button>
            <Link
              href="/"
              className="rounded-full bg-white/8 px-4 py-1.5 text-xs font-bold text-white/85 ring-1 ring-white/12 hover:bg-white/15"
            >
              {t.lists.backToApp}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        {stage === "intro" && (
          <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_60%_at_50%_0%,rgba(245,197,24,0.16),transparent_70%)]" />
            <div className="relative z-10 space-y-6 text-center">
              <span className="imdb-badge inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] uppercase">
                <Trophy className="h-3.5 w-3.5" />
                <span>{t.friendQuiz.playBadge}</span>
              </span>

              <div className="space-y-2">
                <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {t.friendQuiz.playTitlePrefix}{" "}
                  <span className="text-[#f5c518]">{quiz.ownerName}</span>?
                </h1>
                <p className="mx-auto max-w-md text-sm text-white/65">
                  {t.friendQuiz.playSubtitle}
                </p>
              </div>

              <form onSubmit={handleStart} className="mx-auto max-w-sm space-y-3 text-left">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-white/65">
                  {t.friendQuiz.nameLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  placeholder={t.friendQuiz.namePlaceholder}
                  className="w-full rounded-2xl bg-[#0a0a11] px-4 py-3.5 text-sm font-bold text-white placeholder:text-white/35 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#f5c518]"
                />
                <button
                  type="submit"
                  disabled={!friendName.trim()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#f5c518] py-3.5 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e] disabled:opacity-45"
                >
                  <span>{t.friendQuiz.startQuiz}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {attempts.length > 0 && (
                <div className="border-t border-white/10 pt-6 text-left">
                  <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-white/60">
                    <Users className="h-3.5 w-3.5 text-[#f5c518]" />
                    <span>
                      {t.friendQuiz.leaderboardTitle} ({attempts.length})
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {attempts.slice(0, 5).map((a, idx) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3.5 py-2 text-xs ring-1 ring-white/8"
                      >
                        <span className="font-bold text-white">
                          <span className="mr-2 text-[#f5c518]">#{idx + 1}</span>
                          {a.friendName}
                        </span>
                        <span className="font-extrabold text-[#f5c518]">{a.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {stage === "playing" && currentQuestion && (
          <div className="glass-panel space-y-6 rounded-3xl p-6 sm:p-8">
            {/* Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-[#f5c518]">
                  {currentIdx + 1} {t.friendQuiz.questionOf} {total}
                </span>
                <span className="text-white/55">{friendName}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${((currentIdx + 1) / total) * 100}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#f5c518] to-amber-300 transition-all duration-300"
                />
              </div>
            </div>

            <h2 className="text-xl font-extrabold leading-snug text-white sm:text-2xl">
              {currentQuestion.prompt}
            </h2>

            {/* Options Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {currentQuestion.options.map((opt, idx) => {
                const answered = selectedOpt !== null;
                const isSelected = selectedOpt === idx;
                const isCorrect = idx === currentQuestion.correctIndex;

                let styleClass =
                  "bg-white/[0.04] text-white ring-1 ring-white/12 hover:bg-white/[0.1] hover:ring-[#f5c518]/60";
                if (answered) {
                  if (isCorrect) {
                    styleClass =
                      "bg-emerald-500/20 text-emerald-200 ring-2 ring-emerald-400";
                  } else if (isSelected) {
                    styleClass = "bg-red-500/20 text-red-200 ring-2 ring-red-400";
                  } else {
                    styleClass = "bg-white/[0.02] text-white/45 ring-1 ring-white/6";
                  }
                }

                return (
                  <button
                    key={`${currentQuestion.id}-${idx}`}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectOption(idx)}
                    className={`flex items-center gap-3 rounded-2xl p-3.5 text-left transition ${styleClass}`}
                  >
                    {opt.posterUrl && (
                      <img
                        src={opt.posterUrl}
                        alt={opt.label}
                        className="h-16 w-11 flex-shrink-0 rounded-xl object-cover ring-1 ring-white/15"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold leading-snug">{opt.label}</p>
                      {opt.sublabel && (
                        <p className="mt-0.5 text-[11px] opacity-70">{opt.sublabel}</p>
                      )}
                    </div>
                    {answered && isCorrect && (
                      <Check className="h-5 w-5 flex-shrink-0 text-emerald-400" />
                    )}
                    {answered && isSelected && !isCorrect && (
                      <X className="h-5 w-5 flex-shrink-0 text-red-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOpt !== null && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <p
                  className={`text-sm font-extrabold ${
                    selectedOpt === currentQuestion.correctIndex
                      ? "text-emerald-300"
                      : "text-red-300"
                  }`}
                >
                  {selectedOpt === currentQuestion.correctIndex
                    ? t.friendQuiz.correctLabel
                    : t.friendQuiz.wrongLabel}
                </p>

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-6 py-2.5 text-xs font-extrabold text-[#09090d] shadow-md shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
                >
                  <span>
                    {currentIdx >= total - 1
                      ? t.friendQuiz.seeResult
                      : t.friendQuiz.nextQuestion}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {stage === "result" && (
          <div className="space-y-6">
            <div className="glass-panel relative overflow-hidden rounded-3xl p-6 text-center sm:p-8">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,rgba(245,197,24,0.2),transparent_70%)]" />
              <div className="relative z-10 space-y-4">
                <span className="text-5xl">{tier.emoji}</span>
                <p className="text-xs font-extrabold uppercase tracking-widest text-[#f5c518]">
                  {t.friendQuiz.yourAffinity} {quiz.ownerName}
                </p>
                <p className="text-6xl font-black tracking-tight text-white">
                  {percentage}
                  <span className="text-3xl text-[#f5c518]">%</span>
                </p>
                <p className="text-xs font-bold text-white/65">
                  {score} {t.friendQuiz.scoreLabel} {total}
                </p>

                <div className="mx-auto max-w-md rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/10">
                  <h2 className="text-lg font-extrabold text-[#f5c518]">
                    {lang === "es" ? tier.titleEs : tier.titleEn}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-white/75">
                    {lang === "es" ? tier.descEs : tier.descEn}
                  </p>
                </div>

                <p
                  className={`text-[11px] font-semibold ${
                    saveError ? "text-amber-300" : "text-emerald-300"
                  }`}
                >
                  {savingScore
                    ? t.friendQuiz.savingScore
                    : saveError
                      ? lang === "es"
                        ? "No se pudo guardar en el ranking (sin conexión)."
                        : "Could not save score to leaderboard (offline)."
                      : t.friendQuiz.savedToBoard}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleShareResult}
                    className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-xs font-extrabold text-white ring-1 ring-white/15 transition hover:bg-white/20"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4 text-[#f5c518]" />}
                    <span>{copied ? t.friendQuiz.copied : t.friendQuiz.shareResult}</span>
                  </button>

                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 rounded-full bg-[#f5c518] px-6 py-2.5 text-xs font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{t.friendQuiz.createOwnDna}</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Live Leaderboard */}
            <div className="glass-panel space-y-3 rounded-3xl p-6">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#f5c518]" />
                <h3 className="text-sm font-extrabold text-white">
                  {t.friendQuiz.leaderboardTitle} ({attempts.length})
                </h3>
              </div>

              <div className="space-y-2">
                {attempts.map((a, idx) => {
                  const isMe = a.id === myAttemptId;
                  return (
                    <div
                      key={a.id}
                      className={`flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 ${
                        isMe
                          ? "bg-[#f5c518]/18 ring-1 ring-[#f5c518]/60"
                          : "bg-white/[0.04] ring-1 ring-white/8"
                      }`}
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
                        {isMe && (
                          <span className="rounded-full bg-[#f5c518] px-2 py-0.5 text-[10px] font-black text-[#09090d]">
                            {t.friendQuiz.youBadge}
                          </span>
                        )}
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
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
