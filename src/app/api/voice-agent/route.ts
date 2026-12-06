import { NextRequest, NextResponse } from "next/server";
import { DEMO_RECORDS, demoRecordToItem } from "@/lib/demo-data";
import { getMoodById } from "@/lib/personalization";
import { discoverVoiceCatalog, searchReferenceRecommendations } from "@/lib/tmdb";
import type {
  CatalogItem,
  LanguageCode,
  MoodId,
  VoiceAgentConstraints,
  VoiceAgentProfileContext,
  VoiceAgentRequest,
  VoiceAgentResponse,
} from "@/lib/types";
import { runVoiceAgentLlm } from "@/lib/voice-agent-llm";
import {
  buildConciergeDialogue,
  buildPitchReasons,
  createInitialConstraints,
  eraToDateRange,
  isValidMoodId,
  mapMovieGenreToTvGenre,
  normalizeForNlu,
  parseVoiceTurn,
  sanitizeConstraints,
  sanitizeForSpeech,
  scoreVoiceCandidate,
} from "@/lib/voice-agent";

function isKidSafe(item: CatalogItem): boolean {
  if (item.adult) return false;
  if (item.genreIds.includes(27) || item.genreIds.includes(80) || item.genreIds.includes(53)) {
    return false;
  }
  return (
    Boolean(item.isKidFriendly) ||
    item.genreIds.includes(16) ||
    item.genreIds.includes(10751) ||
    item.genreIds.includes(10762)
  );
}

interface LlmPolishResult {
  reply: string;
  spokenText: string;
  suggestedReplies?: string[];
}

async function tryLlmDialoguePolish(params: {
  message: string;
  history: { role: "user" | "assistant"; text: string }[];
  picks: CatalogItem[];
  constraints: VoiceAgentConstraints;
  profile: VoiceAgentProfileContext;
  lang: LanguageCode;
}): Promise<LlmPolishResult | null> {
  const gatewayKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();

  let endpoint: string | null = null;
  let apiKey: string | null = null;
  let model: string | null = null;

  if (gatewayKey) {
    endpoint = "https://ai-gateway.vercel.sh/v1/chat/completions";
    apiKey = gatewayKey;
    model = process.env.AI_GATEWAY_MODEL?.trim() || "google/gemini-2.5-flash-lite";
  } else if (openaiKey) {
    endpoint = "https://api.openai.com/v1/chat/completions";
    apiKey = openaiKey;
    model = "gpt-4o-mini";
  } else if (groqKey) {
    endpoint = "https://api.groq.com/openai/v1/chat/completions";
    apiKey = groqKey;
    model = "llama-3.1-8b-instant";
  }

  if (!endpoint || !apiKey || !model) return null;

  const picksSummary = params.picks.map((p, idx) => ({
    rank: idx + 1,
    title: p.title,
    year: p.releaseYear,
    type: p.mediaType,
    rating: p.rating,
    matchScore: p.matchScore,
    overview: p.overview.slice(0, 180),
  }));

  const systemPrompt =
    params.lang === "es"
      ? `Eres Sigma, un agente de voz cinéfilo cálido, agudo y conversacional en SigmaIMDb.
Responde SIEMPRE en español natural y conciso (máximo 3 frases cortas pensadas para ser habladas por voz).
SOLO puedes recomendar las películas EXACTAS que aparecen en CANDIDATES. Nunca inventes títulos fuera de CANDIDATES.
Explica brevemente por qué la #1 encaja con el ánimo/gustos del usuario (${params.profile.displayName || "Cinéfilo"}), menciona de paso las alternativas #2/#3 si existen, y haz una pregunta breve de seguimiento (tráiler, guardar en lista o ajustar algo).
Devuelve JSON estricto: {"reply": string, "spokenText": string, "suggestedReplies": string[3..4]}`
      : `You are Sigma, a warm, witty cinema voice concierge inside SigmaIMDb.
Always reply in natural, concise English (max 3 short spoken-friendly sentences).
ONLY recommend the exact titles listed in CANDIDATES. Never invent movies outside CANDIDATES.
Briefly explain why #1 fits ${params.profile.displayName || "the user"}'s mood/taste, lightly mention #2/#3 if present, and ask a crisp follow-up (play trailer, save to list, or tweak the vibe).
Return strict JSON: {"reply": string, "spokenText": string, "suggestedReplies": string[3..4]}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 280,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          ...params.history.slice(-4).map((h) => ({
            role: h.role,
            content: h.text.slice(0, 300),
          })),
          {
            role: "user",
            content: `USER_SAID: ${params.message}\nCONSTRAINTS: ${JSON.stringify(params.constraints)}\nCANDIDATES: ${JSON.stringify(picksSummary)}`,
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) return null;

    const cleanedJson = rawContent
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(cleanedJson) as Partial<LlmPolishResult>;
    if (typeof parsed.reply !== "string" || parsed.reply.trim().length < 10) {
      return null;
    }

    // Grounding check: ensure the polished reply actually references the #1 fetched pick
    const topPick = params.picks[0];
    if (topPick) {
      const normReply = normalizeForNlu(parsed.reply);
      const normTitle = normalizeForNlu(topPick.title);
      const normOrig = topPick.originalTitle ? normalizeForNlu(topPick.originalTitle) : "";
      const mentionsTop =
        (normTitle.length >= 2 && normReply.includes(normTitle)) ||
        (normOrig.length >= 2 && normReply.includes(normOrig));
      if (!mentionsTop) {
        return null;
      }
    }

    return {
      reply: parsed.reply.trim(),
      spokenText: sanitizeForSpeech(
        typeof parsed.spokenText === "string" && parsed.spokenText.trim().length > 0
          ? parsed.spokenText
          : parsed.reply
      ),
      suggestedReplies: Array.isArray(parsed.suggestedReplies)
        ? parsed.suggestedReplies
            .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
            .slice(0, 4)
        : undefined,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

const MAX_VOICE_PAYLOAD_BYTES = 32_768;

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_VOICE_PAYLOAD_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let body: Partial<VoiceAgentRequest> = {};
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_VOICE_PAYLOAD_BYTES) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }
    body = rawText ? (JSON.parse(rawText) as Partial<VoiceAgentRequest>) : {};
  } catch {
    body = {};
  }

  const lang: LanguageCode = body.lang === "en" ? "en" : "es";
  const kids = Boolean(body.kids);
  const skipNlu = Boolean(body.skipNlu);
  const message = typeof body.message === "string" ? body.message.slice(0, 500) : "";
  const history = Array.isArray(body.history)
    ? body.history
        .filter(
          (h): h is { role: "user" | "assistant"; text: string } =>
            Boolean(h) &&
            (h.role === "user" || h.role === "assistant") &&
            typeof h.text === "string"
        )
        .slice(-10)
    : [];

  const profile: VoiceAgentProfileContext = {
    displayName:
      typeof body.profile?.displayName === "string"
        ? body.profile.displayName.slice(0, 60)
        : "",
    mood: isValidMoodId(body.profile?.mood) ? body.profile.mood : "mindbender",
    traits: Array.isArray(body.profile?.traits) ? body.profile.traits.slice(0, 5) : [],
    favoriteTitles: Array.isArray(body.profile?.favoriteTitles)
      ? body.profile.favoriteTitles.slice(0, 10)
      : [],
    watchedKeys: Array.isArray(body.profile?.watchedKeys)
      ? body.profile.watchedKeys
          .filter((k): k is string => typeof k === "string" && k.length <= 32)
          .slice(0, 200)
      : [],
    watchlist: Array.isArray(body.profile?.watchlist)
      ? body.profile.watchlist
          .filter(
            (item): item is CatalogItem =>
              Boolean(item) &&
              typeof item.id === "number" &&
              Number.isInteger(item.id) &&
              item.id > 0 &&
              (item.mediaType === "movie" || item.mediaType === "tv") &&
              typeof item.title === "string"
          )
          .slice(0, 24)
      : [],
  };

  const prevConstraints = body.constraints
    ? sanitizeConstraints(body.constraints)
    : createInitialConstraints(null);
  const currentPicks: CatalogItem[] = Array.isArray(body.currentPicks)
    ? body.currentPicks
        .filter(
          (item): item is CatalogItem =>
            Boolean(item) &&
            typeof item.id === "number" &&
            Number.isInteger(item.id) &&
            item.id > 0 &&
            (item.mediaType === "movie" || item.mediaType === "tv") &&
            typeof item.title === "string"
        )
        .slice(0, 6)
    : [];

  // Ultra-fast path: user explicitly asks to see their saved "Mi Lista" / watchlist
  if (!skipNlu && message.trim().length > 0) {
    const normMsg = normalizeForNlu(message);
    const asksWatchlist =
      /\b(mi lista|mis guardadas|mis peliculas guardadas|ver lista|mostrar lista|muestrame mi lista|que tengo en mi lista|my list|my watchlist|saved movies|saved list)\b/.test(
        normMsg
      ) && !/\b(guarda|guardar|agrega|agregar|save|add)\b/.test(normMsg);

    if (asksWatchlist) {
      const saved = profile.watchlist ?? [];
      if (saved.length === 0) {
        const emptyReply =
          lang === "es"
            ? "Tu lista todavía está vacía. Dime qué género o ánimo te provoca hoy y guardamos tu primera película."
            : "Your list is still empty. Tell me what mood or genre you're in for and we'll save your first pick.";
        const response: VoiceAgentResponse = {
          reply: emptyReply,
          spokenText: sanitizeForSpeech(emptyReply),
          intent: "clarify",
          constraints: prevConstraints,
          recommendations: [],
          pitchReasons: {},
          suggestedReplies:
            lang === "es"
              ? ["Algo de suspenso corto", "Comedia para desconectar", "Sorpréndeme"]
              : ["A tight thriller", "Feel-good comedy", "Surprise me"],
          action: { type: "none" },
          detectedMood: null,
          engine: "concierge",
          isDemo: false,
        };
        return NextResponse.json(response);
      }

      const topSaved = saved.slice(0, 3);
      const titlesText = topSaved.map((s) => s.title).join(", ");
      const reply =
        lang === "es"
          ? `Tienes ${saved.length} ${saved.length === 1 ? "título guardado" : "títulos guardados"} en Mi Lista. Aquí tienes ${topSaved.length === 1 ? "tu guardado" : "los primeros"}: ${titlesText}. ¿Ponemos el tráiler de alguno?`
          : `You have ${saved.length} saved ${saved.length === 1 ? "title" : "titles"} in My List. Here ${topSaved.length === 1 ? "is your pick" : "are the top ones"}: ${titlesText}. Want me to play a trailer?`;

      const pitchReasons: Record<string, string> = {};
      for (const item of topSaved) {
        pitchReasons[`${item.mediaType}:${item.id}`] =
          lang === "es" ? "Guardada en Mi Lista" : "Saved in My List";
      }

      const response: VoiceAgentResponse = {
        reply,
        spokenText: sanitizeForSpeech(reply),
        intent: "recommend",
        constraints: prevConstraints,
        recommendations: topSaved,
        pitchReasons,
        suggestedReplies:
          lang === "es"
            ? ["Pon el tráiler de la #1", "Abre detalles de la #1", "Recomiéndame algo distinto"]
            : ["Play #1 trailer", "Open #1 details", "Recommend something new"],
        action: { type: "none" },
        detectedMood: null,
        engine: "concierge",
        isDemo: false,
      };
      return NextResponse.json(response);
    }
  }

  // Primary engine: Vercel AI SDK + AI Gateway (OIDC) with real TMDB Tool Calling & voice UI actions
  if (!skipNlu && message.trim().length > 0) {
    const llmResponse = await runVoiceAgentLlm({
      message,
      history,
      constraints: prevConstraints,
      currentPicks,
      profile,
      lang,
      kids,
    });
    if (llmResponse) {
      return NextResponse.json(llmResponse);
    }
  }

  const parsed = skipNlu
    ? {
        intent: "refine" as const,
        constraints: prevConstraints,
        detectedMood: null,
        action: { type: "none" as const },
        targetPick: null,
        hadNewSignal: true,
        surpriseRequested: false,
      }
    : parseVoiceTurn(message, prevConstraints, currentPicks, lang);

  // Fast path: non-search intents (clarify, reset, play_trailer, save_watchlist, open_detail, select_title)
  if (
    parsed.intent === "clarify" ||
    parsed.intent === "reset" ||
    parsed.intent === "play_trailer" ||
    parsed.intent === "save_watchlist" ||
    parsed.intent === "open_detail" ||
    parsed.intent === "select_title"
  ) {
    const dialogue = buildConciergeDialogue({
      parsed,
      picks: currentPicks,
      profile,
      matchedReferenceLabel: null,
      lang,
    });
    const response: VoiceAgentResponse = {
      reply: dialogue.reply,
      spokenText: dialogue.spokenText,
      intent: parsed.intent,
      constraints: parsed.constraints,
      recommendations: parsed.intent === "reset" ? [] : currentPicks,
      pitchReasons: {},
      suggestedReplies: dialogue.suggestedReplies,
      action: parsed.action,
      detectedMood: parsed.detectedMood,
      engine: "concierge",
      isDemo: false,
    };
    return NextResponse.json(response);
  }

  // Recommendation / Refine / Another: Query live TMDB catalog
  const c = parsed.constraints;
  const effectiveMood: MoodId = c.mood ?? profile.mood ?? "mindbender";
  const moodDef = getMoodById(effectiveMood);
  const effectiveKids = kids || c.company === "family";
  const { dateGte, dateLte } = eraToDateRange(c.era);
  const page = Math.min(4, Math.floor(c.excludeKeys.length / 6) + 1);

  const excludeSet = new Set(c.excludeKeys);
  const watchedSet = new Set(profile.watchedKeys ?? []);

  let isDemo = false;
  let matchedReferenceLabel: string | null = null;
  const referencePool: CatalogItem[] = [];
  const discoverPool: CatalogItem[] = [];

  // Strategy A: Reference title or person lookup
  if (c.referenceQuery) {
    const refRes = await searchReferenceRecommendations(
      c.referenceQuery,
      c.referenceKind,
      c.mediaType,
      lang,
      effectiveKids
    );
    isDemo = isDemo || refRes.isDemo;
    matchedReferenceLabel = refRes.matchedLabel;
    referencePool.push(...refRes.items);
  }

  // Strategy B: Targeted TMDB Discover
  const baseMinRating =
    c.minRating ??
    (profile.traits.includes("masterpieces") ? 7.6 : Math.max(6.4, moodDef.minRating - 0.3));

  const sortBy =
    c.era === "recent"
      ? "popularity.desc"
      : c.minRating && c.minRating >= 7.8
        ? "vote_average.desc"
        : "popularity.desc";

  const effectiveExcludeGenres = effectiveKids
    ? Array.from(new Set([...c.excludeGenreIds, 27, 80, 53]))
    : c.excludeGenreIds;

  const tvExcludeGenres = Array.from(
    new Set([
      ...effectiveExcludeGenres,
      ...effectiveExcludeGenres
        .map((g) => mapMovieGenreToTvGenre(g))
        .filter((g): g is number => typeof g === "number"),
    ])
  );

  const rawMovieGenres =
    c.genreIds.length > 0
      ? c.genreIds
      : c.company === "family"
        ? [10751, 16]
        : [moodDef.movieGenres[0]];

  const movieGenres = effectiveKids
    ? rawMovieGenres.filter((g) => !effectiveExcludeGenres.includes(g))
    : rawMovieGenres;
  if (effectiveKids && movieGenres.length === 0) {
    movieGenres.push(10751);
  }

  const rawTvGenres =
    c.genreIds.length > 0
      ? c.genreIds
          .map((g) => mapMovieGenreToTvGenre(g))
          .filter((g): g is number => typeof g === "number")
      : [moodDef.tvGenres[0]];

  const tvGenres = effectiveKids
    ? rawTvGenres.filter((g) => !tvExcludeGenres.includes(g))
    : rawTvGenres;
  if (effectiveKids && tvGenres.length === 0) {
    tvGenres.push(10762);
  }

  // Merge, deduplicate, and apply hard filters (excludeKeys, excludeGenreIds, kids)
  const seen = new Set<string>();
  const scoredPool: { item: CatalogItem; finalRank: number }[] = [];

  const matchesReferenceSecondaryFilters = (item: CatalogItem): boolean => {
    if (c.originalLanguage && item.originalLanguage !== c.originalLanguage) {
      return false;
    }
    const year = Number(item.releaseYear);
    if (year > 0 && c.era) {
      if (c.era === "recent" && year < 2022) return false;
      if (c.era === "2010s" && (year < 2010 || year > 2019)) return false;
      if (c.era === "2000s" && (year < 2000 || year > 2009)) return false;
      if (c.era === "90s" && (year < 1990 || year > 1999)) return false;
      if (c.era === "classic" && year > 1994) return false;
    }
    return true;
  };

  const ingest = (items: CatalogItem[], fromReference: boolean) => {
    items.forEach((item, idx) => {
      const key = `${item.mediaType}-${item.id}`;
      if (excludeSet.has(key) || seen.has(key)) return;
      if (effectiveKids && !isKidSafe(item)) return;
      const excl = item.mediaType === "tv" ? tvExcludeGenres : effectiveExcludeGenres;
      if (excl.length > 0 && item.genreIds.some((g) => excl.includes(g))) {
        return;
      }
      seen.add(key);

      const matchScore = scoreVoiceCandidate(item, c, profile, fromReference);
      const watchedPenalty = watchedSet.has(key) ? -12 : 0;
      const refBonus = fromReference ? 22 + Math.max(0, 14 - idx * 1.1) : 0;
      const qualityBonus = Math.min(item.rating, 9.5) * 1.1;

      scoredPool.push({
        item: { ...item, matchScore },
        finalRank: matchScore + refBonus + watchedPenalty + qualityBonus,
      });
    });
  };

  // Ingest reference pool first; prefer items matching secondary filters (era/language) when enough exist
  if (referencePool.length > 0) {
    const strictRef = referencePool.filter(matchesReferenceSecondaryFilters);
    ingest(strictRef.length >= 3 ? strictRef : referencePool, true);
  }

  // Only run generic discover queries when no reference query or reference pool yielded fewer than 3 valid picks
  if (scoredPool.length < 3) {
    const queries: Promise<{ isDemo: boolean; results: CatalogItem[] }>[] = [];

    if (c.mediaType === "movie" || c.mediaType === "all") {
      queries.push(
        discoverVoiceCatalog({
          type: "movie",
          lang,
          kids: effectiveKids,
          genreIds: movieGenres,
          excludeGenreIds: effectiveExcludeGenres,
          dateGte,
          dateLte,
          minRating: baseMinRating,
          originalLanguage: c.originalLanguage,
          maxRuntime: c.maxRuntime,
          minRuntime: c.minRuntime,
          providerId: c.providerId,
          sortBy,
          page,
        })
      );
    }

    if (c.mediaType === "tv" || c.mediaType === "all") {
      queries.push(
        discoverVoiceCatalog({
          type: "tv",
          lang,
          kids: effectiveKids,
          genreIds: tvGenres,
          excludeGenreIds: tvExcludeGenres,
          dateGte,
          dateLte,
          minRating: baseMinRating,
          originalLanguage: c.originalLanguage,
          providerId: c.providerId,
          sortBy,
          page,
        })
      );
    }

    const queryResults = await Promise.all(queries);
    for (const r of queryResults) {
      isDemo = isDemo || r.isDemo;
      discoverPool.push(...r.results);
    }

    ingest(discoverPool, false);
  }

  // Strategy C: Graceful broadening if strict filters yielded fewer than 3 titles
  if (scoredPool.length < 3) {
    const broadType = c.mediaType === "tv" ? "tv" : "movie";
    const broad = await discoverVoiceCatalog({
      type: broadType,
      lang,
      kids: effectiveKids,
      genreIds:
        broadType === "tv"
          ? [tvGenres[0] ?? moodDef.tvGenres[0]]
          : [movieGenres[0] ?? moodDef.movieGenres[0]],
      excludeGenreIds: broadType === "tv" ? tvExcludeGenres : effectiveExcludeGenres,
      minRating: 6.5,
      originalLanguage: c.originalLanguage,
      sortBy: "popularity.desc",
      page: 1,
    });
    isDemo = isDemo || broad.isDemo;
    ingest(broad.results, false);
  }

  // Strategy C2: Relax originalLanguage if still < 3 titles
  if (scoredPool.length < 3 && c.originalLanguage) {
    const broadType = c.mediaType === "tv" ? "tv" : "movie";
    const wider = await discoverVoiceCatalog({
      type: broadType,
      lang,
      kids: effectiveKids,
      genreIds:
        broadType === "tv"
          ? [tvGenres[0] ?? moodDef.tvGenres[0]]
          : [movieGenres[0] ?? moodDef.movieGenres[0]],
      excludeGenreIds: broadType === "tv" ? tvExcludeGenres : effectiveExcludeGenres,
      minRating: 6.5,
      sortBy: "popularity.desc",
      page: 1,
    });
    isDemo = isDemo || wider.isDemo;
    ingest(wider.results, false);
  }

  // Strategy D: Demo catalog fallback if still empty
  if (scoredPool.length === 0) {
    const demoFallback = DEMO_RECORDS.filter((r) => !effectiveKids || r.isKidFriendly)
      .filter((r) => c.mediaType === "all" || r.mediaType === c.mediaType)
      .map((r) => demoRecordToItem(r, lang));
    ingest(demoFallback, false);
    if (scoredPool.length > 0) isDemo = true;
  }

  scoredPool.sort((a, b) => b.finalRank - a.finalRank);

  // Slight organic variety among top 6 when user asks for "another"
  let ordered = scoredPool.map((s) => s.item);
  if (parsed.intent === "another" && ordered.length > 4) {
    const head = ordered.slice(0, 6);
    for (let i = head.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [head[i], head[j]] = [head[j], head[i]];
    }
    ordered = [...head, ...ordered.slice(6)];
  }

  const picks = ordered.slice(0, 3);
  const pitchReasons = buildPitchReasons(picks, c, profile, matchedReferenceLabel, lang);

  // Track shown hero pick in excludeKeys only when user later asks for "another",
  // so currentPicks stays intact for voice actions ("pon el tráiler", "guárdala").
  const conciergeDialogue = buildConciergeDialogue({
    parsed,
    picks,
    profile,
    matchedReferenceLabel,
    lang,
  });

  // Optional LLM conversational polish (strictly grounded to `picks`)
  const llmPolished =
    picks.length > 0
      ? await tryLlmDialoguePolish({
          message,
          history,
          picks,
          constraints: c,
          profile,
          lang,
        })
      : null;

  const response: VoiceAgentResponse = {
    reply: llmPolished?.reply ?? conciergeDialogue.reply,
    spokenText: llmPolished?.spokenText ?? conciergeDialogue.spokenText,
    intent: parsed.intent,
    constraints: c,
    recommendations: picks,
    pitchReasons,
    suggestedReplies: llmPolished?.suggestedReplies ?? conciergeDialogue.suggestedReplies,
    action: parsed.action,
    detectedMood: parsed.detectedMood,
    engine: llmPolished ? "llm" : "concierge",
    isDemo,
  };

  return NextResponse.json(response);
}
