import assert from "node:assert/strict";
import type { CatalogItem, VoiceAgentProfileContext } from "../types";
import {
  buildConciergeDialogue,
  buildConstraintChips,
  buildInitialGreeting,
  createInitialConstraints,
  eraToDateRange,
  mapMovieGenreToTvGenre,
  parseVoiceTurn,
  removeConstraintChip,
  sanitizeConstraints,
  sanitizeForSpeech,
  scoreVoiceCandidate,
} from "../voice-agent";

const samplePicks: CatalogItem[] = [
  {
    id: 27205,
    mediaType: "movie",
    title: "Inception",
    originalTitle: "Inception",
    overview: "A thief enters dreams to plant an idea.",
    posterUrl: "https://image.tmdb.org/t/p/w500/inception.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/inception.jpg",
    releaseDate: "2010-07-16",
    releaseYear: "2010",
    rating: 8.4,
    voteCount: 35000,
    genreIds: [878, 28, 53],
    originalLanguage: "en",
    matchScore: 95,
  },
  {
    id: 157336,
    mediaType: "movie",
    title: "Interstellar",
    originalTitle: "Interstellar",
    overview: "Explorers travel through a wormhole in space.",
    posterUrl: "https://image.tmdb.org/t/p/w500/interstellar.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/interstellar.jpg",
    releaseDate: "2014-11-05",
    releaseYear: "2014",
    rating: 8.5,
    voteCount: 34000,
    genreIds: [878, 18, 12],
    originalLanguage: "en",
    matchScore: 93,
  },
  {
    id: 496243,
    mediaType: "movie",
    title: "Parasite",
    originalTitle: "Gisaengchung",
    overview: "A poor family infiltrates a wealthy household.",
    posterUrl: "https://image.tmdb.org/t/p/w500/parasite.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/parasite.jpg",
    releaseDate: "2019-05-30",
    releaseYear: "2019",
    rating: 8.5,
    voteCount: 18000,
    genreIds: [35, 53, 18],
    originalLanguage: "ko",
    matchScore: 92,
  },
];

const sampleProfile: VoiceAgentProfileContext = {
  displayName: "Santiago",
  mood: "mindbender",
  traits: ["slow_burn", "masterpieces"],
  favoriteTitles: [
    {
      id: 27205,
      mediaType: "movie",
      title: "Inception",
      posterUrl: "https://image.tmdb.org/t/p/w500/inception.jpg",
      releaseYear: "2010",
      rating: 8.4,
      genreIds: [878, 28, 53],
    },
  ],
  watchedKeys: [],
};

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    throw err;
  }
}

console.log("Running Sigma Voice Agent unit tests...");

test("parseVoiceTurn: handles empty/whitespace and pure greetings with clarify intent", () => {
  const init = createInitialConstraints(null);
  const empty = parseVoiceTurn("   ", init, [], "es");
  assert.equal(empty.intent, "clarify");

  const greetEs = parseVoiceTurn("Hola, no sé qué ver hoy", init, [], "es");
  assert.equal(greetEs.intent, "clarify");

  const greetEn = parseVoiceTurn("Hey, help me pick", init, [], "en");
  assert.equal(greetEn.intent, "clarify");
});

test("parseVoiceTurn: detects emotional moods, company, runtime, and streaming providers in Spanish", () => {
  const init = createInitialConstraints(null);
  const turn = parseVoiceTurn(
    "Tuve un día pesado y estoy cansado, quiero algo para reír con mi pareja en Netflix en menos de 95 minutos",
    init,
    [],
    "es"
  );
  assert.equal(turn.intent, "recommend");
  assert.equal(turn.detectedMood, "comfort");
  assert.equal(turn.constraints.mood, "comfort");
  assert.equal(turn.constraints.company, "partner");
  assert.equal(turn.constraints.providerId, 8);
  assert.equal(turn.constraints.maxRuntime, 95);
  assert.ok(turn.constraints.genreIds.includes(35));
});

test("parseVoiceTurn: multi-turn refinement preserves prior filters and handles genre negation", () => {
  const init = createInitialConstraints(null);
  const t1 = parseVoiceTurn("Quiero un thriller oscuro en Max", init, [], "es");
  assert.equal(t1.constraints.mood, "dark");
  assert.equal(t1.constraints.providerId, 1899);
  assert.ok(t1.constraints.genreIds.includes(53));

  const t2 = parseVoiceTurn(
    "Mejor algo coreano pero sin terror y menos de 2 horas",
    t1.constraints,
    samplePicks,
    "es"
  );
  assert.equal(t2.intent, "refine");
  assert.equal(t2.constraints.providerId, 1899); // preserved
  assert.equal(t2.constraints.originalLanguage, "ko");
  assert.equal(t2.constraints.maxRuntime, 120);
  assert.ok(t2.constraints.excludeGenreIds.includes(27));
  assert.ok(!t2.constraints.genreIds.includes(27));
});

test("parseVoiceTurn: extracts reference titles and directors/actors accurately while stripping trailing modifiers", () => {
  const init = createInitialConstraints(null);
  const byTitle = parseVoiceTurn(
    "Algo parecido a Interstellar pero más corta en Netflix",
    init,
    [],
    "es"
  );
  assert.equal(byTitle.constraints.referenceKind, "title");
  assert.equal(byTitle.constraints.referenceQuery, "Interstellar");
  assert.equal(byTitle.constraints.maxRuntime, 105);
  assert.equal(byTitle.constraints.providerId, 8);

  const byPerson = parseVoiceTurn(
    "Una película dirigida por Christopher Nolan",
    init,
    [],
    "es"
  );
  assert.equal(byPerson.constraints.referenceKind, "person");
  assert.equal(byPerson.constraints.referenceQuery, "Christopher Nolan");

  const enTitle = parseVoiceTurn(
    "Something like Arrival under 2 hours",
    init,
    [],
    "en"
  );
  assert.equal(enTitle.constraints.referenceKind, "title");
  assert.equal(enTitle.constraints.referenceQuery, "Arrival");
  assert.equal(enTitle.constraints.maxRuntime, 120);
});

test("parseVoiceTurn: executes voice actions on currentPicks by ordinal, title, and implicit reference", () => {
  const init = createInitialConstraints("mindbender");

  const trailerSecond = parseVoiceTurn("Pon el tráiler de la segunda", init, samplePicks, "es");
  assert.equal(trailerSecond.intent, "play_trailer");
  assert.equal(trailerSecond.action.type, "play_trailer");
  if (trailerSecond.action.type === "play_trailer") {
    assert.equal(trailerSecond.action.item.title, "Interstellar");
  }

  const saveFirst = parseVoiceTurn("Guárdala en mi lista", init, samplePicks, "es");
  assert.equal(saveFirst.intent, "save_watchlist");
  assert.equal(saveFirst.action.type, "save_watchlist");
  if (saveFirst.action.type === "save_watchlist") {
    assert.equal(saveFirst.action.item.title, "Inception");
  }

  const detailByTitle = parseVoiceTurn("Cuéntame más de Parasite", init, samplePicks, "es");
  assert.equal(detailByTitle.intent, "open_detail");
  assert.equal(detailByTitle.action.type, "open_detail");
  if (detailByTitle.action.type === "open_detail") {
    assert.equal(detailByTitle.action.item.title, "Parasite");
  }

  const another = parseVoiceTurn("Ya la vi, dame otra opción", init, samplePicks, "es");
  assert.equal(another.intent, "another");
  assert.ok(another.constraints.excludeKeys.includes("movie-27205"));
  assert.ok(another.constraints.excludeKeys.includes("movie-157336"));
  assert.ok(another.constraints.excludeKeys.includes("movie-496243"));
});

test("parseVoiceTurn: reset command clears all accumulated constraints", () => {
  const dirty = sanitizeConstraints({
    mood: "dark",
    providerId: 8,
    maxRuntime: 95,
    genreIds: [27, 53],
    excludeKeys: ["movie-27205"],
    referenceQuery: "Se7en",
  });
  const reset = parseVoiceTurn("Empezar de nuevo por favor", dirty, samplePicks, "es");
  assert.equal(reset.intent, "reset");
  assert.equal(reset.constraints.mood, null);
  assert.equal(reset.constraints.providerId, null);
  assert.equal(reset.constraints.maxRuntime, null);
  assert.equal(reset.constraints.genreIds.length, 0);
  assert.equal(reset.constraints.excludeKeys.length, 0);
});

test("sanitizeForSpeech: strips emojis, markdown, and URLs cleanly while keeping Spanish accents", () => {
  const raw = "¡Mira **Interstellar** (2014) ⭐ 8.5 · https://imdb.com/title/tt0816692 — ¡acción épica! 🔥";
  const spoken = sanitizeForSpeech(raw);
  assert.ok(!spoken.includes("**"));
  assert.ok(!spoken.includes("⭐"));
  assert.ok(!spoken.includes("🔥"));
  assert.ok(!spoken.includes("https://"));
  assert.ok(spoken.includes("Interstellar"));
  assert.ok(spoken.includes("acción épica"));
});

test("buildConstraintChips & removeConstraintChip: round-trip filter chip management", () => {
  const c = sanitizeConstraints({
    mood: "comfort",
    mediaType: "movie",
    genreIds: [35],
    excludeGenreIds: [27],
    maxRuntime: 100,
    providerId: 8,
    company: "family",
  });
  const chips = buildConstraintChips(c, "es");
  assert.ok(chips.some((ch) => ch.key === "mood"));
  assert.ok(chips.some((ch) => ch.key === "providerId" && ch.label.includes("Netflix")));
  assert.ok(chips.some((ch) => ch.key === "excludeGenre" && ch.label.includes("Terror")));

  const providerChip = chips.find((ch) => ch.key === "providerId")!;
  const afterRemove = removeConstraintChip(c, providerChip);
  assert.equal(afterRemove.providerId, null);
  assert.equal(afterRemove.mood, "comfort");
});

test("scoreVoiceCandidate: boosts matching language/genres and penalizes excluded genres", () => {
  const constraints = sanitizeConstraints({
    mood: "mindbender",
    originalLanguage: "ko",
    genreIds: [53],
    excludeGenreIds: [28],
  });
  const parasiteScore = scoreVoiceCandidate(samplePicks[2], constraints, sampleProfile, false);
  const inceptionScore = scoreVoiceCandidate(samplePicks[0], constraints, sampleProfile, false);
  assert.ok(parasiteScore > inceptionScore, `Expected Parasite (${parasiteScore}) > Inception (${inceptionScore})`);
  assert.ok(parasiteScore >= 72 && parasiteScore <= 99);
});

test("sanitizeConstraints: rejects invalid moods, runtime bounds, languages, and keys", () => {
  const bad = sanitizeConstraints({
    mood: "invalid_mood" as never,
    maxRuntime: 9999,
    minRuntime: 5,
    originalLanguage: "spanish-invalid",
    providerId: 999999,
    minRating: 12,
    excludeKeys: ["movie-123", "bad-key", "tv-456"],
  });
  assert.equal(bad.mood, null);
  assert.equal(bad.maxRuntime, null);
  assert.equal(bad.minRuntime, null);
  assert.equal(bad.originalLanguage, null);
  assert.equal(bad.providerId, null);
  assert.equal(bad.minRating, null);
  assert.deepEqual(bad.excludeKeys, ["movie-123", "tv-456"]);
});

test("helpers: eraToDateRange, mapMovieGenreToTvGenre, buildInitialGreeting, and buildConciergeDialogue", () => {
  assert.equal(eraToDateRange("90s").dateGte, "1990-01-01");
  assert.equal(eraToDateRange("90s").dateLte, "1999-12-31");
  assert.equal(mapMovieGenreToTvGenre(28), 10759);
  assert.equal(mapMovieGenreToTvGenre(878), 10765);

  const greet = buildInitialGreeting(sampleProfile, "es");
  assert.ok(greet.reply.includes("Santiago"));
  assert.ok(greet.reply.includes("Inception"));
  assert.equal(greet.suggestedReplies.length, 4);

  const parsed = parseVoiceTurn("Sorpréndeme", createInitialConstraints(null), [], "es");
  const dialogue = buildConciergeDialogue({
    parsed,
    picks: samplePicks,
    profile: sampleProfile,
    matchedReferenceLabel: null,
    lang: "es",
  });
  assert.ok(dialogue.reply.includes("Inception"));
  assert.ok(!dialogue.spokenText.includes("**"));
  assert.equal(dialogue.suggestedReplies.length, 4);
});

test("parseVoiceTurn: negated genres/moods/anime do not trigger positive mood, genre, or ja language", () => {
  const init = createInitialConstraints(null);

  const noHorrorOrThriller = parseVoiceTurn(
    "Quiero algo bueno sin terror ni suspenso",
    init,
    [],
    "es"
  );
  assert.equal(noHorrorOrThriller.constraints.mood, null);
  assert.ok(noHorrorOrThriller.constraints.excludeGenreIds.includes(27));
  assert.ok(noHorrorOrThriller.constraints.excludeGenreIds.includes(53));
  assert.ok(!noHorrorOrThriller.constraints.genreIds.includes(27));
  assert.ok(!noHorrorOrThriller.constraints.genreIds.includes(53));

  const noWantHorror = parseVoiceTurn("No quiero terror, dame drama", init, [], "es");
  assert.equal(noWantHorror.constraints.mood, null);
  assert.ok(noWantHorror.constraints.excludeGenreIds.includes(27));
  assert.ok(noWantHorror.constraints.genreIds.includes(18));
  assert.ok(!noWantHorror.constraints.genreIds.includes(27));

  const noAnime = parseVoiceTurn("Ciencia ficción sin anime", init, [], "es");
  assert.ok(noAnime.constraints.excludeGenreIds.includes(16));
  assert.ok(!noAnime.constraints.genreIds.includes(16));
  assert.ok(noAnime.constraints.genreIds.includes(878));
  assert.equal(noAnime.constraints.originalLanguage, null);

  const noHorrorOrComedyEn = parseVoiceTurn(
    "I don't want horror or comedy, give me sci-fi",
    init,
    [],
    "en"
  );
  assert.ok(noHorrorOrComedyEn.constraints.excludeGenreIds.includes(27));
  assert.ok(noHorrorOrComedyEn.constraints.excludeGenreIds.includes(35));
  assert.ok(noHorrorOrComedyEn.constraints.genreIds.includes(878));
});

test("parseVoiceTurn: avoids false positives on English 'show'/'like', Spanish 'solo', 'Mad Max', and negated providers/runtime", () => {
  const init = createInitialConstraints(null);

  const showMeMovie = parseVoiceTurn("Show me a great action movie", init, [], "en");
  assert.equal(showMeMovie.constraints.mediaType, "movie");
  assert.ok(showMeMovie.constraints.genreIds.includes(28));

  const wouldLikeComedy = parseVoiceTurn("I would like a comedy", init, [], "en");
  assert.equal(wouldLikeComedy.constraints.referenceQuery, null);
  assert.ok(wouldLikeComedy.constraints.genreIds.includes(35));

  const madMax = parseVoiceTurn("Algo parecido a Mad Max", init, [], "es");
  assert.equal(madMax.constraints.referenceQuery, "Mad Max");
  assert.equal(madMax.constraints.providerId, null);

  const soloTime = parseVoiceTurn("Solo tengo 90 minutos", init, [], "es");
  assert.equal(soloTime.constraints.company, null);
  assert.equal(soloTime.constraints.maxRuntime, 90);

  const notLong = parseVoiceTurn("Quiero un thriller que no sea larga", init, [], "es");
  assert.equal(notLong.constraints.maxRuntime, 105);
  assert.equal(notLong.constraints.minRuntime, null);

  const noNetflix = parseVoiceTurn("No tengo Netflix, dame algo de acción", init, [], "es");
  assert.equal(noNetflix.constraints.providerId, null);

  const clearNetflix = parseVoiceTurn(
    "No tengo Netflix",
    sanitizeConstraints({ providerId: 8, mood: "adrenaline" }),
    samplePicks,
    "es"
  );
  assert.equal(clearNetflix.constraints.providerId, null);

  const notSlow = parseVoiceTurn("Un drama que no sea lenta", init, [], "es");
  assert.equal(notSlow.constraints.pacing, "fast");
});

test("parseVoiceTurn: captures natural Spanish & English person/title references and English language switching", () => {
  const init = createInitialConstraints(null);

  const nolan = parseVoiceTurn("Quiero películas de Christopher Nolan", init, [], "es");
  assert.equal(nolan.constraints.referenceKind, "person");
  assert.equal(nolan.constraints.referenceQuery, "Christopher Nolan");

  const dicaprio = parseVoiceTurn("Una película con Leonardo DiCaprio", init, [], "es");
  assert.equal(dicaprio.constraints.referenceKind, "person");
  assert.equal(dicaprio.constraints.referenceQuery, "Leonardo DiCaprio");

  const comoInterstellar = parseVoiceTurn("Algo como Interstellar", init, [], "es");
  assert.equal(comoInterstellar.constraints.referenceKind, "title");
  assert.equal(comoInterstellar.constraints.referenceQuery, "Interstellar");

  const switchToEn = parseVoiceTurn(
    "Mejor en inglés",
    sanitizeConstraints({ originalLanguage: "ko" }),
    samplePicks,
    "es"
  );
  assert.equal(switchToEn.constraints.originalLanguage, "en");
  const chips = buildConstraintChips(switchToEn.constraints, "es");
  assert.ok(chips.some((ch) => ch.key === "originalLanguage" && ch.label.includes("Inglés")));
});

test("parseVoiceTurn: time phrase 'esta noche' does not falsely trigger select_title and pacing chip builds cleanly", () => {
  const init = createInitialConstraints("comfort");
  const estaNoche = parseVoiceTurn("Esta noche no sé qué ver", init, samplePicks, "es");
  assert.notEqual(estaNoche.intent, "select_title");
  assert.equal(estaNoche.action.type, "none");

  const fastTurn = parseVoiceTurn("Algo con ritmo rápido", init, [], "es");
  assert.equal(fastTurn.constraints.pacing, "fast");
  const chips = buildConstraintChips(fastTurn.constraints, "es");
  assert.ok(chips.some((ch) => ch.key === "pacing" && ch.label.includes("Ritmo rápido")));
});

test("parseVoiceTurn: conversational pivot replaces prior genres and isolates reference before trailing negation", () => {
  const init = createInitialConstraints(null);
  const t1 = parseVoiceTurn(
    "Estoy estresado y quiero una comedia ligera de menos de 2 horas",
    init,
    [],
    "es"
  );
  assert.equal(t1.constraints.mood, "comfort");
  assert.deepEqual(t1.constraints.genreIds, [35]);
  assert.equal(t1.constraints.maxRuntime, 120);

  // Exact Turn 2 pivot with contextual "como <Title>, sin ..."
  const t2 = parseVoiceTurn(
    "Mejor algo de ciencia ficción como Interstellar, sin terror",
    t1.constraints,
    samplePicks,
    "es"
  );
  assert.equal(t2.intent, "refine");
  assert.equal(t2.constraints.mood, "mindbender");
  assert.deepEqual(t2.constraints.genreIds, [878]);
  assert.ok(!t2.constraints.genreIds.includes(35));
  assert.ok(t2.constraints.excludeGenreIds.includes(27));
  assert.equal(t2.constraints.referenceKind, "title");
  assert.equal(t2.constraints.referenceQuery, "Interstellar");
  assert.equal(t2.constraints.maxRuntime, 120);

  // Pivot without comma before trailing negation
  const t2NoComma = parseVoiceTurn(
    "En cambio algo de ciencia ficción como Interstellar sin terror",
    t1.constraints,
    samplePicks,
    "es"
  );
  assert.deepEqual(t2NoComma.constraints.genreIds, [878]);
  assert.equal(t2NoComma.constraints.referenceQuery, "Interstellar");
  assert.ok(t2NoComma.constraints.excludeGenreIds.includes(27));

  // "cambia a" pivot to new genre clears stale reference & prior genres
  const t3 = parseVoiceTurn("Cambia a documental", t2.constraints, samplePicks, "es");
  assert.deepEqual(t3.constraints.genreIds, [99]);
  assert.equal(t3.constraints.referenceQuery, null);
  assert.equal(t3.constraints.mood, null);

  // English pivots ("instead", "actually") with trailing ", without ..."
  const enPivot = parseVoiceTurn(
    "Instead give me sci-fi like Interstellar, without horror",
    t1.constraints,
    samplePicks,
    "en"
  );
  assert.deepEqual(enPivot.constraints.genreIds, [878]);
  assert.equal(enPivot.constraints.referenceQuery, "Interstellar");
  assert.ok(enPivot.constraints.excludeGenreIds.includes(27));

  const enActually = parseVoiceTurn(
    "Actually something like Arrival without horror",
    t1.constraints,
    samplePicks,
    "en"
  );
  assert.deepEqual(enActually.constraints.genreIds, []);
  assert.equal(enActually.constraints.mood, null);
  assert.equal(enActually.constraints.referenceQuery, "Arrival");
  assert.ok(enActually.constraints.excludeGenreIds.includes(27));

  // Pivoting to a previously excluded genre removes it from excludeGenreIds
  const flipExclusion = parseVoiceTurn(
    "Mejor algo de terror",
    t2.constraints,
    samplePicks,
    "es"
  );
  assert.deepEqual(flipExclusion.constraints.genreIds, [27]);
  assert.ok(!flipExclusion.constraints.excludeGenreIds.includes(27));
});

test("parseVoiceTurn: contextual 'como'/'like' and superlative 'la mejor' avoid false positives", () => {
  const init = createInitialConstraints(null);

  const superlative = parseVoiceTurn(
    "Dame la mejor película de acción",
    sanitizeConstraints({ genreIds: [35] }),
    samplePicks,
    "es"
  );
  assert.ok(superlative.constraints.genreIds.includes(28));
  assert.ok(superlative.constraints.genreIds.includes(35)); // Not a pivot, additive

  assert.equal(parseVoiceTurn("¿Cómo estás?", init, [], "es").constraints.referenceQuery, null);
  assert.equal(parseVoiceTurn("No sé como qué ver", init, [], "es").constraints.referenceQuery, null);
  assert.equal(
    parseVoiceTurn("Quiero algo como para reír", init, [], "es").constraints.referenceQuery,
    null
  );
  assert.equal(
    parseVoiceTurn("Quiero algo como de acción", init, [], "es").constraints.referenceQuery,
    null
  );
  assert.equal(
    parseVoiceTurn("I'd like a comedy without horror", init, [], "en").constraints.referenceQuery,
    null
  );
  assert.equal(
    parseVoiceTurn("I like action movies", init, [], "en").constraints.referenceQuery,
    null
  );
});

test("scoreVoiceCandidate: penalizes empty-overview unlocalized obscure titles unless anime/international requested", () => {
  const localizedScifi: CatalogItem = {
    id: 329865,
    mediaType: "movie",
    title: "La llegada",
    originalTitle: "Arrival",
    overview: "Una lingüista intenta descifrar el idioma de naves extraterrestres.",
    posterUrl: "https://image.tmdb.org/t/p/w500/arrival.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/arrival.jpg",
    releaseDate: "2016-11-10",
    releaseYear: "2016",
    rating: 7.6,
    voteCount: 17500,
    genreIds: [878, 18, 9648],
    originalLanguage: "en",
  };
  const obscureUnlocalizedAnime: CatalogItem = {
    id: 999001,
    mediaType: "movie",
    title: "劇場版 銀魂 新訳紅桜篇",
    originalTitle: "劇場版 銀魂 新訳紅桜篇",
    overview: "",
    posterUrl: "https://image.tmdb.org/t/p/w500/gintama.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/gintama.jpg",
    releaseDate: "2010-04-24",
    releaseYear: "2010",
    rating: 8.1,
    voteCount: 180,
    genreIds: [878, 35, 16],
    originalLanguage: "ja",
  };

  const scifiConstraints = sanitizeConstraints({ mood: "mindbender", genreIds: [878] });
  const localizedScore = scoreVoiceCandidate(localizedScifi, scifiConstraints, sampleProfile, false);
  const obscureScore = scoreVoiceCandidate(
    obscureUnlocalizedAnime,
    scifiConstraints,
    sampleProfile,
    false
  );
  assert.ok(
    localizedScore > obscureScore,
    `Expected localized Arrival (${localizedScore}) > unlocalized obscure anime (${obscureScore})`
  );

  // When user explicitly asks for anime, non-Latin title & low-vote penalty should not suppress it
  const animeConstraints = sanitizeConstraints({
    mood: "fantasy",
    genreIds: [16],
    originalLanguage: "ja",
  });
  const animeScoreWhenAsked = scoreVoiceCandidate(
    obscureUnlocalizedAnime,
    animeConstraints,
    sampleProfile,
    false
  );
  assert.ok(
    animeScoreWhenAsked > obscureScore,
    `Expected anime score when explicitly requested (${animeScoreWhenAsked}) > unrequested (${obscureScore})`
  );
});

console.log(`All ${passed} Voice Agent tests passed!`);
