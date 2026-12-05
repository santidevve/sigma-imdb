import { DEMO_RECORDS, demoRecordToItem } from "./demo-data";
import {
  MOODS,
  PERSONALITY_TRAITS,
  computeArchetype,
  type CinephileArchetype,
} from "./personalization";
import { getGenreNameById } from "./stats";
import type {
  FriendQuiz,
  FriendQuizOption,
  FriendQuizQuestion,
  LanguageCode,
  UserProfile,
} from "./types";

const ALL_ARCHETYPES: CinephileArchetype[] = [
  computeArchetype({ mood: "mindbender", traits: [] }),
  computeArchetype({ mood: "dark", traits: [] }),
  computeArchetype({ mood: "adrenaline", traits: [] }),
  computeArchetype({ mood: "fantasy", traits: [] }),
  computeArchetype({ mood: "comfort", traits: [] }),
  computeArchetype({ mood: "emotional", traits: [] }),
];

export interface FriendQuizDistractorCandidate {
  id: number;
  title: string;
  releaseYear: string;
  posterUrl: string;
}

export function isRealPosterUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    (trimmed.startsWith("https://") || trimmed.startsWith("http://")) &&
    !trimmed.includes("/api/artwork")
  );
}

function collectKnownUserTitles(profile: UserProfile): {
  candidateTitles: FriendQuizDistractorCandidate[];
  knownIds: Set<number>;
  knownLowerTitles: Set<string>;
} {
  const candidateTitles: FriendQuizDistractorCandidate[] = [];
  const knownIds = new Set<number>();
  const knownLowerTitles = new Set<string>();

  for (const fav of profile.favoriteTitles ?? []) {
    const title = fav.title?.trim();
    if (!title || knownIds.has(fav.id)) continue;
    knownIds.add(fav.id);
    knownLowerTitles.add(title.toLowerCase());
    candidateTitles.push({
      id: fav.id,
      title,
      releaseYear: fav.releaseYear,
      posterUrl: fav.posterUrl,
    });
  }

  const topWatched = [...(profile.watchedHistory ?? [])].sort(
    (a, b) => (b.userRating ?? b.rating) - (a.userRating ?? a.rating)
  );
  for (const w of topWatched) {
    const title = w.title?.trim();
    if (!title || knownIds.has(w.id)) continue;
    knownIds.add(w.id);
    knownLowerTitles.add(title.toLowerCase());
    candidateTitles.push({
      id: w.id,
      title,
      releaseYear: w.releaseYear,
      posterUrl: w.posterUrl,
    });
  }

  return { candidateTitles, knownIds, knownLowerTitles };
}

export function countUsableLiveDistractors(
  profile: UserProfile,
  catalogPool: FriendQuizDistractorCandidate[]
): number {
  const { knownIds, knownLowerTitles } = collectKnownUserTitles(profile);
  const seenIds = new Set<number>(knownIds);
  const seenLowerTitles = new Set<string>(knownLowerTitles);
  let count = 0;

  for (const raw of catalogPool) {
    const title = raw.title?.trim();
    if (!title || !isRealPosterUrl(raw.posterUrl)) continue;
    const lower = title.toLowerCase();
    if (seenIds.has(raw.id) || seenLowerTitles.has(lower)) continue;
    seenIds.add(raw.id);
    seenLowerTitles.add(lower);
    count += 1;
  }

  return count;
}

export function quizHasPlaceholderFavoriteDistractors(
  quiz: Pick<FriendQuiz, "questions">
): boolean {
  return quiz.questions.some(
    (q) =>
      q.kind === "favorite" &&
      q.options.some((opt, idx) => idx !== q.correctIndex && !isRealPosterUrl(opt.posterUrl))
  );
}

function getDemoDistractorTitles(lang: LanguageCode): FriendQuizDistractorCandidate[] {
  return DEMO_RECORDS.map((record) => {
    const item = demoRecordToItem(record, lang);
    return {
      id: item.id,
      title: item.title,
      releaseYear: item.releaseYear,
      posterUrl: item.posterUrl,
    };
  });
}

function buildDistractorPools(
  lang: LanguageCode,
  knownIds: Set<number>,
  knownLowerTitles: Set<string>,
  catalogPool: FriendQuizDistractorCandidate[]
): {
  livePool: FriendQuizDistractorCandidate[];
  fallbackPool: FriendQuizDistractorCandidate[];
} {
  const seenIds = new Set<number>(knownIds);
  const seenLowerTitles = new Set<string>(knownLowerTitles);
  const livePool: FriendQuizDistractorCandidate[] = [];
  const fallbackPool: FriendQuizDistractorCandidate[] = [];

  for (const raw of catalogPool) {
    const title = raw.title?.trim();
    if (!title) continue;
    const lower = title.toLowerCase();
    if (seenIds.has(raw.id) || seenLowerTitles.has(lower)) continue;
    seenIds.add(raw.id);
    seenLowerTitles.add(lower);

    const candidate: FriendQuizDistractorCandidate = {
      id: raw.id,
      title,
      releaseYear: raw.releaseYear || "",
      posterUrl: raw.posterUrl || "",
    };
    if (isRealPosterUrl(candidate.posterUrl)) {
      livePool.push(candidate);
    } else {
      fallbackPool.push(candidate);
    }
  }

  for (const demo of getDemoDistractorTitles(lang)) {
    const title = demo.title.trim();
    const lower = title.toLowerCase();
    if (!title || seenIds.has(demo.id) || seenLowerTitles.has(lower)) continue;
    seenIds.add(demo.id);
    seenLowerTitles.add(lower);
    fallbackPool.push(demo);
  }

  return { livePool, fallbackPool };
}

function selectDistractors(
  livePool: FriendQuizDistractorCandidate[],
  fallbackPool: FriendQuizDistractorCandidate[],
  usedIds: Set<number>,
  count: number,
  rng: () => number
): FriendQuizDistractorCandidate[] {
  const freshLive = livePool.filter((d) => !usedIds.has(d.id));
  const chosen = pickRandomDistinct(freshLive, count, rng);

  if (chosen.length < count) {
    const chosenIds = new Set(chosen.map((d) => d.id));
    const chosenTitles = new Set(chosen.map((d) => d.title.toLowerCase()));
    const freshFallback = fallbackPool.filter(
      (d) =>
        !usedIds.has(d.id) &&
        !chosenIds.has(d.id) &&
        !chosenTitles.has(d.title.toLowerCase())
    );
    chosen.push(...pickRandomDistinct(freshFallback, count - chosen.length, rng));
  }

  // Last-resort reuse if total unique pool was tiny (< 6 across two favorite questions)
  if (chosen.length < count) {
    const chosenIds = new Set(chosen.map((d) => d.id));
    const chosenTitles = new Set(chosen.map((d) => d.title.toLowerCase()));
    const remaining = [...livePool, ...fallbackPool].filter(
      (d) => !chosenIds.has(d.id) && !chosenTitles.has(d.title.toLowerCase())
    );
    chosen.push(...pickRandomDistinct(remaining, count - chosen.length, rng));
  }

  return chosen;
}

function shuffleWithCorrect<T>(
  correctItem: T,
  distractors: T[],
  rng: () => number = Math.random
): { items: T[]; correctIndex: number } {
  const pool = [
    { item: correctItem, isCorrect: true },
    ...distractors.slice(0, 3).map((item) => ({ item, isCorrect: false })),
  ];

  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return {
    items: pool.map((p) => p.item),
    correctIndex: pool.findIndex((p) => p.isCorrect),
  };
}

function pickRandomDistinct<T>(
  items: T[],
  count: number,
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function generateFriendQuizQuestions(
  profile: UserProfile,
  ownerName: string,
  lang: LanguageCode,
  rng: () => number = Math.random,
  catalogPool: FriendQuizDistractorCandidate[] = []
): FriendQuizQuestion[] {
  const safeName = (ownerName || (lang === "es" ? "este cinéfilo" : "this cinephile")).trim();
  const archetype = computeArchetype(profile);
  const questions: FriendQuizQuestion[] = [];

  // Q1: Cinephile Archetype
  const otherArchetypes = pickRandomDistinct(
    ALL_ARCHETYPES.filter((a) => a.id !== archetype.id),
    3,
    rng
  );
  const q1Shuffled = shuffleWithCorrect<FriendQuizOption>(
    {
      label: lang === "es" ? archetype.nameEs : archetype.nameEn,
      sublabel: archetype.badge,
    },
    otherArchetypes.map((a) => ({
      label: lang === "es" ? a.nameEs : a.nameEn,
      sublabel: a.badge,
    })),
    rng
  );
  questions.push({
    id: "q-archetype",
    kind: "archetype",
    prompt:
      lang === "es"
        ? `¿Cuál es el Arquetipo Cinéfilo de ${safeName}?`
        : `What is ${safeName}'s Cinephile Archetype?`,
    options: q1Shuffled.items,
    correctIndex: q1Shuffled.correctIndex,
  });

  // Q2: Favorite Mood
  const correctMood = MOODS.find((m) => m.id === profile.mood) ?? MOODS[0];
  const otherMoods = pickRandomDistinct(
    MOODS.filter((m) => m.id !== correctMood.id),
    3,
    rng
  );
  const q2Shuffled = shuffleWithCorrect<FriendQuizOption>(
    {
      label: `${correctMood.emoji} ${lang === "es" ? correctMood.labelEs : correctMood.labelEn}`,
    },
    otherMoods.map((m) => ({
      label: `${m.emoji} ${lang === "es" ? m.labelEs : m.labelEn}`,
    })),
    rng
  );
  questions.push({
    id: "q-mood",
    kind: "mood",
    prompt:
      lang === "es"
        ? `¿Qué ánimo define mejor las noches de cine de ${safeName}?`
        : `Which movie-night mood best matches ${safeName}?`,
    options: q2Shuffled.items,
    correctIndex: q2Shuffled.correctIndex,
  });

  // Candidate favorite titles: combine onboarding favorites + highest-rated watched titles
  const { candidateTitles, knownIds, knownLowerTitles } = collectKnownUserTitles(profile);

  // If a favorite/watched item still has a demo /api/artwork poster, upgrade it when a live poster matches in catalogPool
  const livePosterById = new Map<number, string>();
  const livePosterByTitle = new Map<string, string>();
  for (const raw of catalogPool) {
    if (!isRealPosterUrl(raw.posterUrl)) continue;
    if (!livePosterById.has(raw.id)) livePosterById.set(raw.id, raw.posterUrl);
    const lower = raw.title?.trim().toLowerCase();
    if (lower && !livePosterByTitle.has(lower)) {
      livePosterByTitle.set(lower, raw.posterUrl);
    }
  }
  for (const cand of candidateTitles) {
    if (!isRealPosterUrl(cand.posterUrl)) {
      const upgraded =
        livePosterById.get(cand.id) ?? livePosterByTitle.get(cand.title.toLowerCase());
      if (upgraded) {
        cand.posterUrl = upgraded;
      }
    }
  }

  const { livePool, fallbackPool } = buildDistractorPools(
    lang,
    knownIds,
    knownLowerTitles,
    catalogPool
  );

  // Q3: Favorite Title #1 (or fallback to Top Genre if user has no favorites)
  const fav1 = candidateTitles[0];
  let usedDistractorIds = new Set<number>();
  if (fav1) {
    const distractors1 = selectDistractors(
      livePool,
      fallbackPool,
      usedDistractorIds,
      3,
      rng
    );
    usedDistractorIds = new Set(distractors1.map((d) => d.id));
    const q3Shuffled = shuffleWithCorrect<FriendQuizOption>(
      {
        label: fav1.title,
        sublabel: fav1.releaseYear,
        posterUrl: fav1.posterUrl,
      },
      distractors1.map((d) => ({
        label: d.title,
        sublabel: d.releaseYear,
        posterUrl: d.posterUrl,
      })),
      rng
    );
    questions.push({
      id: "q-favorite-1",
      kind: "favorite",
      prompt:
        lang === "es"
          ? `¿Cuál de estos títulos está entre los favoritos de ${safeName}?`
          : `Which of these titles is one of ${safeName}'s favorites?`,
      options: q3Shuffled.items,
      correctIndex: q3Shuffled.correctIndex,
    });
  }

  // Q4: Personality Trait
  const pickedTraitIds = profile.traits ?? [];
  const correctTrait =
    PERSONALITY_TRAITS.find((t) => t.id === pickedTraitIds[0]) ?? PERSONALITY_TRAITS[0];
  const otherTraits = pickRandomDistinct(
    PERSONALITY_TRAITS.filter(
      (t) => t.id !== correctTrait.id && !pickedTraitIds.includes(t.id)
    ),
    3,
    rng
  );
  const fallbackTraits =
    otherTraits.length < 3
      ? pickRandomDistinct(
          PERSONALITY_TRAITS.filter((t) => t.id !== correctTrait.id),
          3,
          rng
        )
      : otherTraits;

  const q4Shuffled = shuffleWithCorrect<FriendQuizOption>(
    {
      label: `${correctTrait.emoji} ${lang === "es" ? correctTrait.labelEs : correctTrait.labelEn}`,
    },
    fallbackTraits.map((t) => ({
      label: `${t.emoji} ${lang === "es" ? t.labelEs : t.labelEn}`,
    })),
    rng
  );
  questions.push({
    id: "q-trait",
    kind: "trait",
    prompt:
      lang === "es"
        ? `¿Qué rasgo cinéfilo representa a ${safeName}?`
        : `Which cinephile trait best describes ${safeName}?`,
    options: q4Shuffled.items,
    correctIndex: q4Shuffled.correctIndex,
  });

  // Q5: Favorite Title #2 (preferred) OR Top Genre fallback
  const fav2 = candidateTitles[1];
  if (fav2) {
    const distractors2 = selectDistractors(
      livePool,
      fallbackPool,
      usedDistractorIds,
      3,
      rng
    );
    const q5Shuffled = shuffleWithCorrect<FriendQuizOption>(
      {
        label: fav2.title,
        sublabel: fav2.releaseYear,
        posterUrl: fav2.posterUrl,
      },
      distractors2.map((d) => ({
        label: d.title,
        sublabel: d.releaseYear,
        posterUrl: d.posterUrl,
      })),
      rng
    );
    questions.push({
      id: "q-favorite-2",
      kind: "favorite",
      prompt:
        lang === "es"
          ? `¿Cuál de estas joyas también marcó a ${safeName}?`
          : `Which of these gems is also on ${safeName}'s all-time list?`,
      options: q5Shuffled.items,
      correctIndex: q5Shuffled.correctIndex,
    });
  }

  // Ensure we always have 5 questions by adding a Top Genre question if needed
  if (questions.length < 5) {
    const genreCounts = new Map<number, number>();
    for (const f of profile.favoriteTitles ?? []) {
      for (const g of f.genreIds ?? []) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    }
    for (const w of profile.watchedHistory ?? []) {
      for (const g of w.genreIds ?? []) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    }
    const topGenreId =
      Array.from(genreCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      correctMood.movieGenres[0] ??
      18;
    const genrePool = [28, 35, 18, 878, 53, 14, 27, 16, 80, 10749].filter(
      (id) => id !== topGenreId
    );
    const distractors = pickRandomDistinct(genrePool, 3, rng);
    const qGenreShuffled = shuffleWithCorrect<FriendQuizOption>(
      { label: getGenreNameById(topGenreId, lang) },
      distractors.map((id) => ({ label: getGenreNameById(id, lang) })),
      rng
    );
    questions.push({
      id: "q-genre",
      kind: "genre",
      prompt:
        lang === "es"
          ? `¿Qué género domina el radar cinéfilo de ${safeName}?`
          : `Which genre dominates ${safeName}'s cinema radar?`,
      options: qGenreShuffled.items,
      correctIndex: qGenreShuffled.correctIndex,
    });
  }

  // Still under 5? Add second trait distinct from Q4's correctTrait
  if (questions.length < 5) {
    const secondTrait =
      PERSONALITY_TRAITS.find(
        (t) => t.id === pickedTraitIds[1] && t.id !== correctTrait.id
      ) ??
      PERSONALITY_TRAITS.find(
        (t) => t.id !== correctTrait.id && t.id === "new_releases"
      ) ??
      PERSONALITY_TRAITS.find((t) => t.id !== correctTrait.id) ??
      PERSONALITY_TRAITS[0];
    const dist = pickRandomDistinct(
      PERSONALITY_TRAITS.filter((t) => t.id !== secondTrait.id),
      3,
      rng
    );
    const q5b = shuffleWithCorrect<FriendQuizOption>(
      {
        label: `${secondTrait.emoji} ${lang === "es" ? secondTrait.labelEs : secondTrait.labelEn}`,
      },
      dist.map((t) => ({
        label: `${t.emoji} ${lang === "es" ? t.labelEs : t.labelEn}`,
      })),
      rng
    );
    questions.push({
      id: "q-trait-2",
      kind: "trait",
      prompt:
        lang === "es"
          ? `¿Qué otro detalle define el estilo de ${safeName}?`
          : `What else defines ${safeName}'s movie style?`,
      options: q5b.items,
      correctIndex: q5b.correctIndex,
    });
  }

  return questions.slice(0, 5);
}

export interface FriendQuizTier {
  emoji: string;
  titleEs: string;
  titleEn: string;
  descEs: string;
  descEn: string;
}

export function getFriendQuizTier(percentage: number): FriendQuizTier {
  if (percentage >= 80) {
    return {
      emoji: "🏆",
      titleEs: "Alma Gemela Cinéfila",
      titleEn: "Cinema Soulmate",
      descEs: "Conoces sus gustos cinematográficos mejor que nadie. ¡Maratón asegurado!",
      descEn: "You know their cinema taste inside out. Movie marathon guaranteed!",
    };
  }
  if (percentage >= 60) {
    return {
      emoji: "🍿",
      titleEs: "Buen Amigo Cinéfilo",
      titleEn: "Great Movie Buddy",
      descEs: "Tienes muy buen ojo para sus gustos. Solo les faltan unas cuantas funciones juntos.",
      descEn: "Solid cinephile intuition! Just a few more watch nights away from 100%.",
    };
  }
  return {
    emoji: "🎬",
    titleEs: "¡Tienen que ver más cine juntos!",
    titleEn: "Time for More Movie Nights!",
    descEs: "Armen una sala de Match en SigmaIMDb y descubran su próxima película en común.",
    descEn: "Spin up a Movie Match room on SigmaIMDb and find your next watch together.",
  };
}
