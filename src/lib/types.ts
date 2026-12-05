export type MediaType = "movie" | "tv";
export type LanguageCode = "es" | "en";
export type NavTab = "home" | "foryou" | "match" | "movie" | "tv" | "watchlist";

export type MoodId =
  | "adrenaline"
  | "mindbender"
  | "comfort"
  | "emotional"
  | "dark"
  | "fantasy";

export type PersonalityTraitId =
  | "fast_paced"
  | "slow_burn"
  | "classics"
  | "new_releases"
  | "international"
  | "blockbusters"
  | "binge_series"
  | "masterpieces";

export type SortOption =
  | "popularity.desc"
  | "vote_average.desc"
  | "primary_release_date.desc"
  | "primary_release_date.asc"
  | "title.asc";

export interface Genre {
  id: number;
  name: string;
}

export interface StreamingProvider {
  id: number;
  name: string;
  shortName: string;
  accent: string;
  bg: string;
  logoUrl?: string;
}

export interface CatalogItem {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle?: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  releaseDate: string;
  releaseYear: string;
  rating: number;
  voteCount: number;
  genreIds: number[];
  originalLanguage: string;
  runtime?: number;
  adult?: boolean;
  isKidFriendly?: boolean;
  imdbId?: string | null;
  providerIds?: number[];
  popularity?: number;
  matchScore?: number;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profileUrl: string | null;
}

export interface WatchProviderOption {
  id: number;
  name: string;
  logoUrl?: string;
}

export interface VideoItem {
  id: string;
  key: string;
  name: string;
  type: string;
  official: boolean;
  language: string;
}

export interface TitleDetail extends CatalogItem {
  tagline: string;
  status: string;
  genres: Genre[];
  cast: CastMember[];
  director?: string;
  seasons?: number;
  episodes?: number;
  trailerKey: string | null;
  videos: VideoItem[];
  imdbId: string | null;
  imdbUrl: string | null;
  imdbRating: string | null;
  imdbVotes: string | null;
  rated: string | null;
  awards: string | null;
  watchProviders: WatchProviderOption[];
  recommendations: CatalogItem[];
  similar: CatalogItem[];
  isDemo: boolean;
}

export interface CatalogRowData {
  id: string;
  titleKey: string;
  items: CatalogItem[];
}

export interface HomeCatalogResponse {
  isDemo: boolean;
  hero: CatalogItem[];
  providers: StreamingProvider[];
  rows: CatalogRowData[];
}

export interface DiscoverFilters {
  type: MediaType;
  lang: LanguageCode;
  kids: boolean;
  query?: string;
  sortBy?: SortOption;
  genre?: number | null;
  decade?: string | null;
  year?: number | null;
  minRating?: number | null;
  originalLanguage?: string | null;
  maxRuntime?: number | null;
  providerId?: number | null;
  page?: number;
}

export interface DiscoverResponse {
  isDemo: boolean;
  page: number;
  totalPages: number;
  totalResults: number;
  results: CatalogItem[];
}

export interface SearchResponse {
  isDemo: boolean;
  query: string;
  results: CatalogItem[];
}

export interface FavoriteTitleSeed {
  id: number;
  mediaType: MediaType;
  title: string;
  posterUrl: string;
  releaseYear: string;
  rating: number;
  genreIds: number[];
}

export interface AuthUserInfo {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAnonymous: boolean;
}

export interface WatchedEntry {
  id: number;
  mediaType: MediaType;
  title: string;
  posterUrl: string;
  releaseYear: string;
  rating: number;
  userRating?: number;
  runtime: number;
  director?: string;
  genreIds: number[];
  watchedAt: number;
}

export interface ReleaseReminder {
  id: number;
  mediaType: MediaType;
  title: string;
  posterUrl: string;
  releaseDate: string; // YYYY-MM-DD
  notified: boolean;
  createdAt: number;
}

export interface FriendQuizOption {
  label: string;
  sublabel?: string;
  posterUrl?: string;
}

export interface FriendQuizQuestion {
  id: string;
  kind: "archetype" | "mood" | "favorite" | "trait" | "genre";
  prompt: string;
  options: FriendQuizOption[];
  correctIndex: number;
}

export interface FriendQuiz {
  id: string;
  ownerId: string;
  ownerName: string;
  archetypeNameEs: string;
  archetypeNameEn: string;
  archetypeBadge: string;
  lang: LanguageCode;
  questions: FriendQuizQuestion[];
  createdAt: number;
  updatedAt: number;
}

export interface FriendQuizAttempt {
  id: string;
  quizId: string;
  friendName: string;
  score: number;
  total: number;
  percentage: number;
  createdAt: number;
}

export type AppNotificationType = "release" | "match_join" | "match_mutual" | "system";

export interface AppNotification {
  id: string;
  type: AppNotificationType;
  title: string;
  body: string;
  url?: string;
  createdAt: number;
  read: boolean;
}

export interface PushSubscriptionRecord {
  uid: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: LanguageCode;
  updatedAt: number;
}

export interface PushReminderRecord {
  id: string;
  uid: string;
  mediaId: number;
  mediaType: MediaType;
  title: string;
  posterUrl: string;
  releaseDate: string; // YYYY-MM-DD
  notified: boolean;
  lang: LanguageCode;
  createdAt: number;
  updatedAt: number;
}

export interface UserProfile {
  displayName: string;
  mood: MoodId;
  traits: PersonalityTraitId[];
  favoriteTitles: FavoriteTitleSeed[];
  watchlist?: CatalogItem[];
  recentTrailers?: CatalogItem[];
  watchedHistory?: WatchedEntry[];
  releaseReminders?: ReleaseReminder[];
  notificationsEnabled?: boolean;
  onboardingCompleted: boolean;
  lang?: LanguageCode;
  kidsMode?: boolean;
  updatedAt: number;
}

export interface PersonalizedRow {
  id: string;
  title: string;
  subtitle?: string;
  items: CatalogItem[];
}

export interface PersonalizedCatalogResponse {
  isDemo: boolean;
  mood: MoodId;
  rows: PersonalizedRow[];
}

export interface SharedList {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  emoji: string;
  isPublic: boolean;
  items: CatalogItem[];
  createdAt: number;
  updatedAt: number;
}

export type MatchRoomStatus = "waiting" | "active" | "finished";

export interface MatchRoom {
  code: string;
  hostUid: string;
  hostName: string;
  guestUid: string | null;
  guestName: string | null;
  mood: MoodId;
  mediaType: "movie" | "tv" | "all";
  maxRuntime: number | null;
  deck: CatalogItem[];
  hostLikes: string[];
  hostPasses: string[];
  guestLikes: string[];
  guestPasses: string[];
  status: MatchRoomStatus;
  createdAt: number;
  updatedAt: number;
}

export interface DecideRequest {
  mood: MoodId;
  maxRuntime?: number | null;
  mediaType?: "movie" | "tv" | "all";
  providerIds?: number[];
  traits?: PersonalityTraitId[];
  favoriteGenreIds?: number[];
  excludeKeys?: string[];
  lang: LanguageCode;
  kids: boolean;
}

export interface DecideResponse {
  isDemo: boolean;
  pick: CatalogItem | null;
  alternativesCount: number;
  reason: string;
}
