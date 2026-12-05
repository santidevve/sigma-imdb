import { MOVIE_GENRES, STREAMING_PROVIDERS } from "./i18n";
import { computeArchetype, computeMatchScore, getMoodById, getMoodLabel } from "./personalization";
import type {
  CatalogItem,
  LanguageCode,
  MoodId,
  VoiceAgentAction,
  VoiceAgentCompany,
  VoiceAgentConstraints,
  VoiceAgentEra,
  VoiceAgentIntent,
  VoiceAgentProfileContext,
  VoiceConstraintChip,
} from "./types";

const VALID_MOODS = new Set<MoodId>([
  "adrenaline",
  "mindbender",
  "comfort",
  "emotional",
  "dark",
  "fantasy",
]);

export function isValidMoodId(value: unknown): value is MoodId {
  return typeof value === "string" && VALID_MOODS.has(value as MoodId);
}

const VALID_ERAS = new Set<VoiceAgentEra>(["classic", "90s", "2000s", "2010s", "recent"]);
const VALID_COMPANIES = new Set<VoiceAgentCompany>(["solo", "partner", "friends", "family"]);

export function createInitialConstraints(
  initialMood: MoodId | null = null
): VoiceAgentConstraints {
  return {
    mood: initialMood && VALID_MOODS.has(initialMood) ? initialMood : null,
    mediaType: "movie",
    genreIds: [],
    excludeGenreIds: [],
    maxRuntime: null,
    minRuntime: null,
    era: null,
    originalLanguage: null,
    providerId: null,
    minRating: null,
    company: null,
    pacing: null,
    referenceQuery: null,
    referenceKind: null,
    excludeKeys: [],
  };
}

export function sanitizeConstraints(
  raw?: Partial<VoiceAgentConstraints> | null
): VoiceAgentConstraints {
  const base = createInitialConstraints(null);
  if (!raw || typeof raw !== "object") return base;

  return {
    mood: raw.mood && VALID_MOODS.has(raw.mood) ? raw.mood : null,
    mediaType:
      raw.mediaType === "movie" || raw.mediaType === "tv" || raw.mediaType === "all"
        ? raw.mediaType
        : "movie",
    genreIds: Array.isArray(raw.genreIds)
      ? Array.from(new Set(raw.genreIds.filter((n): n is number => typeof n === "number" && Number.isFinite(n)))).slice(0, 6)
      : [],
    excludeGenreIds: Array.isArray(raw.excludeGenreIds)
      ? Array.from(new Set(raw.excludeGenreIds.filter((n): n is number => typeof n === "number" && Number.isFinite(n)))).slice(0, 6)
      : [],
    maxRuntime:
      typeof raw.maxRuntime === "number" && raw.maxRuntime >= 40 && raw.maxRuntime <= 300
        ? Math.round(raw.maxRuntime)
        : null,
    minRuntime:
      typeof raw.minRuntime === "number" && raw.minRuntime >= 40 && raw.minRuntime <= 300
        ? Math.round(raw.minRuntime)
        : null,
    era: raw.era && VALID_ERAS.has(raw.era) ? raw.era : null,
    originalLanguage:
      typeof raw.originalLanguage === "string" && /^[a-z]{2}$/.test(raw.originalLanguage)
        ? raw.originalLanguage
        : null,
    providerId:
      typeof raw.providerId === "number" && STREAMING_PROVIDERS.some((p) => p.id === raw.providerId)
        ? raw.providerId
        : null,
    minRating:
      typeof raw.minRating === "number" && raw.minRating >= 5 && raw.minRating <= 9.5
        ? Number(raw.minRating.toFixed(1))
        : null,
    company: raw.company && VALID_COMPANIES.has(raw.company) ? raw.company : null,
    pacing: raw.pacing === "fast" || raw.pacing === "slow" ? raw.pacing : null,
    referenceQuery:
      typeof raw.referenceQuery === "string" && raw.referenceQuery.trim().length > 0
        ? raw.referenceQuery.trim().slice(0, 80)
        : null,
    referenceKind:
      raw.referenceKind === "title" || raw.referenceKind === "person"
        ? raw.referenceKind
        : null,
    excludeKeys: Array.isArray(raw.excludeKeys)
      ? Array.from(
          new Set(
            raw.excludeKeys.filter(
              (k): k is string => typeof k === "string" && /^(movie|tv)-\d+$/.test(k)
            )
          )
        ).slice(-60)
      : [],
  };
}

export function normalizeForNlu(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿¡!?.,;:"()[\]{}\-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeForSpeech(text: string): string {
  return text
    // Remove markdown links keeping label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Remove raw URLs
    .replace(/https?:\/\/\S+/g, "")
    // Remove markdown emphasis & headings
    .replace(/[*_`~#>]+/g, "")
    // Remove emojis and pictographs (including stars, timers, hearts, flags, ZWJ sequences)
    .replace(/[\p{Extended_Pictographic}\u{FE0E}\u{FE0F}\u{200D}]/gu, "")
    // Replace middot / slash bullets with natural pauses
    .replace(/\s*[·•|]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

interface GenreLexiconEntry {
  id: number;
  keywords: string[];
}

const GENRE_LEXICON: GenreLexiconEntry[] = [
  { id: 28, keywords: ["accion", "action", "peleas", "balazos", "tiroteos", "superheroes", "marvel", "espias", "spy"] },
  { id: 12, keywords: ["aventura", "aventuras", "adventure", "expedicion", "viaje epico"] },
  { id: 16, keywords: ["animacion", "animada", "animadas", "animation", "animated", "anime", "pixar", "ghibli", "caricatura"] },
  { id: 35, keywords: ["comedia", "comica", "divertida", "graciosa", "reir", "risas", "comedy", "funny", "laugh", "laughs", "hilarious", "romcom"] },
  { id: 80, keywords: ["crimen", "policial", "mafia", "gangster", "detective", "narco", "crime", "heist", "robo", "atraco"] },
  { id: 99, keywords: ["documental", "documentales", "documentary", "historia real", "true story"] },
  { id: 18, keywords: ["drama", "dramatica", "dramatico", "melodrama"] },
  { id: 10751, keywords: ["familiar", "familia", "ninos", "infantil", "family", "kids", "children"] },
  { id: 14, keywords: ["fantasia", "magia", "magica", "dragones", "medieval", "fantasy", "magic", "magical"] },
  { id: 36, keywords: ["historica", "historia", "epica historica", "guerra", "belica", "historical", "history", "war", "period piece"] },
  { id: 27, keywords: ["terror", "miedo", "horror", "susto", "sustos", "scary", "creepy", "zombies", "fantasmas", "paranormal", "slasher"] },
  { id: 9648, keywords: ["misterio", "enigma", "mystery", "whodunit", "investigacion", "incognita"] },
  { id: 10749, keywords: ["romance", "romantica", "romantico", "amor", "love story", "romantic", "romcom"] },
  { id: 878, keywords: ["ciencia ficcion", "sci fi", "scifi", "espacio", "futuro", "futurista", "aliens", "robots", "distopia", "cyberpunk", "viajes en el tiempo", "time travel"] },
  { id: 53, keywords: ["suspenso", "thriller", "tension", "psicologico", "psicologica", "suspense", "edge of my seat"] },
];

const MOOD_PATTERNS: { mood: MoodId; patterns: RegExp[] }[] = [
  {
    mood: "comfort",
    patterns: [
      /\b(cansad[oa]|agotad[oa]|estresad[oa]|dia pesado|dia duro|dia largo|relajarme|relajad[oa]|desconectar|buena onda|buen rollo|liger[oa]|confort|alegre|feliz|reir|risas|levantar el animo|animarme|comedia ligera)\b/,
      /\b(tired|exhausted|stressed|long day|hard day|chill|relax|unwind|feel good|feel-good|cozy|lighthearted|cheer me up|laugh|laughs|funny|comfort|easy watch)\b/,
    ],
  },
  {
    mood: "emotional",
    patterns: [
      /\b(triste|llorar|melancolic[oa]|nostalgic[oa]|sensible|corazon roto|emotiv[oa]|profund[oa]|conmovedor[a]?|reflexiv[oa]|sentimental|romantic[oa])\b/,
      /\b(sad|cry|tearjerker|melancholy|nostalgic|heartbreak|breakup|emotional|deep|moving|touching|poignant|heartwarming|romantic)\b/,
    ],
  },
  {
    mood: "adrenaline",
    patterns: [
      /\b(adrenalina|energia|motivad[oa]|emocionad[oa]|aburrido|aburrida|accion|explosiones|epica|epico|intensa|intenso|trepidante|vibrante|puro ritmo)\b/,
      /\b(adrenaline|pumped|hyped|bored|high energy|action|explosive|epic|thrilling|fast paced|fast-paced|intense|exciting)\b/,
    ],
  },
  {
    mood: "mindbender",
    patterns: [
      /\b(pensar|intrigad[oa]|curios[oa]|giro|giros|plot twist|vuel[ae] la cabeza|inteligente|complej[oa]|cerebral|misterio|filosofic[oa]|ciencia ficcion|rompecabezas|sorprendente)\b/,
      /\b(mind ?bending|mind ?bender|plot twist|twists|make me think|smart|cerebral|clever|puzzle|mystery|sci ?fi|thought provoking|trippy)\b/,
    ],
  },
  {
    mood: "dark",
    patterns: [
      /\b(oscur[oa]|miedo|terror|susto|sustos|siniestr[oa]|turbio|turbia|noir|suspenso|tension|psicologic[oa]|crimen|asesinos|sangrient[oa]|pesadilla)\b/,
      /\b(dark|scary|horror|creepy|twisted|gritty|noir|suspense|thriller|disturbing|psychological|crime|killer)\b/,
    ],
  },
  {
    mood: "fantasy",
    patterns: [
      /\b(fantasia|magia|magic[oa]|escapar|otro mundo|universo|suenos|imaginar|anime|animacion|aventura magica|cuentos)\b/,
      /\b(fantasy|magic|magical|escapism|escape|otherworldly|anime|dreamy|whimsical|adventure)\b/,
    ],
  },
];

const PROVIDER_PATTERNS: { id: number; regex: RegExp; keyword: string }[] = [
  { id: 8, regex: /\b(netflix)\b/, keyword: "netflix" },
  { id: 350, regex: /\b(apple tv\+?|appletv|en apple|on apple)\b/, keyword: "(?:apple tv\\+?|appletv|apple)" },
  { id: 9, regex: /\b(prime video|amazon prime|amazon|en prime|on prime)\b/, keyword: "(?:prime video|amazon prime|amazon|prime)" },
  { id: 337, regex: /\b(disney\+|disney plus|disney)\b/, keyword: "(?:disney\\+|disney plus|disney)" },
  { id: 1899, regex: /\b(hbo max|hbo|en max|on max|de max)\b/, keyword: "(?:hbo max|hbo|max)" },
  { id: 15, regex: /\b(hulu)\b/, keyword: "hulu" },
  { id: 283, regex: /\b(crunchyroll)\b/, keyword: "crunchyroll" },
  { id: 531, regex: /\b(paramount\+|paramount)\b/, keyword: "(?:paramount\\+|paramount)" },
  { id: 11, regex: /\b(mubi)\b/, keyword: "mubi" },
  { id: 386, regex: /\b(peacock)\b/, keyword: "peacock" },
];

const LANGUAGE_PATTERNS: { code: string; regex: RegExp }[] = [
  { code: "ko", regex: /\b(corean[oa]s?|corea|korean|korea|kdrama)\b/ },
  { code: "ja", regex: /\b(japones[ae]?s?|japon|japanese|japan|anime)\b/ },
  { code: "es", regex: /\b(espanol[ae]?s?|en espanol|latin[oa]s?|mexican[oa]s?|argentin[oa]s?|colombian[oa]s?|spanish|latin american)\b/ },
  { code: "en", regex: /\b(ingles|en ingles|estadounidenses?|americanas?|english|hollywood)\b/ },
  { code: "fr", regex: /\b(frances[ae]?s?|francia|french|france)\b/ },
  { code: "it", regex: /\b(italian[oa]s?|italia|italian|italy)\b/ },
  { code: "de", regex: /\b(aleman[ae]?s?|alemania|german|germany)\b/ },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasNegatedKeyword(norm: string, keyword: string, isRawPattern = false): boolean {
  const escaped = isRawPattern ? keyword : escapeRegex(keyword);
  const filler =
    "(?:ver|quiero|quisiera|tengo|me gusta|me gustan|que sea|que tenga|que sean|sea|sean|tenga|peliculas?|series?|algo|de|en|el|la|los|las|un|una|nada|demasiad[oa]|muy|tan|too|want|like|have|be|any|a|an|the|movies?|shows?|films?)";
  const directNegation = new RegExp(
    `\\b(?:sin|no|ni|nada de|menos|evita|evitar|odiar|odio|olvidate|olvida|paso de|quita|without|not|nor|avoid|hate|skip|anything but|don'?t|dont|doesn'?t|never)\\s+(?:${filler}\\s+){0,4}${escaped}\\b`
  );
  if (directNegation.test(norm)) return true;

  // Chained English negation: "no horror or thriller", "without comedy or romance"
  const chainedNegation = new RegExp(
    `\\b(?:sin|no|without|not|avoid|hate|don'?t|dont)\\s+(?:[a-z0-9']+\\s+){1,4}(?:ni|or|nor)\\s+(?:${filler}\\s+){0,2}${escaped}\\b`
  );
  return chainedNegation.test(norm);
}

function hasPositiveKeyword(norm: string, keyword: string): boolean {
  const escaped = escapeRegex(keyword);
  return new RegExp(`\\b${escaped}\\b`).test(norm);
}

function hasUnnegatedPatternMatch(norm: string, rx: RegExp): boolean {
  const flags = rx.flags.includes("g") ? rx.flags : `${rx.flags}g`;
  const globalRx = new RegExp(rx.source, flags);
  let match: RegExpExecArray | null;
  while ((match = globalRx.exec(norm)) !== null) {
    const matchedTerm = match[0].trim();
    if (matchedTerm && !hasNegatedKeyword(norm, matchedTerm)) {
      return true;
    }
    if (match.index === globalRx.lastIndex) {
      globalRx.lastIndex += 1;
    }
  }
  return false;
}

function detectRuntimeConstraint(
  norm: string
): { maxRuntime?: number | null; minRuntime?: number | null } {
  // Explicit minutes: "menos de 90 minutos", "under 100 min", "maximo 110 min", "solo tengo 90 minutos"
  const minMatch = norm.match(
    /\b(?:menos de|maximo|max|under|below|less than|at most|no mas de|solo tengo|tengo|only have)\s+(\d{2,3})\s*(?:min|minutos|minutes|m)\b/
  );
  if (minMatch) {
    const mins = Number(minMatch[1]);
    if (mins >= 45 && mins <= 240) {
      return { maxRuntime: mins, minRuntime: null };
    }
  }

  // Explicit hours: "menos de 2 horas", "under 2 hours", "1 hora y media", "hora y media"
  if (/\b(hora y media|1 hora y media|1h ?30|90 min|hour and a half|one and a half hours?)\b/.test(norm)) {
    return { maxRuntime: 100, minRuntime: null };
  }
  const hourMatch = norm.match(
    /\b(?:menos de|maximo|max|under|less than|no mas de|solo tengo|tengo|only have)\s+(\d(?:\.\d)?)\s*(?:h|hora|horas|hour|hours)\b/
  );
  if (hourMatch) {
    const hours = Number(hourMatch[1]);
    if (hours >= 1 && hours <= 4) {
      return { maxRuntime: Math.round(hours * 60), minRuntime: null };
    }
  }

  if (
    /\b(corta|cortita|corto|rapida|breve|poco tiempo|no muy larga|no tan larga|que no sea larga|no larga|mas corta|short|shorter|quick|brief|not too long|not long)\b/.test(
      norm
    )
  ) {
    return { maxRuntime: 105, minRuntime: null };
  }

  if (
    /\b(larga|mas larga|toda la noche|sin limite de tiempo|epic length|long movie|longer)\b/.test(
      norm
    ) &&
    !hasNegatedKeyword(norm, "larga") &&
    !hasNegatedKeyword(norm, "long movie")
  ) {
    return { maxRuntime: null, minRuntime: 125 };
  }

  if (/\b(cualquier duracion|no importa la duracion|any length|any runtime)\b/.test(norm)) {
    return { maxRuntime: null, minRuntime: null };
  }

  return {};
}

function extractReference(
  originalMessage: string
): { query: string; kind: "title" | "person" } | null {
  const cleanTrailing = (raw: string): string => {
    return raw
      .replace(
        /(?:,\s*|\s+)(?:pero\b|y que\b|aunque\b|en netflix\b|en disney\b|en max\b|en hbo\b|en prime\b|en apple\b|en crunchyroll\b|en paramount\b|en mubi\b|en menos de\b|menos de\b|m[aá]s cort[oa]\b|m[aá]s larg[oa]\b|sin\s|ni\s|no\s|evitando\s|de los\s+(?:60|70|80|90|2000|2010)s?\b|en espa[nñ]ol\b|en ingl[eé]s\b|en coreano\b|en japon[eé]s\b|para ver\b|con mi\b|con amigos\b|en familia\b|en pareja\b|but\s|and\s+(?:not|no|without|under|less|short|shorter|fast|slow|on|in|from|with|make|give|please|something|also|nothing)\b|on netflix\b|on prime\b|on max\b|on disney\b|on apple\b|on hbo\b|under\s|less than\b|with no\s|without\s|not\s|avoid(?:ing)?\s).*$/i,
        ""
      )
      .replace(/[?!.,;:"'()]+$/g, "")
      .replace(/^[¿¡"'(\s]+/g, "")
      .trim();
  };

  const nonPersonWords = new Set([
    "accion",
    "action",
    "aventura",
    "adventure",
    "animacion",
    "animation",
    "anime",
    "comedia",
    "comedy",
    "crimen",
    "crime",
    "documental",
    "documentary",
    "drama",
    "familia",
    "family",
    "fantasia",
    "fantasy",
    "historia",
    "history",
    "terror",
    "horror",
    "miedo",
    "misterio",
    "mystery",
    "romance",
    "romantica",
    "romantico",
    "amor",
    "ciencia",
    "ficcion",
    "ciencia ficcion",
    "sci fi",
    "scifi",
    "suspenso",
    "thriller",
    "psicologico",
    "psicologica",
    "espacial",
    "ligera",
    "ligero",
    "oscura",
    "oscuro",
    "marvel",
    "pixar",
    "ghibli",
    "studio",
    "risa",
    "risas",
    "giros",
    "hoy",
    "noche",
    "pareja",
    "mi pareja",
    "mi novia",
    "mi novio",
    "mi esposa",
    "mi esposo",
    "amigos",
    "mis amigos",
    "ninos",
    "mis hijos",
    "netflix",
    "disney",
    "prime",
    "max",
    "hbo",
    "los 90",
    "los 80",
    "los 2000",
    "los 2010",
    "ritmo rapido",
    "fuego lento",
    "buen rollo",
    "buena onda",
    "poco tiempo",
    "la noche",
    "la lista",
    "mi lista",
    "mi adn",
    "mi perfil",
    "nuevo",
    "cero",
  ]);

  const isValidPersonCandidate = (candidate: string): boolean => {
    if (candidate.length < 3) return false;
    const words = candidate.split(/\s+/);
    if (words.length > 4) return false;
    const normCand = normalizeForNlu(candidate);
    if (nonPersonWords.has(normCand)) return false;
    if (normCand.split(/\s+/).some((tok) => nonPersonWords.has(tok))) return false;
    if (/^(mi|tu|su|mis|tus|sus|un|una|el|la|los|las|algo|esta|este|esa|ese|mucho|mucha|poco|poca|buen|buena|gran|mas|menos|my|your|the|a|an|some|good|great|fast|slow)\b/.test(normCand)) {
      return false;
    }
    return true;
  };

  // Explicit person patterns first
  const personPatterns = [
    /(?:dirigid[ao]\s+por|del\s+director|de\s+la\s+directora|director)\s+([a-zA-ZÀ-ÿ0-9 .'-]{3,45})/i,
    /(?:protagonizad[ao]\s+por|con\s+el\s+actor|con\s+la\s+actriz|act[uú][ae]\s+|donde\s+sale|donde\s+salga)\s+([a-zA-ZÀ-ÿ0-9 .'-]{3,45})/i,
    /(?:directed\s+by|starring|featuring|actor|actress|movies?\s+with|films?\s+with|movies?\s+by|films?\s+by)\s+([a-zA-ZÀ-ÿ0-9 .'-]{3,45})/i,
  ];
  for (const rx of personPatterns) {
    const m = originalMessage.match(rx);
    if (m?.[1]) {
      const candidate = cleanTrailing(m[1]);
      if (isValidPersonCandidate(candidate)) {
        return { query: candidate, kind: "person" };
      }
    }
  }

  // Title similarity patterns (never match bare English verb "like" e.g. "I would like a comedy")
  const titlePatterns = [
    /(?:parecid[ao]s?\s+a|similar\s+a|como\s+la\s+de|algo\s+como|pel[ií]culas?\s+como|una\s+como|series?\s+como|tipo|al\s+estilo\s+de|estilo|onda)\s+([a-zA-ZÀ-ÿ0-9 :.'&-]{2,55})/i,
    /(?:similar\s+to|something\s+like|movies?\s+like|films?\s+like|shows?\s+like|vibes?\s+of|same\s+vibe\s+as|in\s+the\s+style\s+of)\s+([a-zA-ZÀ-ÿ0-9 :.'&-]{2,55})/i,
  ];
  const stopWords = new Set([
    "eso",
    "esa",
    "esto",
    "esta",
    "algo",
    "una",
    "un",
    "el",
    "la",
    "lo",
    "me",
    "te",
    "para",
    "que",
    "that",
    "this",
    "it",
    "something",
    "anything",
    "drama",
    "comedia",
    "accion",
    "terror",
    "suspenso",
    "comedy",
    "action",
    "horror",
    "thriller",
    "ciencia ficcion",
    "sci fi",
    "scifi",
    "romance",
    "anime",
    "fantasia",
    "fantasy",
    "misterio",
    "mystery",
    "animacion",
    "animation",
    "documental",
    "documentary",
    "crimen",
    "crime",
    "aventura",
    "adventure",
    "familia",
    "family",
    "netflix",
    "disney",
    "prime",
    "max",
    "hbo",
    "apple",
    "hulu",
    "crunchyroll",
  ]);

  const isValidTitleCandidate = (candidate: string): boolean => {
    if (candidate.length < 2 || candidate.split(/\s+/).length > 6) return false;
    const normCand = normalizeForNlu(candidate);
    if (!normCand || stopWords.has(normCand)) return false;
    if (
      /^(mi|tu|su|my|your|para|te|me|le|nos|que|si|se|estuvo|estas|estoy|esta|era|es|son|fue|ser|ver|reir|llorar|pensar|desconectar|relajarme|cansad[oa]|estresad[oa]|triste|feliz|aburrid[oa]|algo|nada|muy|mas|menos|tan|tal|cuando|donde|quien|cual|por|ejemplo|to|some|any|watching|seeing|good|great|fun|funny|light|dark|fast|slow|short|long|\d+\s*(?:min|minutos|minutes|hora|horas|hour|hours|h))\b/.test(
        normCand
      )
    ) {
      return false;
    }
    const articleMatch = normCand.match(/^(?:de|en|un|una|a|an)\s+(.+)$/);
    if (articleMatch) {
      const rest = articleMatch[1].trim();
      if (stopWords.has(rest) || /^(?:los\s+)?\d{2,4}s?$/.test(rest)) {
        return false;
      }
      if (/^(?:a|an)\s+/.test(normCand)) {
        return false;
      }
    }
    return true;
  };

  for (const rx of titlePatterns) {
    const m = originalMessage.match(rx);
    if (m?.[1]) {
      const candidate = cleanTrailing(m[1]);
      if (isValidTitleCandidate(candidate)) {
        return { query: candidate, kind: "title" };
      }
    }
  }

  // Contextual Spanish "como <Title>" (e.g., "ciencia ficción como Interstellar, sin terror")
  // Intentionally matches unaccented "como" only (not interrogative "cómo") and guards non-reference prefixes.
  const comoRx = /\bcomo\s+([a-zA-ZÀ-ÿ0-9 :.'&-]{2,55})/gi;
  let comoMatch: RegExpExecArray | null;
  while ((comoMatch = comoRx.exec(originalMessage)) !== null) {
    const before = originalMessage.slice(0, comoMatch.index);
    if (/(?:¿|\b(?:no\s+s[eé]|dime|siento|sentirme|estoy|saber|ver))\s*$/i.test(before)) {
      continue;
    }
    const candidate = cleanTrailing(comoMatch[1]);
    if (isValidTitleCandidate(candidate)) {
      return { query: candidate, kind: "title" };
    }
  }

  // Contextual English "<genre/noun> like <Title>" (guards against verb "would/I/we/don't like")
  const likeRx = /\blike\s+([a-zA-ZÀ-ÿ0-9 :.'&-]{2,55})/gi;
  let likeMatch: RegExpExecArray | null;
  while ((likeMatch = likeRx.exec(originalMessage)) !== null) {
    const before = originalMessage.slice(0, likeMatch.index);
    if (
      /(?:\b(?:would|could|should|i|we|you|they|really|also|don'?t|dont|do|did|to)|'d)\s*$/i.test(
        before
      )
    ) {
      continue;
    }
    const candidate = cleanTrailing(likeMatch[1]);
    if (isValidTitleCandidate(candidate)) {
      return { query: candidate, kind: "title" };
    }
  }

  // Heuristic Spanish person phrasings with capitalized name: "películas de Christopher Nolan", "una película con Leonardo DiCaprio"
  // Checked AFTER explicit title similarity patterns so capitalized genres before "como <Title>" never hijack the title.
  const capitalizedPersonPatterns = [
    /(?:pel[ií]culas?\s+de|series?\s+de|algo\s+de|una\s+de)\s+([A-ZÀ-Ý][a-zA-ZÀ-ÿ'.-]+(?:\s+[A-ZÀ-Ý][a-zA-ZÀ-ÿ'.-]+){0,2})/,
    /(?:pel[ií]cula|peli|serie|algo)\s+con\s+([A-ZÀ-Ý][a-zA-ZÀ-ÿ'.-]+(?:\s+[A-ZÀ-Ý][a-zA-ZÀ-ÿ'.-]+){1,2})/,
  ];
  for (const rx of capitalizedPersonPatterns) {
    const m = originalMessage.match(rx);
    if (m?.[1]) {
      const candidate = cleanTrailing(m[1]);
      if (isValidPersonCandidate(candidate)) {
        return { query: candidate, kind: "person" };
      }
    }
  }

  return null;
}

function matchReferencedPick(
  norm: string,
  currentPicks: CatalogItem[]
): CatalogItem | null {
  if (currentPicks.length === 0) return null;

  // Check exact / partial title match first
  for (const item of currentPicks) {
    const t1 = normalizeForNlu(item.title);
    const t2 = item.originalTitle ? normalizeForNlu(item.originalTitle) : "";
    if (t1.length >= 3 && norm.includes(t1)) return item;
    if (t2.length >= 3 && norm.includes(t2)) return item;
  }

  // Ordinal detection
  if (/\b(ultima|ultimo|tercera|tercero|la 3|numero 3|el 3|third|3rd|option 3|number 3|last one)\b/.test(norm)) {
    return currentPicks[2] ?? currentPicks[currentPicks.length - 1] ?? null;
  }
  if (/\b(segunda|segundo|la 2|numero 2|el 2|second|2nd|option 2|number 2)\b/.test(norm)) {
    return currentPicks[1] ?? currentPicks[0] ?? null;
  }
  if (/\b(primera|primero|la 1|numero 1|el 1|first|1st|option 1|number 1|top pick|ganadora)\b/.test(norm)) {
    return currentPicks[0] ?? null;
  }

  // Implicit reference — strip time phrases ("esta noche", "este fin de semana") so they don't false-positive
  const cleanedForImplicit = norm.replace(
    /\b(esta noche|esta tarde|esta semana|este fin de semana|este dia|this night|this evening|this weekend)\b/g,
    ""
  );
  if (
    /\b(esa|esta|ese|este|la veo|me convence|perfect[oa]|genial|me encanta|me la llevo|vamos con esa|that one|this one|yes|perfect|love it|sounds great|let'?s watch|lets watch)\b/.test(
      cleanedForImplicit
    )
  ) {
    return currentPicks[0] ?? null;
  }

  return null;
}

export interface ParsedVoiceTurn {
  intent: VoiceAgentIntent;
  constraints: VoiceAgentConstraints;
  detectedMood: MoodId | null;
  action: VoiceAgentAction;
  targetPick: CatalogItem | null;
  hadNewSignal: boolean;
  surpriseRequested: boolean;
  explicitMediaType?: boolean;
}

export function parseVoiceTurn(
  message: string,
  prevConstraints: VoiceAgentConstraints,
  currentPicks: CatalogItem[] = [],
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _lang: LanguageCode = "es"
): ParsedVoiceTurn {
  const trimmed = message.trim();
  const norm = normalizeForNlu(trimmed);

  if (!norm) {
    return {
      intent: "clarify",
      constraints: prevConstraints,
      detectedMood: null,
      action: { type: "none" },
      targetPick: null,
      hadNewSignal: false,
      surpriseRequested: false,
    };
  }

  // 1. Reset / Start over
  if (
    /\b(empezar de nuevo|reiniciar|borrar filtros|limpiar filtros|desde cero|otra cosa totalmente distinta|start over|reset|clear filters|fresh start)\b/.test(
      norm
    )
  ) {
    return {
      intent: "reset",
      constraints: createInitialConstraints(null),
      detectedMood: null,
      action: { type: "none" },
      targetPick: null,
      hadNewSignal: true,
      surpriseRequested: false,
    };
  }

  // 2. Direct voice actions on current recommendations
  const referencedPick = matchReferencedPick(norm, currentPicks);
  const wantsTrailer =
    /\b(trailer|avance|reproduce|reproducir|pon el trailer|ponme el trailer|ver el trailer|ponla|play trailer|watch trailer|show trailer)\b/.test(
      norm
    );
  const wantsSave =
    /\b(guarda|guardala|guardar|mi lista|agrega|agregala|anade|anadela|watchlist|save it|save to|add to my list|bookmark)\b/.test(
      norm
    );
  const wantsDetail =
    /\b(detalles|ficha|mas info|mas informacion|de que trata|sinopsis|cuentame mas|reparto|quien actua|details|more info|tell me more|synopsis|cast|open info)\b/.test(
      norm
    );
  const wantsSelect =
    /\b(elijo|escogo|escojo|me quedo con|vamos con|elegi|quiero ver esa|esa me gusta|me convence|i choose|i pick|let'?s watch|lets watch|i'?ll watch|ill watch|pick the|choose the)\b/.test(
      norm
    );

  if (currentPicks.length > 0 && wantsTrailer) {
    const target = referencedPick ?? currentPicks[0];
    return {
      intent: "play_trailer",
      constraints: prevConstraints,
      detectedMood: null,
      action: { type: "play_trailer", item: target },
      targetPick: target,
      hadNewSignal: false,
      surpriseRequested: false,
    };
  }

  if (currentPicks.length > 0 && wantsSave) {
    const target = referencedPick ?? currentPicks[0];
    return {
      intent: "save_watchlist",
      constraints: prevConstraints,
      detectedMood: null,
      action: { type: "save_watchlist", item: target },
      targetPick: target,
      hadNewSignal: false,
      surpriseRequested: false,
    };
  }

  if (currentPicks.length > 0 && wantsDetail) {
    const target = referencedPick ?? currentPicks[0];
    return {
      intent: "open_detail",
      constraints: prevConstraints,
      detectedMood: null,
      action: { type: "open_detail", item: target },
      targetPick: target,
      hadNewSignal: false,
      surpriseRequested: false,
    };
  }

  // 3. Check "Another / Rejected" intent
  const wantsAnother =
    /\b(otra|otras|otra opcion|dame otra|dame otras|siguiente|ya la vi|ya las vi|no me convence|no me gusta|no gracias|cambia|cambiar|distinta|diferente|another|other options|next|seen it|already saw|something else|different one|not feeling it|skip)\b/.test(
      norm
    );

  if (currentPicks.length > 0 && wantsSelect && !wantsAnother) {
    const target = referencedPick ?? currentPicks[0];
    return {
      intent: "select_title",
      constraints: prevConstraints,
      detectedMood: null,
      action: { type: "open_detail", item: target },
      targetPick: target,
      hadNewSignal: false,
      surpriseRequested: false,
    };
  }

  // Clone constraints for incremental update
  const next: VoiceAgentConstraints = {
    ...prevConstraints,
    genreIds: [...prevConstraints.genreIds],
    excludeGenreIds: [...prevConstraints.excludeGenreIds],
    excludeKeys: [...prevConstraints.excludeKeys],
  };

  let hadNewSignal = false;
  let detectedMood: MoodId | null = null;

  // Detect conversational pivot cues ("mejor...", "en cambio...", "cambia a...", "instead...", "actually...")
  // while avoiding superlative phrases like "la mejor película" / "el mejor thriller".
  const isPivotTurn =
    /(?:^|\b(?:no|o|pero|pensandolo|sabes que)\s+)mejor\b|(?<!\b(?:la|el|lo|las|los|mi|tu|su)\s+)\bmejor\s+(?:algo|un|una|unos|unas|dame|quiero|prefiero|pon|busca|vamos|en|de|sin|con|que|pelicula|peliculas|serie|series|otra|otro|no)\b|\b(en cambio|mas bien|cambia a|cambiemos a|cambiamos a|cambiame a|cambia por|cambia de|en vez de|en lugar de|en realidad|de hecho|prefiero|olvidate|olvida|deja eso|paso de|ahora quiero|ahora dame|ahora prefiero|instead|actually|switch to|change to|rather|forget that|forget about|never ?mind)\b/.test(
      norm
    );

  if (wantsAnother && currentPicks.length > 0) {
    for (const item of currentPicks) {
      const key = `${item.mediaType}-${item.id}`;
      if (!next.excludeKeys.includes(key)) {
        next.excludeKeys.push(key);
      }
    }
    next.excludeKeys = next.excludeKeys.slice(-60);
  }

  // 4. Media type detection (avoid bare "show" which false-positives on "show me a movie")
  let explicitMediaType = false;
  const tvMediaRx = /\b(serie|series|miniserie|temporadas|capitulos|maraton de serie|tv show|tv shows|a show|television)\b/;
  const movieMediaRx = /\b(pelicula|peliculas|peli|pelis|filme|cinta|movie|movies|film|films)\b/;
  if (/\b(pelicula o serie|cualquiera|movie or show|either)\b/.test(norm)) {
    next.mediaType = "all";
    explicitMediaType = true;
    hadNewSignal = true;
  } else if (hasUnnegatedPatternMatch(norm, tvMediaRx) && !hasUnnegatedPatternMatch(norm, movieMediaRx)) {
    next.mediaType = "tv";
    explicitMediaType = true;
    hadNewSignal = true;
  } else if (hasUnnegatedPatternMatch(norm, movieMediaRx)) {
    next.mediaType = "movie";
    explicitMediaType = true;
    hadNewSignal = true;
  }

  // 5. Mood detection (ignore negated triggers like "sin terror" or "no quiero llorar")
  for (const entry of MOOD_PATTERNS) {
    if (entry.patterns.some((rx) => hasUnnegatedPatternMatch(norm, rx))) {
      detectedMood = entry.mood;
      next.mood = entry.mood;
      // When switching to a new mood explicitly, clear conflicting referenceQuery unless re-specified
      next.referenceQuery = null;
      next.referenceKind = null;
      hadNewSignal = true;
      break;
    }
  }

  // 6. Positive & Negative Genres
  const newlyPositiveGenres: number[] = [];
  const newlyNegativeGenres: number[] = [];

  for (const entry of GENRE_LEXICON) {
    let isNegated = false;
    let isPositive = false;
    for (const kw of entry.keywords) {
      if (hasNegatedKeyword(norm, kw)) {
        isNegated = true;
        break;
      }
      if (hasPositiveKeyword(norm, kw)) {
        isPositive = true;
      }
    }
    if (isNegated) {
      newlyNegativeGenres.push(entry.id);
    } else if (isPositive) {
      newlyPositiveGenres.push(entry.id);
    }
  }

  if (newlyNegativeGenres.length > 0) {
    hadNewSignal = true;
    for (const gid of newlyNegativeGenres) {
      if (!next.excludeGenreIds.includes(gid)) next.excludeGenreIds.push(gid);
      next.genreIds = next.genreIds.filter((g) => g !== gid);
    }
  }

  if (newlyPositiveGenres.length > 0) {
    hadNewSignal = true;
    // Genres explicitly requested positively in this turn override prior exclusions
    const freshGenres = newlyPositiveGenres.filter((g) => !newlyNegativeGenres.includes(g));
    if (freshGenres.length > 0) {
      next.excludeGenreIds = next.excludeGenreIds.filter((g) => !freshGenres.includes(g));
      if (isPivotTurn) {
        // Conversational pivot replaces previous genreIds instead of stacking them
        next.genreIds = Array.from(new Set(freshGenres)).slice(0, 3);
        next.referenceQuery = null;
        next.referenceKind = null;
        if (!detectedMood) {
          next.mood = null;
        }
      } else {
        next.genreIds = Array.from(new Set([...freshGenres, ...next.genreIds])).slice(0, 3);
      }
    }
  } else if (isPivotTurn && detectedMood && detectedMood !== prevConstraints.mood) {
    // Pivoting to a new mood without naming genres clears stale genres from the prior mood
    next.genreIds = [];
  }

  // 7. Runtime detection
  const runtimeUpdate = detectRuntimeConstraint(norm);
  if ("maxRuntime" in runtimeUpdate) {
    next.maxRuntime = runtimeUpdate.maxRuntime ?? null;
    hadNewSignal = true;
  }
  if ("minRuntime" in runtimeUpdate) {
    next.minRuntime = runtimeUpdate.minRuntime ?? null;
    hadNewSignal = true;
  }

  // 8. Era / Decade detection (guard against negated "no vieja" / "not classic")
  const classicEraRx = /\b(clasica|clasico|clasicos|vieja|viejita|retro|80s|ochentas|de los 80|classic|old school|vintage)\b/;
  if (hasUnnegatedPatternMatch(norm, /\b(reciente|recientes|nueva|nuevas|estreno|estrenos|actual|ultimos anos|2024|2025|2026|recent|new|modern|latest)\b/)) {
    next.era = "recent";
    hadNewSignal = true;
  } else if (/\b(2010s|de los 2010|anos 2010)\b/.test(norm)) {
    next.era = "2010s";
    hadNewSignal = true;
  } else if (/\b(2000s|dosmilera|de los 2000|anos 2000)\b/.test(norm)) {
    next.era = "2000s";
    hadNewSignal = true;
  } else if (/\b(90s|noventera|de los 90|anos 90|nineties)\b/.test(norm)) {
    next.era = "90s";
    hadNewSignal = true;
  } else if (hasUnnegatedPatternMatch(norm, classicEraRx)) {
    next.era = "classic";
    hadNewSignal = true;
  }

  // 9. Streaming provider detection (respect negation like "no tengo Netflix")
  for (const p of PROVIDER_PATTERNS) {
    if (p.regex.test(norm)) {
      if (hasNegatedKeyword(norm, p.keyword, true)) {
        if (next.providerId === p.id) {
          next.providerId = null;
          hadNewSignal = true;
        }
      } else {
        next.providerId = p.id;
        hadNewSignal = true;
      }
      break;
    }
  }
  if (/\b(cualquier plataforma|sin plataforma|any platform|any service)\b/.test(norm)) {
    next.providerId = null;
    hadNewSignal = true;
  }

  // 10. Original language / origin detection (respect negation like "no en español" / "sin anime")
  for (const langPat of LANGUAGE_PATTERNS) {
    if (hasUnnegatedPatternMatch(norm, langPat.regex)) {
      next.originalLanguage = langPat.code;
      hadNewSignal = true;
      break;
    } else if (langPat.regex.test(norm) && next.originalLanguage === langPat.code) {
      next.originalLanguage = null;
      hadNewSignal = true;
    }
  }
  if (/\b(anime)\b/.test(norm) && !hasNegatedKeyword(norm, "anime") && !next.excludeGenreIds.includes(16)) {
    next.originalLanguage = "ja";
    if (!next.genreIds.includes(16)) next.genreIds.unshift(16);
    hadNewSignal = true;
  }

  // 11. Company / social context (avoid bare Spanish "solo" which also means "only")
  if (/\b(en familia|con familia|con ninos|con mis hijos|para ninos|family|with kids|with children)\b/.test(norm)) {
    next.company = "family";
    if (!next.excludeGenreIds.includes(27)) next.excludeGenreIds.push(27); // Exclude horror for family
    hadNewSignal = true;
  } else if (/\b(con mi pareja|con mi novia|con mi novio|con mi esposa|con mi esposo|cita|en pareja|date night|with my partner|with my girlfriend|with my boyfriend|with my wife|with my husband)\b/.test(norm)) {
    next.company = "partner";
    hadNewSignal = true;
  } else if (/\b(con amigos|con panas|con colegas|grupo de amigos|with friends|movie night with friends)\b/.test(norm)) {
    next.company = "friends";
    hadNewSignal = true;
  } else if (/\b(verla sol[oa]|verlo sol[oa]|ver sol[oa]|para ver sol[oa]|estoy sol[oa]|estare sol[oa]|por mi cuenta|a solas|by myself|alone|solo watch|watching alone)\b/.test(norm)) {
    next.company = "solo";
    hadNewSignal = true;
  }

  // 12. Pacing (negated slow -> fast)
  const slowPacingRx = /\b(fuego lento|lenta|atmosferica|contemplativa|pausada|slow burn|slow|atmospheric|contemplative)\b/;
  if (
    /\b(ritmo rapido|que atrape rapido|sin relleno|entretenida|dinamica|fast paced|gripping|no filler)\b/.test(norm) ||
    (slowPacingRx.test(norm) && !hasUnnegatedPatternMatch(norm, slowPacingRx))
  ) {
    next.pacing = "fast";
    hadNewSignal = true;
  } else if (hasUnnegatedPatternMatch(norm, slowPacingRx)) {
    next.pacing = "slow";
    hadNewSignal = true;
  }

  // 13. Quality / minRating
  if (/\b(obra maestra|obras maestras|aclamada|oscar|premiada|top imdb|buenisima|excelente|mas de 8|masterpiece|critically acclaimed|top rated|oscar winner|above 8)\b/.test(norm)) {
    next.minRating = 7.8;
    hadNewSignal = true;
  }

  // 14. Reference title / person
  const ref = extractReference(trimmed);
  if (ref) {
    next.referenceQuery = ref.query;
    next.referenceKind = ref.kind;
    if (newlyPositiveGenres.length === 0) {
      next.genreIds = [];
      if (isPivotTurn && !detectedMood) {
        next.mood = null;
      }
    }
    hadNewSignal = true;
  }

  // 15. Surprise / direct recommendation request
  const surpriseRequested =
    /\b(sorprendeme|elige por mi|lo que tu digas|segun mi adn|segun mis gustos|recomiendame algo|dame una pelicula|que me recomiendas|surprise me|pick for me|recommend me something|based on my dna|based on my taste|what should i watch)\b/.test(
      norm
    );

  // Determine final intent
  let intent: VoiceAgentIntent = "recommend";
  if (wantsAnother && !hadNewSignal) {
    intent = "another";
  } else if (hadNewSignal && currentPicks.length > 0) {
    intent = "refine";
  } else if (hadNewSignal || surpriseRequested) {
    intent = "recommend";
  } else {
    // Check pure greeting / vague opener with no signals and no picks
    const isGreetingOrVague =
      /^(hola|buenas|hey|hi|hello|que tal|buenos dias|buenas tardes|buenas noches|ayuda|ayudame|no se que ver|help|help me|i don'?t know what to watch|not sure what to watch)\b/.test(
        norm
      );
    if (isGreetingOrVague && currentPicks.length === 0) {
      intent = "clarify";
    } else if (currentPicks.length > 0 && referencedPick) {
      return {
        intent: "select_title",
        constraints: next,
        detectedMood,
        action: { type: "open_detail", item: referencedPick },
        targetPick: referencedPick,
        hadNewSignal: false,
        surpriseRequested: false,
      };
    } else {
      intent = "recommend";
    }
  }

  return {
    intent,
    constraints: next,
    detectedMood,
    action: { type: "none" },
    targetPick: null,
    hadNewSignal,
    surpriseRequested,
    explicitMediaType,
  };
}

export function eraToDateRange(era: VoiceAgentEra | null): {
  dateGte: string | null;
  dateLte: string | null;
} {
  switch (era) {
    case "recent":
      return { dateGte: "2022-01-01", dateLte: null };
    case "2010s":
      return { dateGte: "2010-01-01", dateLte: "2019-12-31" };
    case "2000s":
      return { dateGte: "2000-01-01", dateLte: "2009-12-31" };
    case "90s":
      return { dateGte: "1990-01-01", dateLte: "1999-12-31" };
    case "classic":
      return { dateGte: null, dateLte: "1994-12-31" };
    default:
      return { dateGte: null, dateLte: null };
  }
}

export function mapMovieGenreToTvGenre(movieGenreId: number): number | null {
  switch (movieGenreId) {
    case 28:
    case 12:
      return 10759; // Action & Adventure
    case 878:
    case 14:
      return 10765; // Sci-Fi & Fantasy
    case 27:
    case 53:
      return 9648; // Mystery / suspense fallback for TV
    case 36:
      return 18; // Drama
    case 10749:
      return 18;
    default:
      return movieGenreId;
  }
}

export function scoreVoiceCandidate(
  item: CatalogItem,
  constraints: VoiceAgentConstraints,
  profile: VoiceAgentProfileContext,
  fromReference = false
): number {
  const effectiveMood: MoodId = constraints.mood ?? profile.mood ?? "mindbender";
  const favGenreIds = Array.from(
    new Set((profile.favoriteTitles ?? []).flatMap((f) => f.genreIds ?? []))
  );

  let score = computeMatchScore(
    item,
    effectiveMood,
    profile.traits ?? [],
    favGenreIds,
    fromReference
  );

  // Boost explicit genre matches
  if (constraints.genreIds.length > 0) {
    const targetIds =
      item.mediaType === "tv"
        ? constraints.genreIds.map((g) => mapMovieGenreToTvGenre(g) ?? g)
        : constraints.genreIds;
    const hits = item.genreIds.filter((g) => targetIds.includes(g)).length;
    score += Math.min(hits * 4, 8);
  }

  // Penalize excluded genres heavily (mapped properly for TV shows too)
  if (constraints.excludeGenreIds.length > 0) {
    const excludedIds =
      item.mediaType === "tv"
        ? Array.from(
            new Set([
              ...constraints.excludeGenreIds,
              ...constraints.excludeGenreIds
                .map((g) => mapMovieGenreToTvGenre(g))
                .filter((g): g is number => typeof g === "number"),
            ])
          )
        : constraints.excludeGenreIds;
    const excluded = item.genreIds.some((g) => excludedIds.includes(g));
    if (excluded) score -= 25;
  }

  // Boost language match
  if (constraints.originalLanguage && item.originalLanguage === constraints.originalLanguage) {
    score += 4;
  }

  // Boost pacing preference
  if (constraints.pacing === "fast") {
    if (
      item.genreIds.includes(28) ||
      item.genreIds.includes(12) ||
      item.genreIds.includes(53) ||
      item.genreIds.includes(35) ||
      item.genreIds.includes(10759)
    ) {
      score += 3;
    }
  } else if (constraints.pacing === "slow") {
    if (
      item.genreIds.includes(18) ||
      item.genreIds.includes(9648) ||
      item.genreIds.includes(878) ||
      item.genreIds.includes(36)
    ) {
      score += 3;
    }
  }

  // Boost era match
  const year = Number(item.releaseYear);
  if (year > 0 && constraints.era) {
    if (constraints.era === "recent" && year >= 2022) score += 3;
    if (constraints.era === "2010s" && year >= 2010 && year <= 2019) score += 3;
    if (constraints.era === "2000s" && year >= 2000 && year <= 2009) score += 3;
    if (constraints.era === "90s" && year >= 1990 && year <= 1999) score += 3;
    if (constraints.era === "classic" && year <= 1994) score += 3;
  }

  // Company-specific nudges
  if (constraints.company === "family") {
    if (item.genreIds.includes(10751) || item.genreIds.includes(16)) score += 5;
    if (item.genreIds.includes(27)) score -= 30;
  } else if (constraints.company === "partner") {
    if (item.genreIds.includes(10749) || item.genreIds.includes(35) || item.genreIds.includes(53)) {
      score += 3;
    }
    if (
      !constraints.genreIds.includes(16) &&
      !constraints.genreIds.includes(10751) &&
      (item.genreIds.includes(16) || item.genreIds.includes(10751))
    ) {
      score -= 6;
    }
  } else if (constraints.company === "friends") {
    if (item.genreIds.includes(28) || item.genreIds.includes(35) || item.genreIds.includes(53)) {
      score += 3;
    }
  }

  // Gently penalize missing localized synopsis or unlocalized obscure non-Latin entries
  // when higher-quality localized matches exist (unless user asked for anime / international)
  const wantsAnimeOrIntl =
    Boolean(
      constraints.originalLanguage &&
        constraints.originalLanguage !== "en" &&
        constraints.originalLanguage !== "es"
    ) ||
    constraints.genreIds.includes(16) ||
    (profile.traits ?? []).includes("international");

  if (!item.overview || item.overview.trim().length < 20) {
    score -= wantsAnimeOrIntl ? 3 : 6;
  }

  const hasNonLatinTitle =
    /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0e00-\u0e7f]/.test(
      item.title
    );
  if (hasNonLatinTitle && !wantsAnimeOrIntl) {
    score -= 6;
  }

  if (item.voteCount > 0 && item.voteCount < 250 && !wantsAnimeOrIntl) {
    score -= 3;
  }

  return Math.max(72, Math.min(99, Math.round(score)));
}

export function getGenreName(genreId: number, lang: LanguageCode): string {
  const found = MOVIE_GENRES[lang].find((g) => g.id === genreId);
  if (found) return found.name;
  if (genreId === 10759) return lang === "es" ? "Acción y Aventura" : "Action & Adventure";
  if (genreId === 10765) return lang === "es" ? "Sci-Fi y Fantasía" : "Sci-Fi & Fantasy";
  if (genreId === 10762) return lang === "es" ? "Infantil" : "Kids";
  return "";
}

export function buildConstraintChips(
  constraints: VoiceAgentConstraints,
  lang: LanguageCode
): VoiceConstraintChip[] {
  const chips: VoiceConstraintChip[] = [];

  if (constraints.mood) {
    const m = getMoodById(constraints.mood);
    chips.push({
      key: "mood",
      value: constraints.mood,
      label: `${m.emoji} ${lang === "es" ? m.labelEs : m.labelEn}`,
    });
  }

  if (constraints.mediaType === "tv") {
    chips.push({
      key: "mediaType",
      value: "tv",
      label: lang === "es" ? "📺 Serie" : "📺 TV Show",
    });
  } else if (constraints.mediaType === "movie") {
    chips.push({
      key: "mediaType",
      value: "movie",
      label: lang === "es" ? "🎬 Película" : "🎬 Movie",
    });
  }

  for (const gid of constraints.genreIds) {
    const name = getGenreName(gid, lang);
    if (name) {
      chips.push({ key: "genre", value: gid, label: name });
    }
  }

  for (const gid of constraints.excludeGenreIds) {
    const name = getGenreName(gid, lang);
    if (name) {
      chips.push({
        key: "excludeGenre",
        value: gid,
        label: lang === "es" ? `Sin ${name}` : `No ${name}`,
      });
    }
  }

  if (constraints.maxRuntime) {
    chips.push({
      key: "maxRuntime",
      value: constraints.maxRuntime,
      label: `⏱ ≤ ${constraints.maxRuntime} min`,
    });
  }

  if (constraints.minRuntime) {
    chips.push({
      key: "minRuntime",
      value: constraints.minRuntime,
      label: `⏱ ≥ ${constraints.minRuntime} min`,
    });
  }

  if (constraints.era) {
    const eraLabels: Record<VoiceAgentEra, { es: string; en: string }> = {
      recent: { es: "🚀 Recientes", en: "🚀 Recent" },
      "2010s": { es: "🎞️ 2010s", en: "🎞️ 2010s" },
      "2000s": { es: "🎞️ 2000s", en: "🎞️ 2000s" },
      "90s": { es: "📼 90s", en: "📼 90s" },
      classic: { es: "🏛️ Clásicas", en: "🏛️ Classics" },
    };
    chips.push({
      key: "era",
      value: constraints.era,
      label: eraLabels[constraints.era][lang],
    });
  }

  if (constraints.providerId) {
    const provider = STREAMING_PROVIDERS.find((p) => p.id === constraints.providerId);
    if (provider) {
      chips.push({
        key: "providerId",
        value: provider.id,
        label: `📡 ${provider.name}`,
      });
    }
  }

  if (constraints.originalLanguage) {
    const langLabels: Record<string, { es: string; en: string }> = {
      ko: { es: "🇰🇷 Coreano", en: "🇰🇷 Korean" },
      ja: { es: "🇯🇵 Japonés", en: "🇯🇵 Japanese" },
      es: { es: "🇪🇸 Español", en: "🇪🇸 Spanish" },
      en: { es: "🇬🇧 Inglés", en: "🇬🇧 English" },
      fr: { es: "🇫🇷 Francés", en: "🇫🇷 French" },
      it: { es: "🇮🇹 Italiano", en: "🇮🇹 Italian" },
      de: { es: "🇩🇪 Alemán", en: "🇩🇪 German" },
    };
    const l = langLabels[constraints.originalLanguage];
    if (l) {
      chips.push({
        key: "originalLanguage",
        value: constraints.originalLanguage,
        label: l[lang],
      });
    }
  }

  if (constraints.company) {
    const compLabels: Record<VoiceAgentCompany, { es: string; en: string }> = {
      solo: { es: "🎧 Solo", en: "🎧 Solo" },
      partner: { es: "💑 En pareja", en: "💑 Date night" },
      friends: { es: "🍿 Con amigos", en: "🍿 With friends" },
      family: { es: "👨‍👩‍👧 En familia", en: "👨‍👩‍👧 Family" },
    };
    chips.push({
      key: "company",
      value: constraints.company,
      label: compLabels[constraints.company][lang],
    });
  }

  if (constraints.pacing) {
    chips.push({
      key: "pacing",
      value: constraints.pacing,
      label:
        constraints.pacing === "fast"
          ? lang === "es"
            ? "⚡ Ritmo rápido"
            : "⚡ Fast-paced"
          : lang === "es"
            ? "🕯️ Fuego lento"
            : "🕯️ Slow burn",
    });
  }

  if (constraints.minRating) {
    chips.push({
      key: "minRating",
      value: constraints.minRating,
      label: `⭐ ${constraints.minRating}+`,
    });
  }

  if (constraints.referenceQuery) {
    chips.push({
      key: "referenceQuery",
      value: constraints.referenceQuery,
      label:
        lang === "es"
          ? `✨ Estilo ${constraints.referenceQuery}`
          : `✨ Like ${constraints.referenceQuery}`,
    });
  }

  return chips;
}

export function removeConstraintChip(
  constraints: VoiceAgentConstraints,
  chip: VoiceConstraintChip
): VoiceAgentConstraints {
  const next: VoiceAgentConstraints = {
    ...constraints,
    genreIds: [...constraints.genreIds],
    excludeGenreIds: [...constraints.excludeGenreIds],
    excludeKeys: [...constraints.excludeKeys],
  };

  switch (chip.key) {
    case "mood":
      next.mood = null;
      break;
    case "mediaType":
      next.mediaType = "all";
      break;
    case "genre":
      next.genreIds = next.genreIds.filter((g) => g !== chip.value);
      break;
    case "excludeGenre":
      next.excludeGenreIds = next.excludeGenreIds.filter((g) => g !== chip.value);
      break;
    case "maxRuntime":
      next.maxRuntime = null;
      break;
    case "minRuntime":
      next.minRuntime = null;
      break;
    case "era":
      next.era = null;
      break;
    case "originalLanguage":
      next.originalLanguage = null;
      break;
    case "providerId":
      next.providerId = null;
      break;
    case "minRating":
      next.minRating = null;
      break;
    case "company":
      next.company = null;
      break;
    case "pacing":
      next.pacing = null;
      break;
    case "referenceQuery":
      next.referenceQuery = null;
      next.referenceKind = null;
      break;
  }

  return next;
}

export function buildInitialGreeting(
  profile: VoiceAgentProfileContext,
  lang: LanguageCode
): { reply: string; spokenText: string; suggestedReplies: string[] } {
  const name = profile.displayName?.trim() || (lang === "es" ? "Cinéfilo" : "Cinephile");
  const archetype = computeArchetype({ mood: profile.mood, traits: profile.traits });
  const moodDef = getMoodById(profile.mood);
  const favTitle = profile.favoriteTitles?.[0]?.title;

  if (lang === "es") {
    const favHint = favTitle ? ` y que te encantó ${favTitle}` : "";
    const reply = `¡Hola ${name}! Soy Sigma, tu agente de voz cinéfilo. Veo tu ADN de ${archetype.nameEs} (${moodDef.emoji} ${moodDef.labelEs})${favHint}. Cuéntame cómo te sientes ahora o qué te provoca ver hoy, y elegimos juntos la película ideal.`;
    return {
      reply,
      spokenText: sanitizeForSpeech(reply),
      suggestedReplies: [
        "Tuve un día pesado, quiero reír y desconectar",
        "Algo con giros mentales en menos de 2 horas",
        "Sorpréndeme según mi ADN cinéfilo",
        "Para ver con mi pareja en Netflix",
      ],
    };
  }

  const favHint = favTitle ? ` and that you loved ${favTitle}` : "";
  const reply = `Hey ${name}! I'm Sigma, your cinema voice concierge. I see your ${archetype.nameEn} DNA (${moodDef.emoji} ${moodDef.labelEn})${favHint}. Tell me how you're feeling right now or what vibe you're craving, and we'll find the perfect movie together.`;
  return {
    reply,
    spokenText: sanitizeForSpeech(reply),
    suggestedReplies: [
      "Long day, I want something light and funny",
      "Mind-bending thriller under 2 hours",
      "Surprise me based on my Cinephile DNA",
      "Date night movie on Netflix",
    ],
  };
}

export function buildPitchReasons(
  picks: CatalogItem[],
  constraints: VoiceAgentConstraints,
  profile: VoiceAgentProfileContext,
  matchedReferenceLabel: string | null,
  lang: LanguageCode
): Record<string, string> {
  const reasons: Record<string, string> = {};
  const effectiveMood = constraints.mood ?? profile.mood ?? "mindbender";
  const moodLabel = getMoodLabel(effectiveMood, lang);
  const moodDef = getMoodById(effectiveMood);

  for (let i = 0; i < picks.length; i++) {
    const item = picks[i];
    const key = `${item.mediaType}-${item.id}`;
    const genreLabel = item.genreIds
      .map((g) => getGenreName(g, lang))
      .filter(Boolean)
      .slice(0, 2)
      .join(" · ");

    if (lang === "es") {
      if (matchedReferenceLabel) {
        reasons[key] = `En la línea de ${matchedReferenceLabel} · ${item.matchScore ?? 91}% Match · ⭐ ${item.rating.toFixed(1)}`;
      } else if (constraints.company === "partner") {
        reasons[key] = `Ideal para ver en pareja (${genreLabel || moodLabel}) · ${item.matchScore ?? 90}% Match`;
      } else if (constraints.company === "family") {
        reasons[key] = `Perfecta para disfrutar en familia · ⭐ ${item.rating.toFixed(1)}`;
      } else if (constraints.maxRuntime) {
        reasons[key] = `Encaja en ≤ ${constraints.maxRuntime} min con vibra ${moodDef.emoji} ${moodLabel}`;
      } else {
        reasons[key] = `${moodDef.emoji} ${moodLabel}${genreLabel ? ` · ${genreLabel}` : ""} · ${item.matchScore ?? 92}% Match`;
      }
    } else {
      if (matchedReferenceLabel) {
        reasons[key] = `Great match for ${matchedReferenceLabel} vibes · ${item.matchScore ?? 91}% Match · ⭐ ${item.rating.toFixed(1)}`;
      } else if (constraints.company === "partner") {
        reasons[key] = `Great date-night pick (${genreLabel || moodLabel}) · ${item.matchScore ?? 90}% Match`;
      } else if (constraints.company === "family") {
        reasons[key] = `Fun family-friendly pick · ⭐ ${item.rating.toFixed(1)}`;
      } else if (constraints.maxRuntime) {
        reasons[key] = `Fits under ${constraints.maxRuntime} min with ${moodDef.emoji} ${moodLabel} vibes`;
      } else {
        reasons[key] = `${moodDef.emoji} ${moodLabel}${genreLabel ? ` · ${genreLabel}` : ""} · ${item.matchScore ?? 92}% Match`;
      }
    }
  }

  return reasons;
}

export function buildConciergeDialogue(params: {
  parsed: ParsedVoiceTurn;
  picks: CatalogItem[];
  profile: VoiceAgentProfileContext;
  matchedReferenceLabel: string | null;
  lang: LanguageCode;
}): { reply: string; spokenText: string; suggestedReplies: string[] } {
  const { parsed, picks, profile, matchedReferenceLabel, lang } = params;
  const { intent, constraints, targetPick } = parsed;
  const name = profile.displayName?.trim() || (lang === "es" ? "Cinéfilo" : "Cinephile");

  if (intent === "reset") {
    const reply =
      lang === "es"
        ? `¡Listo, ${name}! Empecemos desde cero. Cuéntame cómo te sientes ahora o qué tipo de historia te gustaría ver hoy.`
        : `Fresh start, ${name}! Tell me how you're feeling right now or what kind of story you're craving tonight.`;
    return {
      reply,
      spokenText: sanitizeForSpeech(reply),
      suggestedReplies:
        lang === "es"
          ? ["Algo ligero para reír", "Un thriller con giros", "Acción en menos de 2h", "Sorpréndeme"]
          : ["Something light and funny", "Mind-bending thriller", "Action under 2 hours", "Surprise me"],
    };
  }

  if (intent === "clarify") {
    const reply =
      lang === "es"
        ? `¡Claro, ${name}! Para acertar a la primera: ¿cómo estuvo tu día hoy? Dime si quieres algo para reír y desconectar, tensión que te atrape, o una historia profunda — y si tienes poco tiempo o alguna plataforma preferida.`
        : `I've got you, ${name}! To nail this on the first try: how was your day? Tell me if you want laughs to unwind, edge-of-your-seat tension, or something deep — plus any time limit or streaming app.`;
    return {
      reply,
      spokenText: sanitizeForSpeech(reply),
      suggestedReplies:
        lang === "es"
          ? [
              "Día pesado, quiero algo divertido",
              "Algo intenso y con misterio",
              "Menos de 2 horas en Netflix",
              "Sorpréndeme según mi perfil",
            ]
          : [
              "Long day, something fun and light",
              "Intense mystery with a twist",
              "Under 2 hours on Netflix",
              "Surprise me based on my profile",
            ],
    };
  }

  if (intent === "play_trailer" && targetPick) {
    const reply =
      lang === "es"
        ? `¡Perfecto! Abriendo el tráiler de **${targetPick.title}** (${targetPick.releaseYear}). ¡Disfrútalo!`
        : `Opening the trailer for **${targetPick.title}** (${targetPick.releaseYear}). Enjoy!`;
    return {
      reply,
      spokenText: sanitizeForSpeech(reply),
      suggestedReplies:
        lang === "es"
          ? ["Guárdala en mi lista", "Dame otra opción", "Más corta"]
          : ["Save to my list", "Give me another option", "Shorter movie"],
    };
  }

  if (intent === "save_watchlist" && targetPick) {
    const reply =
      lang === "es"
        ? `¡Listo! Guardé **${targetPick.title}** en tu lista. ¿Quieres ver su tráiler ahora o seguimos buscando más opciones?`
        : `Done! I saved **${targetPick.title}** to your list. Want me to play the trailer or keep exploring?`;
    return {
      reply,
      spokenText: sanitizeForSpeech(reply),
      suggestedReplies:
        lang === "es"
          ? ["Pon el tráiler", "Dame otra opción", "Abre los detalles"]
          : ["Play the trailer", "Give me another", "Open details"],
    };
  }

  if ((intent === "open_detail" || intent === "select_title") && targetPick) {
    const shortPlot = targetPick.overview
      ? targetPick.overview.slice(0, 155).replace(/\s+\S*$/, "") + (targetPick.overview.length > 155 ? "..." : "")
      : "";
    const reply =
      lang === "es"
        ? `Excelente elección: **${targetPick.title}** (${targetPick.releaseYear}, ⭐ ${targetPick.rating.toFixed(1)}). ${shortPlot} Te abro su ficha completa ahora.`
        : `Great pick: **${targetPick.title}** (${targetPick.releaseYear}, ⭐ ${targetPick.rating.toFixed(1)}). ${shortPlot} Opening its full details now.`;
    return {
      reply,
      spokenText: sanitizeForSpeech(
        lang === "es"
          ? `Excelente elección: ${targetPick.title}, del ${targetPick.releaseYear}, con ${targetPick.rating.toFixed(1)} de puntaje. Te abro la ficha ahora.`
          : `Great pick: ${targetPick.title}, from ${targetPick.releaseYear}, rated ${targetPick.rating.toFixed(1)}. Opening full details now.`
      ),
      suggestedReplies:
        lang === "es"
          ? ["Pon el tráiler", "Guárdala en mi lista", "Dame otra opción"]
          : ["Play the trailer", "Save to my list", "Give me another"],
    };
  }

  // Recommendation / Refine / Another
  if (picks.length === 0) {
    const reply =
      lang === "es"
        ? "Me quedé sin resultados exactos con todos esos filtros combinados. ¿Qué tal si quitamos la plataforma o ampliamos un poco la duración? También puedes decir 'empezar de nuevo'."
        : "I ran out of exact matches with all those filters combined. Want to relax the platform or runtime filter, or say 'start over'?";
    return {
      reply,
      spokenText: sanitizeForSpeech(reply),
      suggestedReplies:
        lang === "es"
          ? ["Cualquier plataforma", "Cualquier duración", "Empezar de nuevo"]
          : ["Any platform", "Any runtime", "Start over"],
    };
  }

  const top = picks[0];
  const alt1 = picks[1];
  const alt2 = picks[2];
  const effectiveMood = constraints.mood ?? profile.mood ?? "mindbender";
  const moodLabel = getMoodLabel(effectiveMood, lang);

  const contextPartsEs: string[] = [];
  const contextPartsEn: string[] = [];

  if (matchedReferenceLabel) {
    contextPartsEs.push(`en la vibra de ${matchedReferenceLabel}`);
    contextPartsEn.push(`in the spirit of ${matchedReferenceLabel}`);
  } else if (constraints.mood) {
    contextPartsEs.push(`para tu ánimo de ${moodLabel}`);
    contextPartsEn.push(`for your ${moodLabel} mood`);
  }
  if (constraints.company === "partner") {
    contextPartsEs.push("para ver en pareja");
    contextPartsEn.push("for date night");
  } else if (constraints.company === "friends") {
    contextPartsEs.push("para disfrutar con amigos");
    contextPartsEn.push("for a night with friends");
  } else if (constraints.company === "family") {
    contextPartsEs.push("para ver en familia");
    contextPartsEn.push("for family night");
  }
  if (constraints.maxRuntime) {
    contextPartsEs.push(`en menos de ${constraints.maxRuntime} minutos`);
    contextPartsEn.push(`under ${constraints.maxRuntime} minutes`);
  }
  if (constraints.providerId) {
    const provider = STREAMING_PROVIDERS.find((p) => p.id === constraints.providerId);
    if (provider) {
      contextPartsEs.push(`en ${provider.name}`);
      contextPartsEn.push(`on ${provider.name}`);
    }
  }

  const ctxEs = contextPartsEs.length > 0 ? ` ${contextPartsEs.join(", ")}` : "";
  const ctxEn = contextPartsEn.length > 0 ? ` ${contextPartsEn.join(", ")}` : "";

  const altMentionEs =
    alt1 && alt2
      ? ` También te dejé **${alt1.title}** y **${alt2.title}** como alternativas.`
      : alt1
        ? ` También te dejé **${alt1.title}** como alternativa.`
        : "";

  const altMentionEn =
    alt1 && alt2
      ? ` I also lined up **${alt1.title}** and **${alt2.title}** as alternatives.`
      : alt1
        ? ` I also lined up **${alt1.title}** as an alternative.`
        : "";

  let reply: string;
  let spoken: string;

  if (lang === "es") {
    const lead =
      intent === "another"
        ? `¡Sin problema! Aquí tienes otra gran opción${ctxEs}:`
        : intent === "refine"
          ? `Ajusté la búsqueda${ctxEs}. Mi recomendación #1 es:`
          : `¡Tengo la película ideal${ctxEs}! Te recomiendo:`;

    reply = `${lead} **${top.title}** (${top.releaseYear}, ⭐ ${top.rating.toFixed(1)}, ${top.matchScore ?? 92}% Match).${altMentionEs} ¿Quieres que ponga el tráiler, la guardo en tu lista, o preferirías afinar algo?`;
    spoken = `${lead.replace(/:$/, "")} ${top.title}, del ${top.releaseYear}, con ${top.rating.toFixed(1)} de puntaje.${alt1 ? ` También tienes ${alt1.title}.` : ""} ¿Pongo el tráiler, la guardo en tu lista o buscamos otra?`;
  } else {
    const lead =
      intent === "another"
        ? `No problem! Here's another great pick${ctxEn}:`
        : intent === "refine"
          ? `Updated the search${ctxEn}. My top pick is:`
          : `I found a great match${ctxEn}! Check out:`;

    reply = `${lead} **${top.title}** (${top.releaseYear}, ⭐ ${top.rating.toFixed(1)}, ${top.matchScore ?? 92}% Match).${altMentionEn} Want me to play the trailer, save it to your list, or tweak the vibe?`;
    spoken = `${lead.replace(/:$/, "")} ${top.title}, from ${top.releaseYear}, rated ${top.rating.toFixed(1)}.${alt1 ? ` I also have ${alt1.title}.` : ""} Should I play the trailer, save it, or try another?`;
  }

  // Dynamic contextual follow-up chips
  const suggestedReplies: string[] =
    lang === "es"
      ? [
          "Pon el tráiler",
          "Guárdala en mi lista",
          "Otra opción, ya la vi",
          constraints.maxRuntime ? "Algo más intenso" : "Que dure menos de 2 horas",
        ]
      : [
          "Play the trailer",
          "Save to my list",
          "Another option, seen it",
          constraints.maxRuntime ? "Something more intense" : "Under 2 hours please",
        ];

  return {
    reply,
    spokenText: sanitizeForSpeech(spoken),
    suggestedReplies,
  };
}
