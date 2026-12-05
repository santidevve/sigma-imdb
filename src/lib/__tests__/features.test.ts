import assert from "node:assert/strict";
import {
  generateFriendQuizQuestions,
  getFriendQuizTier,
} from "../friend-quiz";
import {
  checkDueReleaseReminders,
  normalizeReleaseDate,
} from "../notifications";
import { isAllowedWebPushEndpoint } from "../server-push";
import { computeYearInCinemaStats } from "../stats";
import type { ReleaseReminder, UserProfile } from "../types";

function makeBaseProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    displayName: "Santiago",
    mood: "mindbender",
    traits: ["slow_burn", "masterpieces"],
    favoriteTitles: [
      {
        id: 27205,
        mediaType: "movie",
        title: "Inception",
        posterUrl: "/api/artwork?type=movie&id=27205&variant=poster&lang=es",
        releaseYear: "2010",
        rating: 8.8,
        genreIds: [878, 28, 53],
      },
      {
        id: 157336,
        mediaType: "movie",
        title: "Interstellar",
        posterUrl: "/api/artwork?type=movie&id=157336&variant=poster&lang=es",
        releaseYear: "2014",
        rating: 8.7,
        genreIds: [878, 18, 12],
      },
    ],
    watchlist: [],
    recentTrailers: [],
    watchedHistory: [],
    releaseReminders: [],
    notificationsEnabled: false,
    onboardingCompleted: true,
    lang: "es",
    kidsMode: false,
    updatedAt: Date.now(),
    ...overrides,
  };
}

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

console.log("Running SigmaIMDb Stats, Friend Quiz & Notifications unit tests...");

test("computeYearInCinemaStats: empty watchedHistory falls back to preview mode with deduped favorites + recentTrailers", () => {
  const profile = makeBaseProfile({
    recentTrailers: [
      {
        id: 27205, // duplicate of favorite
        mediaType: "movie",
        title: "Inception",
        overview: "",
        posterUrl: "",
        backdropUrl: "",
        releaseDate: "2010-07-16",
        releaseYear: "2010",
        rating: 8.8,
        voteCount: 1000,
        genreIds: [878],
        originalLanguage: "en",
      },
      {
        id: 1396,
        mediaType: "tv",
        title: "Breaking Bad",
        overview: "",
        posterUrl: "",
        backdropUrl: "",
        releaseDate: "2008-01-20",
        releaseYear: "2008",
        rating: 9.5,
        voteCount: 5000,
        genreIds: [18, 80],
        originalLanguage: "en",
        runtime: 50,
      },
    ],
  });

  const stats = computeYearInCinemaStats(profile, "es", new Date("2026-06-15T12:00:00Z"));
  assert.equal(stats.isPreview, true);
  assert.equal(stats.totalTitles, 3);
  assert.equal(stats.moviesCount, 2);
  assert.equal(stats.tvCount, 1);
  assert.equal(stats.totalMinutes, 120 + 120 + 50);
  assert.equal(stats.totalHours, 4.8);
  assert.equal(stats.topGenres[0]?.count, 2);
  assert.ok(stats.topGenres.some((g) => g.name === "Ciencia Ficción" && g.count === 2));
  assert.ok(stats.topGenres.some((g) => g.name === "Drama" && g.count === 2));
  assert.equal(stats.maxMonthCount, 0);
});

test("computeYearInCinemaStats: real watchedHistory calculates hours, personal rating, directors, genres & current-year monthly bars", () => {
  const profile = makeBaseProfile({
    watchedHistory: [
      {
        id: 1,
        mediaType: "movie",
        title: "Oppenheimer",
        posterUrl: "",
        releaseYear: "2023",
        rating: 8.3,
        userRating: 10,
        runtime: 180,
        director: "Christopher Nolan",
        genreIds: [18, 36],
        watchedAt: Date.parse("2026-02-10T18:00:00Z"),
      },
      {
        id: 2,
        mediaType: "movie",
        title: "Dunkirk",
        posterUrl: "",
        releaseYear: "2017",
        rating: 7.8,
        userRating: 8,
        runtime: 106,
        director: "Christopher Nolan",
        genreIds: [18, 28],
        watchedAt: Date.parse("2026-02-20T18:00:00Z"),
      },
      {
        id: 3,
        mediaType: "tv",
        title: "Severance",
        posterUrl: "",
        releaseYear: "2022",
        rating: 8.7,
        runtime: 0, // should fall back to 48 min for TV
        director: "   ", // whitespace director ignored
        genreIds: [18, 9648],
        watchedAt: Date.parse("2025-11-05T18:00:00Z"), // prior year: excluded from 2026 monthly chart
      },
    ],
  });

  const stats = computeYearInCinemaStats(profile, "en", new Date("2026-06-15T12:00:00Z"));
  assert.equal(stats.isPreview, false);
  assert.equal(stats.totalTitles, 3);
  assert.equal(stats.moviesCount, 2);
  assert.equal(stats.tvCount, 1);
  assert.equal(stats.totalMinutes, 180 + 106 + 48);
  assert.equal(stats.totalHours, 5.6);
  assert.equal(stats.ratedByUserCount, 2);
  // (10 + 8 + 8.7) / 3 = 8.9
  assert.equal(stats.averageRating, 8.9);
  assert.equal(stats.topGenres[0]?.name, "Drama");
  assert.equal(stats.topGenres[0]?.count, 3);
  assert.equal(stats.topDirectors.length, 1);
  assert.equal(stats.topDirectors[0]?.name, "Christopher Nolan");
  assert.equal(stats.topDirectors[0]?.count, 2);
  // February (index 1) has 2 titles in 2026; November 2025 ignored
  assert.equal(stats.monthlyActivity[1]?.count, 2);
  assert.equal(stats.monthlyActivity[10]?.count, 0);
  assert.equal(stats.maxMonthCount, 2);
});

test("generateFriendQuizQuestions: produces 5 valid questions with accurate correctIndex and no duplicate options", () => {
  const profile = makeBaseProfile();
  const questions = generateFriendQuizQuestions(profile, "Santiago", "es", () => 0.42);
  assert.equal(questions.length, 5);

  for (const q of questions) {
    assert.ok(q.prompt.includes("Santiago"));
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
    const labels = new Set(q.options.map((o) => o.label));
    assert.equal(labels.size, 4, `Duplicate options found in question ${q.id}`);
  }

  // Favorite question must contain user's favorite as correct option
  const favQ = questions.find((q) => q.id === "q-favorite-1");
  assert.ok(favQ);
  assert.equal(favQ.options[favQ.correctIndex]?.label, "Inception");
});

test("generateFriendQuizQuestions: handles edge case of 0 favorites and 0 traits gracefully", () => {
  const emptyProfile = makeBaseProfile({
    favoriteTitles: [],
    traits: [],
    watchedHistory: [],
  });
  const questions = generateFriendQuizQuestions(emptyProfile, "", "en", () => 0.17);
  assert.equal(questions.length, 5);
  for (const q of questions) {
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
  }
});

test("getFriendQuizTier: boundary percentages return expected tiers", () => {
  assert.equal(getFriendQuizTier(100).emoji, "🏆");
  assert.equal(getFriendQuizTier(80).emoji, "🏆");
  assert.equal(getFriendQuizTier(79).emoji, "🍿");
  assert.equal(getFriendQuizTier(60).emoji, "🍿");
  assert.equal(getFriendQuizTier(59).emoji, "🎬");
  assert.equal(getFriendQuizTier(0).emoji, "🎬");
});

test("checkDueReleaseReminders: filters past/today/next-24h unnotified reminders and ignores future/notified/invalid", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  const reminders: ReleaseReminder[] = [
    {
      id: 1,
      mediaType: "movie",
      title: "Past Movie",
      posterUrl: "",
      releaseDate: "2026-06-01",
      notified: false,
      createdAt: 1,
    },
    {
      id: 2,
      mediaType: "movie",
      title: "Today Movie",
      posterUrl: "",
      releaseDate: "2026-06-15",
      notified: false,
      createdAt: 2,
    },
    {
      id: 3,
      mediaType: "tv",
      title: "Tomorrow Show (within 24h)",
      posterUrl: "",
      releaseDate: "2026-06-16",
      notified: false,
      createdAt: 3,
    },
    {
      id: 4,
      mediaType: "movie",
      title: "Future Movie",
      posterUrl: "",
      releaseDate: "2026-06-25",
      notified: false,
      createdAt: 4,
    },
    {
      id: 5,
      mediaType: "movie",
      title: "Already Notified",
      posterUrl: "",
      releaseDate: "2026-05-01",
      notified: true,
      createdAt: 5,
    },
    {
      id: 6,
      mediaType: "movie",
      title: "Malformed Date",
      posterUrl: "",
      releaseDate: "TBD",
      notified: false,
      createdAt: 6,
    },
  ];

  const due = checkDueReleaseReminders(reminders, now);
  assert.deepEqual(
    due.map((r) => r.id),
    [1, 2, 3]
  );
  assert.equal(normalizeReleaseDate("2026-12-25"), "2026-12-25");
  assert.match(normalizeReleaseDate(""), /^\d{4}-\d{2}-\d{2}$/);
});

test("generateFriendQuizQuestions: single trait 'new_releases' with 0 favorites produces distinct q-trait and q-trait-2 answers", () => {
  const profile = makeBaseProfile({
    favoriteTitles: [],
    watchedHistory: [],
    traits: ["new_releases"],
  });
  const questions = generateFriendQuizQuestions(profile, "Ana", "es", () => 0.25);
  assert.equal(questions.length, 5);
  const t1 = questions.find((q) => q.id === "q-trait");
  const t2 = questions.find((q) => q.id === "q-trait-2");
  assert.ok(t1 && t2);
  assert.notEqual(
    t1.options[t1.correctIndex]?.label,
    t2.options[t2.correctIndex]?.label,
    "Fallback second trait question must not duplicate first trait answer"
  );
});

test("isAllowedWebPushEndpoint: accepts valid HTTPS push endpoints and rejects SSRF targets", () => {
  assert.equal(
    isAllowedWebPushEndpoint("https://fcm.googleapis.com/fcm/send/abc123"),
    true
  );
  assert.equal(
    isAllowedWebPushEndpoint("https://web.push.apple.com/Q123456"),
    true
  );
  assert.equal(
    isAllowedWebPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/xyz"),
    true
  );
  assert.equal(isAllowedWebPushEndpoint("http://fcm.googleapis.com/fcm/send/abc"), false);
  assert.equal(isAllowedWebPushEndpoint("https://localhost/hook"), false);
  assert.equal(isAllowedWebPushEndpoint("https://127.0.0.1/hook"), false);
  assert.equal(isAllowedWebPushEndpoint("https://169.254.169.254/latest/meta-data"), false);
  assert.equal(isAllowedWebPushEndpoint("https://internal.local/push"), false);
  assert.equal(isAllowedWebPushEndpoint("https://example.com:8443/hook"), false);
  assert.equal(isAllowedWebPushEndpoint("not-a-url"), false);
});

console.log(`All ${passed} tests passed!`);
