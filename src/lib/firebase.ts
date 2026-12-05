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
import { doc, getDoc, getFirestore, setDoc, type Firestore } from "firebase/firestore";
import type { AuthUserInfo, UserProfile } from "./types";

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

export async function saveUserProfile(uid: string, profile: UserProfile): Promise<void> {
  const payload: UserProfile = {
    displayName: (profile.displayName || "").slice(0, 100),
    mood: profile.mood,
    traits: (profile.traits || []).slice(0, 5),
    favoriteTitles: (profile.favoriteTitles || []).slice(0, 10),
    watchlist: (profile.watchlist || []).slice(0, 100),
    recentTrailers: (profile.recentTrailers || []).slice(0, 20),
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    lang: profile.lang ?? "es",
    kidsMode: Boolean(profile.kidsMode),
    updatedAt: Date.now(),
  };

  writeLocalProfile(uid, payload);

  const fb = ensureFirebase();
  if (!fb) return;

  try {
    await setDoc(doc(fb.db, "users", uid), payload, { merge: true });
  } catch {
    // Local cache preserves profile even offline or before Firestore propagation completes
  }
}
