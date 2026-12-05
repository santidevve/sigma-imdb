import type {
  CatalogItem,
  LanguageCode,
  MoodId,
  PersonalityTraitId,
  UserProfile,
} from "./types";

export interface MoodDefinition {
  id: MoodId;
  emoji: string;
  labelEs: string;
  labelEn: string;
  subtitleEs: string;
  subtitleEn: string;
  accent: string;
  bgGradient: string;
  movieGenres: number[];
  tvGenres: number[];
  minRating: number;
}

export const MOODS: MoodDefinition[] = [
  {
    id: "adrenaline",
    emoji: "🔥",
    labelEs: "Adrenalina y Épica",
    labelEn: "Adrenaline & Epic",
    subtitleEs: "Acción trepidante, mundos enormes y tensión imparable",
    subtitleEn: "High-octane action, grand adventures, unstoppable momentum",
    accent: "#f97316",
    bgGradient: "from-orange-500/25 via-amber-500/10 to-transparent",
    movieGenres: [28, 12, 878],
    tvGenres: [10759, 10765],
    minRating: 7.0,
  },
  {
    id: "mindbender",
    emoji: "🧠",
    labelEs: "Mente Curiosa",
    labelEn: "Mind-Bending",
    subtitleEs: "Giros inesperados, misterio inteligente y ciencia ficción",
    subtitleEn: "Plot twists, sharp mysteries, and cerebral sci-fi",
    accent: "#38bdf8",
    bgGradient: "from-sky-500/25 via-indigo-500/10 to-transparent",
    movieGenres: [9648, 53, 878],
    tvGenres: [9648, 10765, 80],
    minRating: 7.4,
  },
  {
    id: "comfort",
    emoji: "💛",
    labelEs: "Confort y Risas",
    labelEn: "Feel-Good & Laughs",
    subtitleEs: "Historias cálidas, comedia ligera y buena energía",
    subtitleEn: "Warm stories, clever comedies, and effortless joy",
    accent: "#f5c518",
    bgGradient: "from-yellow-400/25 via-amber-400/10 to-transparent",
    movieGenres: [35, 10751, 16],
    tvGenres: [35, 10751, 16],
    minRating: 6.8,
  },
  {
    id: "emotional",
    emoji: "🌙",
    labelEs: "Emotivo y Profundo",
    labelEn: "Deep & Emotional",
    subtitleEs: "Dramas inolvidables, romance intenso y cine premiado",
    subtitleEn: "Moving dramas, poignant romance, and award winners",
    accent: "#ec4899",
    bgGradient: "from-pink-500/25 via-rose-500/10 to-transparent",
    movieGenres: [18, 10749, 36],
    tvGenres: [18],
    minRating: 7.5,
  },
  {
    id: "dark",
    emoji: "🕶️",
    labelEs: "Tensión y Oscuridad",
    labelEn: "Dark & Intense",
    subtitleEs: "Crimen noir, suspenso psicológico y terror atmosférico",
    subtitleEn: "Crime noir, dark thrillers, and atmospheric horror",
    accent: "#ef4444",
    bgGradient: "from-red-600/25 via-rose-900/15 to-transparent",
    movieGenres: [80, 53, 27],
    tvGenres: [80, 9648, 18],
    minRating: 7.1,
  },
  {
    id: "fantasy",
    emoji: "✨",
    labelEs: "Fantasía y Escape",
    labelEn: "Fantasy & Escape",
    subtitleEs: "Universos mágicos, anime y aventuras para desconectar",
    subtitleEn: "Magical realms, anime worlds, and pure escapism",
    accent: "#a855f7",
    bgGradient: "from-purple-500/25 via-fuchsia-500/10 to-transparent",
    movieGenres: [14, 16, 12],
    tvGenres: [10765, 16, 10759],
    minRating: 7.2,
  },
];

export interface TraitDefinition {
  id: PersonalityTraitId;
  emoji: string;
  labelEs: string;
  labelEn: string;
  descEs: string;
  descEn: string;
}

export const PERSONALITY_TRAITS: TraitDefinition[] = [
  {
    id: "fast_paced",
    emoji: "⚡",
    labelEs: "Ritmo vertiginoso",
    labelEn: "Fast-paced",
    descEs: "Que me atrape desde los primeros 5 minutos",
    descEn: "Hook me in the first 5 minutes",
  },
  {
    id: "slow_burn",
    emoji: "🕯️",
    labelEs: "Fuego lento y atmósfera",
    labelEn: "Slow-burn & atmospheric",
    descEs: "Fotografía cuidada, diálogos y tensión creciente",
    descEn: "Rich atmosphere, craft, and simmering tension",
  },
  {
    id: "classics",
    emoji: "🎞️",
    labelEs: "Clásicos de culto",
    labelEn: "Cult classics",
    descEs: "Joyas inolvidables de los 80s, 90s y 2000s",
    descEn: "Timeless favorites from the 80s, 90s & 2000s",
  },
  {
    id: "new_releases",
    emoji: "🚀",
    labelEs: "Estrenos recientes",
    labelEn: "Fresh releases",
    descEs: "Lo más comentado de los últimos años",
    descEn: "The newest buzzworthy releases",
  },
  {
    id: "international",
    emoji: "🌏",
    labelEs: "Cine internacional",
    labelEn: "World cinema",
    descEs: "Corea, Japón, Europa y joyas fuera de Hollywood",
    descEn: "Korean, Japanese, European & global gems",
  },
  {
    id: "blockbusters",
    emoji: "🍿",
    labelEs: "Gran espectáculo",
    labelEn: "Big spectacles",
    descEs: "Sagas épicas y superproducciones de pantalla grande",
    descEn: "Epic sagas and big-screen spectacles",
  },
  {
    id: "binge_series",
    emoji: "📺",
    labelEs: "Maratón de series",
    labelEn: "Series binger",
    descEs: "Historias largas con temporadas adictivas",
    descEn: "Multi-season stories to get lost in",
  },
  {
    id: "masterpieces",
    emoji: "🏆",
    labelEs: "Solo obras maestras",
    labelEn: "Top IMDb only",
    descEs: "Prioriza títulos aclamados (IMDb 8.0+)",
    descEn: "Prioritize critically acclaimed 8.0+ gems",
  },
];

export interface CinephileArchetype {
  id: string;
  badge: string;
  nameEs: string;
  nameEn: string;
  quoteEs: string;
  quoteEn: string;
  summaryEs: string;
  summaryEn: string;
}

export function getMoodById(moodId: MoodId): MoodDefinition {
  return MOODS.find((m) => m.id === moodId) ?? MOODS[0];
}

export function computeArchetype(profile: Pick<UserProfile, "mood" | "traits">): CinephileArchetype {
  const { mood, traits } = profile;

  if (mood === "mindbender" || (traits.includes("slow_burn") && traits.includes("masterpieces"))) {
    return {
      id: "architect",
      badge: "DNA · 01",
      nameEs: "Arquitecto de Mundos",
      nameEn: "Architect of Worlds",
      quoteEs:
        "Te enamoran las historias que desafían tu mente y dejan pistas que sigues descifrando después de los créditos.",
      quoteEn:
        "You gravitate toward layered stories that challenge your mind long after the credits roll.",
      summaryEs: "Priorizamos thrillers brillantes, ciencia ficción autoral y guiones con giros memorables.",
      summaryEn: "We prioritize razor-sharp thrillers, cerebral sci-fi, and unforgettable twists.",
    };
  }

  if (mood === "dark") {
    return {
      id: "nocturnal",
      badge: "DNA · 02",
      nameEs: "Detective Nocturno",
      nameEn: "Midnight Detective",
      quoteEs:
        "Buscas atmósferas intensas, antihéroes complejos y suspenso que se corta con cuchillo.",
      quoteEn:
        "You crave intense atmospheres, complex antiheroes, and razor-sharp suspense.",
      summaryEs: "Tu catálogo resalta crimen noir, misterios adictivos y cine oscuro de alto puntaje.",
      summaryEn: "Your feed highlights prestige crime noir, gripping mysteries, and dark cinema.",
    };
  }

  if (mood === "adrenaline" || traits.includes("fast_paced")) {
    return {
      id: "catalyst",
      badge: "DNA · 03",
      nameEs: "Cazador de Adrenalina",
      nameEn: "Adrenaline Seeker",
      quoteEs:
        "El cine para ti es energía pura: grandes apuestas, secuencias inolvidables y cero relleno.",
      quoteEn:
        "Cinema is pure momentum for you: high stakes, unforgettable set pieces, zero filler.",
      summaryEs: "Destacamos acción épica, aventuras vibrantes y blockbusters imparables.",
      summaryEn: "We spotlight epic action, high-stakes adventures, and relentless spectacles.",
    };
  }

  if (mood === "fantasy" || traits.includes("international")) {
    return {
      id: "voyager",
      badge: "DNA · 04",
      nameEs: "Viajero de Universos",
      nameEn: "Universe Voyager",
      quoteEs:
        "Te fascina cruzar fronteras culturales y mundos imaginarios con dirección artística fuera de serie.",
      quoteEn:
        "You love crossing cultural borders and imaginative worlds with extraordinary artistry.",
      summaryEs: "Combinamos fantasía, animación, anime aclamado y joyas del cine internacional.",
      summaryEn: "We blend fantasy, acclaimed animation, anime, and world cinema gems.",
    };
  }

  if (mood === "comfort") {
    return {
      id: "alchemist",
      badge: "DNA · 05",
      nameEs: "Alquimista del Buen Humor",
      nameEn: "Feel-Good Alchemist",
      quoteEs:
        "Aprecias el cine que abraza, saca sonrisas genuinas y convierte cualquier noche en un gran momento.",
      quoteEn:
        "You cherish stories that lift your spirits, spark genuine laughs, and turn any night warm.",
      summaryEs: "Seleccionamos comedias inteligentes, clásicos entrañables y títulos llenos de corazón.",
      summaryEn: "We curate smart comedies, heartwarming favorites, and crowd-pleasing gems.",
    };
  }

  return {
    id: "curator",
    badge: "DNA · 06",
    nameEs: "Curador de Emociones",
    nameEn: "Emotion Curator",
    quoteEs:
      "Te mueven las actuaciones memorables, historias humanas profundas y obras que dejan huella.",
    quoteEn:
      "You're moved by powerhouse performances, deeply human stories, and cinema that stays with you.",
    summaryEs: "Enfocamos tu catálogo en dramas premiados, historias inolvidables y joyas de culto.",
    summaryEn: "We focus your feed on award-winning dramas, moving stories, and timeless craft.",
  };
}

export function computeMatchScore(
  item: CatalogItem,
  mood: MoodId,
  traits: PersonalityTraitId[],
  favoriteGenreIds: number[],
  fromFavoriteRec = false
): number {
  let score = fromFavoriteRec ? 86 : 79;
  const moodDef = getMoodById(mood);
  const targetGenres = item.mediaType === "tv" ? moodDef.tvGenres : moodDef.movieGenres;

  const moodHits = item.genreIds.filter((g) => targetGenres.includes(g)).length;
  score += Math.min(moodHits * 4, 8);

  const favHits = item.genreIds.filter((g) => favoriteGenreIds.includes(g)).length;
  score += Math.min(favHits * 3, 6);

  if (item.rating >= 8.2) score += 4;
  else if (item.rating >= 7.5) score += 2;

  const year = Number(item.releaseYear);
  if (traits.includes("classics") && year > 0 && year <= 2010) score += 3;
  if (traits.includes("new_releases") && year >= 2022) score += 3;
  if (traits.includes("international") && item.originalLanguage !== "en") score += 4;
  if (traits.includes("binge_series") && item.mediaType === "tv") score += 3;
  if (traits.includes("masterpieces") && item.rating >= 8.0) score += 3;

  return Math.max(78, Math.min(99, Math.round(score)));
}

export function getMoodLabel(moodId: MoodId, lang: LanguageCode): string {
  const m = getMoodById(moodId);
  return lang === "es" ? m.labelEs : m.labelEn;
}
