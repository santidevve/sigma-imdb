"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import type {
  AuthUserInfo,
  CatalogItem,
  FriendQuiz,
  FriendQuizAttempt,
  FriendQuizQuestion,
  LanguageCode,
  MatchRoom,
  MoodId,
  PushReminderRecord,
  PushSubscriptionRecord,
  ReleaseReminder,
  SharedList,
  UserProfile,
} from "./types";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured || typeof window === "undefined") return null;
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    cachedDb = getFirestore(cachedApp);
  }
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

function mapFirebaseUser(user: User): AuthUserInfo {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    isAnonymous: user.isAnonymous,
  };
}

const PROFILE_STORAGE_PREFIX = "sigmaimdb_profile_v1_";

function readLocalProfile(uid: string): UserProfile | null {
  try {
    const raw = localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

function writeLocalProfile(uid: string, profile: UserProfile): void {
  try {
    localStorage.setItem(`${PROFILE_STORAGE_PREFIX}${uid}`, JSON.stringify(profile));
  } catch {}
}

export function subscribeToAuth(callback: (user: AuthUserInfo | null) => void): () => void {
  const fb = ensureFirebase();
  if (!fb) {
    Promise.resolve().then(() => callback(null));
    return () => {};
  }
  return onAuthStateChanged(fb.auth, (user) => {
    callback(user ? mapFirebaseUser(user) : null);
  });
}

export async function signInWithGoogle(): Promise<AuthUserInfo> {
  const fb = ensureFirebase();
  if (!fb) throw new Error("Firebase is not configured");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await signInWithPopup(fb.auth, provider);
  return mapFirebaseUser(result.user);
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUserInfo> {
  const fb = ensureFirebase();
  if (!fb) throw new Error("Firebase is not configured");
  const result = await signInWithEmailAndPassword(fb.auth, email.trim(), password);
  return mapFirebaseUser(result.user);
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string
): Promise<AuthUserInfo> {
  const fb = ensureFirebase();
  if (!fb) throw new Error("Firebase is not configured");
  const result = await createUserWithEmailAndPassword(fb.auth, email.trim(), password);
  if (name.trim()) {
    await updateProfile(result.user, { displayName: name.trim() });
  }
  return {
    ...mapFirebaseUser(result.user),
    displayName: name.trim() || result.user.displayName,
  };
}

export async function signInAsGuest(): Promise<AuthUserInfo> {
  const fb = ensureFirebase();
  if (!fb) throw new Error("Firebase is not configured");
  const result = await signInAnonymously(fb.auth);
  return mapFirebaseUser(result.user);
}

export async function signOutUser(): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  await signOut(fb.auth);
}

export async function getCurrentUserIdToken(): Promise<string | null> {
  const fb = ensureFirebase();
  if (!fb || !fb.auth.currentUser) return null;
  try {
    return await fb.auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const local = readLocalProfile(uid);
  const fb = ensureFirebase();
  if (!fb) return local;

  try {
    const snap = await getDoc(doc(fb.db, "users", uid));
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      writeLocalProfile(uid, data);
      return data;
    }
    return local;
  } catch {
    return local;
  }
}

/**
 * Recursively strips `undefined` properties from objects and arrays so
 * Cloud Firestore `setDoc` never rejects documents containing optional fields.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function saveUserProfile(uid: string, profile: UserProfile): Promise<void> {
  const payload: UserProfile = stripUndefined({
    displayName: (profile.displayName || "").slice(0, 100),
    mood: profile.mood,
    traits: (profile.traits || []).slice(0, 5),
    favoriteTitles: (profile.favoriteTitles || []).slice(0, 10),
    watchlist: (profile.watchlist || []).slice(0, 100),
    recentTrailers: (profile.recentTrailers || []).slice(0, 20),
    watchedHistory: (profile.watchedHistory || []).slice(0, 200),
    releaseReminders: (profile.releaseReminders || []).slice(0, 50),
    notificationsEnabled: Boolean(profile.notificationsEnabled),
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    lang: profile.lang ?? "es",
    kidsMode: Boolean(profile.kidsMode),
    updatedAt: Date.now(),
  });

  writeLocalProfile(uid, payload);

  const fb = ensureFirebase();
  if (!fb) return;

  try {
    await setDoc(doc(fb.db, "users", uid), payload, { merge: true });
  } catch {
    // Local cache preserves profile even offline or before Firestore propagation completes
  }
}

// ============================================================================
// SHARED CUSTOM LISTS (sharedLists/{listId})
// ============================================================================

const LOCAL_LISTS_PREFIX = "sigmaimdb_shared_lists_v1_";

function readLocalLists(uid: string): SharedList[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_LISTS_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SharedList[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalLists(uid: string, lists: SharedList[]): void {
  try {
    localStorage.setItem(`${LOCAL_LISTS_PREFIX}${uid}`, JSON.stringify(lists));
  } catch {}
}

function randomShortId(length = 8): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function getUserSharedLists(uid: string): Promise<SharedList[]> {
  const local = readLocalLists(uid);
  const fb = ensureFirebase();
  if (!fb) return local;

  try {
    const q = query(collection(fb.db, "sharedLists"), where("ownerId", "==", uid));
    const snap = await getDocs(q);
    const lists = snap.docs
      .map((d) => d.data() as SharedList)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    writeLocalLists(uid, lists);
    return lists;
  } catch {
    return local;
  }
}

export async function getSharedListById(listId: string): Promise<SharedList | null> {
  const fb = ensureFirebase();
  if (!fb) return null;
  try {
    const snap = await getDoc(doc(fb.db, "sharedLists", listId));
    return snap.exists() ? (snap.data() as SharedList) : null;
  } catch {
    return null;
  }
}

export async function createSharedList(
  ownerId: string,
  ownerName: string,
  input: {
    title: string;
    description: string;
    emoji: string;
    isPublic: boolean;
    items?: CatalogItem[];
  }
): Promise<SharedList> {
  const now = Date.now();
  const id = randomShortId(8);
  const list: SharedList = {
    id,
    ownerId,
    ownerName: (ownerName || "SigmaIMDb").slice(0, 100),
    title: input.title.trim().slice(0, 80),
    description: input.description.trim().slice(0, 300),
    emoji: (input.emoji || "🎬").slice(0, 12),
    isPublic: Boolean(input.isPublic),
    items: (input.items ?? []).slice(0, 60),
    createdAt: now,
    updatedAt: now,
  };

  const existing = readLocalLists(ownerId);
  writeLocalLists(ownerId, [list, ...existing]);

  const fb = ensureFirebase();
  if (fb) {
    await setDoc(doc(fb.db, "sharedLists", id), list);
  }
  return list;
}

export async function updateSharedList(list: SharedList): Promise<SharedList> {
  const updated: SharedList = {
    ...list,
    title: list.title.trim().slice(0, 80),
    description: list.description.trim().slice(0, 300),
    emoji: (list.emoji || "🎬").slice(0, 12),
    items: list.items.slice(0, 60),
    updatedAt: Date.now(),
  };

  const existing = readLocalLists(updated.ownerId);
  writeLocalLists(
    updated.ownerId,
    existing.map((l) => (l.id === updated.id ? updated : l))
  );

  const fb = ensureFirebase();
  if (fb) {
    await setDoc(doc(fb.db, "sharedLists", updated.id), updated);
  }
  return updated;
}

export async function deleteSharedList(ownerId: string, listId: string): Promise<void> {
  const existing = readLocalLists(ownerId);
  writeLocalLists(
    ownerId,
    existing.filter((l) => l.id !== listId)
  );
  const fb = ensureFirebase();
  if (fb) {
    await deleteDoc(doc(fb.db, "sharedLists", listId));
  }
}

// ============================================================================
// REAL-TIME MATCH ROOMS (matchRooms/{roomCode})
// ============================================================================

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function createMatchRoom(
  hostUid: string,
  hostName: string,
  options: {
    mood: MoodId;
    mediaType: "movie" | "tv" | "all";
    maxRuntime: number | null;
  },
  deck: CatalogItem[]
): Promise<MatchRoom> {
  const fb = ensureFirebase();
  if (!fb) throw new Error("Firebase is required for Match Rooms");

  const code = generateRoomCode();
  const now = Date.now();
  const room: MatchRoom = {
    code,
    hostUid,
    hostName: (hostName || "Host").slice(0, 100),
    guestUid: null,
    guestName: null,
    mood: options.mood,
    mediaType: options.mediaType,
    maxRuntime: options.maxRuntime,
    deck: deck.slice(0, 20),
    hostLikes: [],
    hostPasses: [],
    guestLikes: [],
    guestPasses: [],
    status: "waiting",
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(fb.db, "matchRooms", code), room);
  return room;
}

export async function joinMatchRoom(
  rawCode: string,
  uid: string,
  displayName: string
): Promise<MatchRoom> {
  const fb = ensureFirebase();
  if (!fb) throw new Error("Firebase is required for Match Rooms");

  const code = rawCode.trim().toUpperCase();
  const ref = doc(fb.db, "matchRooms", code);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("ROOM_NOT_FOUND");
  }

  const room = snap.data() as MatchRoom;
  if (room.hostUid === uid || room.guestUid === uid) {
    return room;
  }

  if (room.guestUid !== null) {
    throw new Error("ROOM_FULL");
  }

  const now = Date.now();
  const patch = {
    guestUid: uid,
    guestName: (displayName || "Invitado").slice(0, 100),
    status: "active" as const,
    updatedAt: now,
  };
  await updateDoc(ref, patch);
  return { ...room, ...patch };
}

export function subscribeToMatchRoom(
  rawCode: string,
  callback: (room: MatchRoom | null) => void
): () => void {
  const fb = ensureFirebase();
  if (!fb) return () => {};
  const code = rawCode.trim().toUpperCase();
  return onSnapshot(doc(fb.db, "matchRooms", code), (snap) => {
    callback(snap.exists() ? (snap.data() as MatchRoom) : null);
  });
}

export async function recordMatchSwipe(
  room: MatchRoom,
  uid: string,
  itemKey: string,
  liked: boolean
): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const ref = doc(fb.db, "matchRooms", room.code);

  const isHost = room.hostUid === uid;
  const isGuest = room.guestUid === uid;
  if (!isHost && !isGuest) return;

  if (isHost) {
    const hostLikes = liked
      ? Array.from(new Set([...room.hostLikes, itemKey])).slice(0, 20)
      : room.hostLikes.filter((k) => k !== itemKey);
    const hostPasses = !liked
      ? Array.from(new Set([...room.hostPasses, itemKey])).slice(0, 20)
      : room.hostPasses.filter((k) => k !== itemKey);
    const hostDone = hostLikes.length + hostPasses.length >= room.deck.length;
    const guestDone = room.guestLikes.length + room.guestPasses.length >= room.deck.length;
    await updateDoc(ref, {
      hostLikes,
      hostPasses,
      status: hostDone && guestDone && room.guestUid ? "finished" : room.guestUid ? "active" : "waiting",
      updatedAt: Date.now(),
    });
  } else {
    const guestLikes = liked
      ? Array.from(new Set([...room.guestLikes, itemKey])).slice(0, 20)
      : room.guestLikes.filter((k) => k !== itemKey);
    const guestPasses = !liked
      ? Array.from(new Set([...room.guestPasses, itemKey])).slice(0, 20)
      : room.guestPasses.filter((k) => k !== itemKey);
    const hostDone = room.hostLikes.length + room.hostPasses.length >= room.deck.length;
    const guestDone = guestLikes.length + guestPasses.length >= room.deck.length;
    await updateDoc(ref, {
      guestLikes,
      guestPasses,
      status: hostDone && guestDone ? "finished" : "active",
      updatedAt: Date.now(),
    });
  }
}

// ============================================================================
// FRIEND QUIZZES ("¿Qué tan bien me conoces?") - friendQuizzes/{quizId}
// ============================================================================

const LOCAL_QUIZZES_PREFIX = "sigmaimdb_friend_quizzes_v1_";

function readLocalQuizzes(uid: string): FriendQuiz[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_QUIZZES_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FriendQuiz[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalQuizzes(uid: string, quizzes: FriendQuiz[]): void {
  try {
    localStorage.setItem(`${LOCAL_QUIZZES_PREFIX}${uid}`, JSON.stringify(quizzes));
  } catch {}
}

function sanitizeQuizQuestions(questions: FriendQuizQuestion[]): FriendQuizQuestion[] {
  return questions.slice(0, 5).map((q, idx) => {
    const cleanOptions = q.options.slice(0, 4).map((opt) => {
      const clean: { label: string; sublabel?: string; posterUrl?: string } = {
        label: opt.label.trim().slice(0, 120) || "Option",
      };
      if (opt.sublabel) clean.sublabel = opt.sublabel.trim().slice(0, 60);
      if (opt.posterUrl) clean.posterUrl = opt.posterUrl.trim().slice(0, 500);
      return clean;
    });
    const maxIdx = Math.max(0, cleanOptions.length - 1);
    return {
      id: (q.id || `q-${idx + 1}`).slice(0, 40),
      kind: q.kind,
      prompt: q.prompt.trim().slice(0, 200),
      options: cleanOptions,
      correctIndex: Math.max(0, Math.min(maxIdx, Math.floor(q.correctIndex))),
    };
  });
}

export async function createOrUpdateFriendQuiz(
  ownerId: string,
  input: {
    id?: string;
    ownerName: string;
    archetypeNameEs: string;
    archetypeNameEn: string;
    archetypeBadge: string;
    lang: LanguageCode;
    questions: FriendQuizQuestion[];
    createdAt?: number;
  }
): Promise<FriendQuiz> {
  const now = Date.now();
  const id = input.id && input.id.length >= 6 ? input.id : randomShortId(8);
  const quiz: FriendQuiz = {
    id,
    ownerId,
    ownerName: (input.ownerName || "SigmaIMDb").trim().slice(0, 100) || "SigmaIMDb",
    archetypeNameEs: input.archetypeNameEs.trim().slice(0, 100),
    archetypeNameEn: input.archetypeNameEn.trim().slice(0, 100),
    archetypeBadge: input.archetypeBadge.trim().slice(0, 40),
    lang: input.lang,
    questions: sanitizeQuizQuestions(input.questions),
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };

  const existing = readLocalQuizzes(ownerId).filter((q) => q.id !== id);
  writeLocalQuizzes(ownerId, [quiz, ...existing]);

  const fb = ensureFirebase();
  if (fb) {
    await setDoc(doc(fb.db, "friendQuizzes", id), quiz);
  }
  return quiz;
}

export async function getUserFriendQuizzes(uid: string): Promise<FriendQuiz[]> {
  const local = readLocalQuizzes(uid);
  const fb = ensureFirebase();
  if (!fb) return local;

  try {
    const q = query(collection(fb.db, "friendQuizzes"), where("ownerId", "==", uid));
    const snap = await getDocs(q);
    const quizzes = snap.docs
      .map((d) => d.data() as FriendQuiz)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    writeLocalQuizzes(uid, quizzes);
    return quizzes;
  } catch {
    return local;
  }
}

export async function getFriendQuizById(quizId: string): Promise<FriendQuiz | null> {
  const fb = ensureFirebase();
  if (!fb) return null;
  try {
    const snap = await getDoc(doc(fb.db, "friendQuizzes", quizId));
    return snap.exists() ? (snap.data() as FriendQuiz) : null;
  } catch {
    return null;
  }
}

export async function submitFriendQuizAttempt(
  quizId: string,
  input: {
    friendName: string;
    score: number;
    total: number;
  }
): Promise<FriendQuizAttempt> {
  const safeTotal = Math.max(3, Math.min(5, Math.round(input.total)));
  const safeScore = Math.max(0, Math.min(safeTotal, Math.round(input.score)));
  const percentage = Math.round((safeScore / safeTotal) * 100);
  const id = `${Date.now().toString(36)}-${randomShortId(6)}`;

  const attempt: FriendQuizAttempt = {
    id,
    quizId,
    friendName: input.friendName.trim().slice(0, 50) || "Amigo",
    score: safeScore,
    total: safeTotal,
    percentage,
    createdAt: Date.now(),
  };

  const fb = ensureFirebase();
  if (fb) {
    if (!fb.auth.currentUser) {
      await signInAnonymously(fb.auth);
    }
    await setDoc(doc(fb.db, "friendQuizzes", quizId, "attempts", id), attempt);
  }
  return attempt;
}

export async function getFriendQuizAttempts(quizId: string): Promise<FriendQuizAttempt[]> {
  const fb = ensureFirebase();
  if (!fb) return [];
  try {
    const snap = await getDocs(collection(fb.db, "friendQuizzes", quizId, "attempts"));
    return snap.docs
      .map((d) => d.data() as FriendQuizAttempt)
      .sort((a, b) => b.percentage - a.percentage || b.score - a.score || a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function deleteFriendQuiz(ownerId: string, quizId: string): Promise<void> {
  const existing = readLocalQuizzes(ownerId).filter((q) => q.id !== quizId);
  writeLocalQuizzes(ownerId, existing);
  const fb = ensureFirebase();
  if (fb) {
    await deleteDoc(doc(fb.db, "friendQuizzes", quizId));
  }
}

// ============================================================================
// SERVER WEB PUSH SUBSCRIPTIONS & RELEASE REMINDER QUEUE
// ============================================================================

export async function savePushSubscription(
  uid: string,
  sub: { endpoint: string; p256dh: string; auth: string },
  lang: LanguageCode
): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;

  const record: PushSubscriptionRecord = {
    uid,
    endpoint: sub.endpoint.slice(0, 2048),
    p256dh: sub.p256dh.slice(0, 512),
    auth: sub.auth.slice(0, 512),
    lang,
    updatedAt: Date.now(),
  };

  await setDoc(doc(fb.db, "pushSubscriptions", uid), record);
}

export async function deletePushSubscription(uid: string): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  try {
    await deleteDoc(doc(fb.db, "pushSubscriptions", uid));
  } catch {
    // Ignore if already absent
  }
}

export function buildPushReminderDocId(uid: string, mediaType: string, mediaId: number): string {
  return `${uid}_${mediaType}_${mediaId}`.slice(0, 160);
}

export async function upsertPushReminder(
  uid: string,
  reminder: ReleaseReminder,
  lang: LanguageCode
): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const docId = buildPushReminderDocId(uid, reminder.mediaType, reminder.id);
  const record: PushReminderRecord = {
    id: docId,
    uid,
    mediaId: reminder.id,
    mediaType: reminder.mediaType,
    title: reminder.title.trim().slice(0, 200) || "Title",
    posterUrl: (reminder.posterUrl || "").slice(0, 1000),
    releaseDate: reminder.releaseDate,
    notified: Boolean(reminder.notified),
    lang,
    createdAt: reminder.createdAt,
    updatedAt: Date.now(),
  };

  try {
    await setDoc(doc(fb.db, "pushReminders", docId), record);
  } catch {
    // Local profile still preserves reminder
  }
}

export async function deletePushReminder(
  uid: string,
  mediaType: string,
  mediaId: number
): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const docId = buildPushReminderDocId(uid, mediaType, mediaId);
  try {
    await deleteDoc(doc(fb.db, "pushReminders", docId));
  } catch {
    // Ignore if already absent
  }
}
