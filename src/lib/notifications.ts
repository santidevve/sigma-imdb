import type { ReleaseReminder } from "./types";

export type NotificationPermissionState = "granted" | "denied" | "default" | "unsupported";

export function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function getNotificationPermissionState(): NotificationPermissionState {
  if (!isNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isNotificationSupported()) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface BrowserPushSubscriptionJSON {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function subscribeBrowserToWebPush(): Promise<BrowserPushSubscriptionJSON | null> {
  if (!isWebPushSupported()) return null;
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) return null;

  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }
    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return null;
    }
    return {
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    };
  } catch {
    return null;
  }
}

export async function unsubscribeBrowserFromWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
    }
  } catch {
    // Ignore unsubscribe failures
  }
}

export async function getActiveBrowserPushSubscription(): Promise<BrowserPushSubscriptionJSON | null> {
  if (!isWebPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return null;
    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return null;
    return {
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    };
  } catch {
    return null;
  }
}

export interface DispatchPwaNotificationInput {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  icon?: string;
}

export async function dispatchPwaNotification({
  title,
  body,
  tag,
  url = "/",
  icon = "/icons/icon-192.png",
}: DispatchPwaNotificationInput): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== "granted") {
    return false;
  }

  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(title, {
        body,
        icon,
        badge: "/icons/icon-192.png",
        tag: tag ?? `sigmaimdb-${Date.now()}`,
        data: { url },
      });
      return true;
    }
  } catch {
    // Fall back to direct Notification constructor below
  }

  try {
    const notif = new Notification(title, {
      body,
      icon,
      tag: tag ?? `sigmaimdb-${Date.now()}`,
    });
    notif.onclick = () => {
      window.focus();
      if (url && url !== window.location.pathname + window.location.search) {
        window.location.href = url;
      }
    };
    return true;
  } catch {
    return false;
  }
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks which release reminders have reached their releaseDate (or are within the next 24h)
 * and haven't been notified yet.
 */
export function checkDueReleaseReminders(
  reminders: ReleaseReminder[],
  now: Date = new Date()
): ReleaseReminder[] {
  if (!Array.isArray(reminders) || reminders.length === 0) return [];

  // Cutoff = end of tomorrow in UTC (covers today + upcoming 24h across timezones)
  const cutoffMs = now.getTime() + 24 * 60 * 60 * 1000;

  return reminders.filter((reminder) => {
    if (reminder.notified) return false;
    if (!reminder.releaseDate || !ISO_DATE_RE.test(reminder.releaseDate)) return false;

    const parsedMs = Date.parse(`${reminder.releaseDate}T00:00:00Z`);
    if (Number.isNaN(parsedMs)) return false;
    return parsedMs <= cutoffMs;
  });
}

export function normalizeReleaseDate(raw?: string | null): string {
  if (raw && ISO_DATE_RE.test(raw.trim())) {
    return raw.trim();
  }
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
