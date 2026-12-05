import * as webpush from "web-push";
import type { LanguageCode, PushReminderRecord, PushSubscriptionRecord } from "./types";

interface CachedWorkerToken {
  idToken: string;
  expiresAtMs: number;
}

let cachedWorkerToken: CachedWorkerToken | null = null;
let vapidConfigured = false;

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
}

function getFirebaseConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) {
    throw new Error("FIREBASE_NOT_CONFIGURED");
  }
  return { apiKey, projectId };
}

export function isServerWebPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  );
}

function ensureVapidConfigured(): void {
  if (vapidConfigured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:sigmaimdb@santidev.app";
  if (!publicKey || !privateKey) {
    throw new Error("VAPID_KEYS_MISSING");
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; displayName?: string } | null> {
  if (!idToken || idToken.length < 20) return null;
  const { apiKey } = getFirebaseConfig();

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    }
  );
  if (!res.ok) return null;

  const data = (await res.json()) as {
    users?: { localId?: string; displayName?: string }[];
  };
  const user = data.users?.[0];
  if (!user?.localId) return null;

  return {
    uid: user.localId,
    displayName: user.displayName,
  };
}

async function getPushWorkerIdToken(): Promise<string> {
  if (cachedWorkerToken && cachedWorkerToken.expiresAtMs > Date.now() + 60_000) {
    return cachedWorkerToken.idToken;
  }

  const { apiKey } = getFirebaseConfig();
  const email = process.env.PUSH_WORKER_EMAIL;
  const password = process.env.PUSH_WORKER_PASSWORD;
  if (!email || !password) {
    throw new Error("PUSH_WORKER_CREDENTIALS_MISSING");
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    throw new Error(`PUSH_WORKER_AUTH_FAILED_${res.status}`);
  }

  const data = (await res.json()) as { idToken?: string; expiresIn?: string };
  if (!data.idToken) {
    throw new Error("PUSH_WORKER_TOKEN_EMPTY");
  }

  const expiresInSec = Number(data.expiresIn ?? 3600);
  cachedWorkerToken = {
    idToken: data.idToken,
    expiresAtMs: Date.now() + Math.max(300, expiresInSec - 300) * 1000,
  };

  return data.idToken;
}

// ============================================================================
// Minimal Firestore REST Value Helpers
// ============================================================================

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

function readString(fields: Record<string, FirestoreValue> | undefined, key: string): string {
  const val = fields?.[key];
  if (val && "stringValue" in val) return val.stringValue;
  return "";
}

function readNullableString(
  fields: Record<string, FirestoreValue> | undefined,
  key: string
): string | null {
  const val = fields?.[key];
  if (!val || "nullValue" in val) return null;
  if ("stringValue" in val) return val.stringValue;
  return null;
}

function readNumber(fields: Record<string, FirestoreValue> | undefined, key: string): number {
  const val = fields?.[key];
  if (!val) return 0;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return val.doubleValue;
  return 0;
}

function readBool(fields: Record<string, FirestoreValue> | undefined, key: string): boolean {
  const val = fields?.[key];
  if (val && "booleanValue" in val) return val.booleanValue;
  return false;
}

function readStringArray(
  fields: Record<string, FirestoreValue> | undefined,
  key: string
): string[] {
  const val = fields?.[key];
  if (!val || !("arrayValue" in val)) return [];
  const values = val.arrayValue.values ?? [];
  return values
    .map((v) => ("stringValue" in v ? v.stringValue : ""))
    .filter(Boolean);
}

function firestoreBaseUrl(projectId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;
}

export function isAllowedWebPushEndpoint(endpoint: string): boolean {
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== "https:") return false;
    if (parsed.port && parsed.port !== "443") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.includes(":")
    ) {
      return false;
    }
    return host.includes(".");
  } catch {
    return false;
  }
}

export async function getPushSubscriptionForUid(
  uid: string
): Promise<PushSubscriptionRecord | null> {
  const { projectId } = getFirebaseConfig();
  const token = await getPushWorkerIdToken();
  const url = `${firestoreBaseUrl(projectId)}/pushSubscriptions/${encodeURIComponent(uid)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`FIRESTORE_SUB_READ_FAILED_${res.status}`);
  }

  const doc = (await res.json()) as FirestoreDocument;
  const f = doc.fields;
  const endpoint = readString(f, "endpoint");
  const p256dh = readString(f, "p256dh");
  const auth = readString(f, "auth");
  if (!endpoint || !p256dh || !auth) return null;

  const rawLang = readString(f, "lang");
  return {
    uid: readString(f, "uid") || uid,
    endpoint,
    p256dh,
    auth,
    lang: rawLang === "en" ? "en" : "es",
    updatedAt: readNumber(f, "updatedAt"),
  };
}

export async function deletePushSubscriptionServer(uid: string): Promise<void> {
  const { projectId } = getFirebaseConfig();
  const token = await getPushWorkerIdToken();
  const url = `${firestoreBaseUrl(projectId)}/pushSubscriptions/${encodeURIComponent(uid)}`;
  await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  }).catch(() => {});
}

export interface ServerMatchRoomSummary {
  code: string;
  hostUid: string;
  hostName: string;
  guestUid: string | null;
  guestName: string | null;
  hostLikes: string[];
  guestLikes: string[];
}

export async function getMatchRoomServer(
  roomCode: string
): Promise<ServerMatchRoomSummary | null> {
  const { projectId } = getFirebaseConfig();
  const token = await getPushWorkerIdToken();
  const cleaned = roomCode.trim().toUpperCase();
  const url = `${firestoreBaseUrl(projectId)}/matchRooms/${encodeURIComponent(cleaned)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;

  const doc = (await res.json()) as FirestoreDocument;
  const f = doc.fields;
  const hostUid = readString(f, "hostUid");
  if (!hostUid) return null;

  return {
    code: readString(f, "code") || cleaned,
    hostUid,
    hostName: readString(f, "hostName"),
    guestUid: readNullableString(f, "guestUid"),
    guestName: readNullableString(f, "guestName"),
    hostLikes: readStringArray(f, "hostLikes"),
    guestLikes: readStringArray(f, "guestLikes"),
  };
}

export async function sendWebPushRaw(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: WebPushPayload
): Promise<{ ok: boolean; statusCode?: number; expired?: boolean }> {
  if (!isAllowedWebPushEndpoint(subscription.endpoint)) {
    return { ok: false, statusCode: 400, expired: false };
  }
  ensureVapidConfigured();
  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url ?? "/",
        tag: payload.tag ?? `sigmaimdb-${Date.now()}`,
        icon: payload.icon ?? "/icons/icon-192.png",
      }),
      { TTL: 86_400 }
    );
    return { ok: true };
  } catch (err) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;
    const expired = statusCode === 404 || statusCode === 410;
    return { ok: false, statusCode, expired };
  }
}

export async function sendWebPushToUid(
  uid: string,
  payloadFactory: (lang: LanguageCode) => WebPushPayload
): Promise<{ sent: boolean; reason: string }> {
  let sub: PushSubscriptionRecord | null;
  try {
    sub = await getPushSubscriptionForUid(uid);
  } catch {
    return { sent: false, reason: "firestore_error" };
  }
  if (!sub) {
    return { sent: false, reason: "no_subscription" };
  }

  const result = await sendWebPushRaw(sub, payloadFactory(sub.lang));
  if (!result.ok && result.expired) {
    await deletePushSubscriptionServer(uid);
    return { sent: false, reason: "subscription_expired_pruned" };
  }
  return result.ok
    ? { sent: true, reason: "sent" }
    : { sent: false, reason: `push_error_${result.statusCode ?? "unknown"}` };
}

export async function listPendingPushReminders(): Promise<PushReminderRecord[]> {
  const { projectId } = getFirebaseConfig();
  const token = await getPushWorkerIdToken();
  const url = `${firestoreBaseUrl(projectId)}:runQuery`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "pushReminders" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "notified" },
            op: "EQUAL",
            value: { booleanValue: false },
          },
        },
        limit: 200,
      },
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`FIRESTORE_QUERY_FAILED_${res.status}`);
  }

  const rows = (await res.json()) as { document?: FirestoreDocument }[];
  const reminders: PushReminderRecord[] = [];

  for (const row of rows) {
    const f = row.document?.fields;
    if (!f) continue;
    const id = readString(f, "id");
    const uid = readString(f, "uid");
    const releaseDate = readString(f, "releaseDate");
    if (!id || !uid || !releaseDate) continue;

    reminders.push({
      id,
      uid,
      mediaId: readNumber(f, "mediaId"),
      mediaType: readString(f, "mediaType") === "tv" ? "tv" : "movie",
      title: readString(f, "title"),
      posterUrl: readString(f, "posterUrl"),
      releaseDate,
      notified: readBool(f, "notified"),
      lang: readString(f, "lang") === "en" ? "en" : "es",
      createdAt: readNumber(f, "createdAt"),
      updatedAt: readNumber(f, "updatedAt"),
    });
  }

  return reminders;
}

async function markPushReminderNotifiedServer(reminderId: string): Promise<boolean> {
  const { projectId } = getFirebaseConfig();
  const token = await getPushWorkerIdToken();
  const url = `${firestoreBaseUrl(projectId)}/pushReminders/${encodeURIComponent(
    reminderId
  )}?updateMask.fieldPaths=notified&updateMask.fieldPaths=updatedAt`;

  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fields: {
        notified: { booleanValue: true },
        updatedAt: { integerValue: String(Date.now()) },
      },
    }),
    cache: "no-store",
  });
  return res.ok;
}

export async function processDueReleaseReminders(now: Date = new Date()): Promise<{
  checked: number;
  due: number;
  sent: number;
  marked: number;
}> {
  const pending = await listPendingPushReminders();
  const cutoffMs = now.getTime() + 24 * 60 * 60 * 1000;
  const isoRe = /^\d{4}-\d{2}-\d{2}$/;

  const due = pending.filter((r) => {
    if (r.notified || !isoRe.test(r.releaseDate)) return false;
    const ms = Date.parse(`${r.releaseDate}T00:00:00Z`);
    return !Number.isNaN(ms) && ms <= cutoffMs;
  });

  let sent = 0;
  let marked = 0;

  for (const reminder of due) {
    const pushResult = await sendWebPushToUid(reminder.uid, (subLang) => {
      const lang = subLang || reminder.lang;
      return {
        title:
          lang === "es"
            ? `🎬 ¡Ya se estrena ${reminder.title}!`
            : `🎬 ${reminder.title} is releasing now!`,
        body:
          lang === "es"
            ? `Tu recordatorio en SigmaIMDb (${reminder.releaseDate}) ya está disponible.`
            : `Your SigmaIMDb release reminder (${reminder.releaseDate}) is here.`,
        url: "/?tab=watchlist",
        tag: `release-${reminder.mediaType}-${reminder.mediaId}`,
      };
    });

    if (pushResult.sent) {
      sent += 1;
    }

    // Mark notified when sent OR if subscription no longer exists so we don't spin forever
    if (
      pushResult.sent ||
      pushResult.reason === "no_subscription" ||
      pushResult.reason === "subscription_expired_pruned"
    ) {
      const ok = await markPushReminderNotifiedServer(reminder.id);
      if (ok) marked += 1;
    }
  }

  return {
    checked: pending.length,
    due: due.length,
    sent,
    marked,
  };
}
