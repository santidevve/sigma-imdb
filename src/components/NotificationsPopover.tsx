"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  Calendar,
  Check,
  CheckCheck,
  Radio,
  Send,
  Trash2,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import {
  getActiveBrowserPushSubscription,
  getNotificationPermissionState,
  isNotificationSupported,
  type NotificationPermissionState,
} from "@/lib/notifications";
import type {
  AppNotification,
  LanguageCode,
  ReleaseReminder,
} from "@/lib/types";

interface NotificationsPopoverProps {
  lang: LanguageCode;
  notificationsEnabled: boolean;
  serverPushActive: boolean;
  alerts: AppNotification[];
  reminders: ReleaseReminder[];
  onToggleNotifications: (nextEnabled: boolean) => Promise<void>;
  onSendTestNotification: () => Promise<"server" | "local" | "failed">;
  onMarkAllRead: () => void;
  onRemoveReminder: (mediaType: "movie" | "tv", id: number) => void;
  onNavigateUrl: (url: string) => void;
}

export function NotificationsPopover({
  lang,
  notificationsEnabled,
  serverPushActive,
  alerts,
  reminders,
  onToggleNotifications,
  onSendTestNotification,
  onMarkAllRead,
  onRemoveReminder,
  onNavigateUrl,
}: NotificationsPopoverProps) {
  const t = UI_TEXT[lang];
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"alerts" | "reminders">("alerts");
  const [permission, setPermission] = useState<NotificationPermissionState>("default");
  const [localHasSub, setLocalHasSub] = useState<boolean | null>(null);
  const [busyToggle, setBusyToggle] = useState(false);
  const [testState, setTestState] = useState<"idle" | "sending" | "server" | "local">("idle");
  const boxRef = useRef<HTMLDivElement>(null);

  const unreadCount = alerts.filter((a) => !a.read).length;
  const hasSub = localHasSub ?? serverPushActive;

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setPermission(getNotificationPermissionState());
      const sub = await getActiveBrowserPushSubscription();
      if (active) setLocalHasSub(Boolean(sub));
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleToggle = async () => {
    setBusyToggle(true);
    try {
      await onToggleNotifications(!notificationsEnabled);
      setPermission(getNotificationPermissionState());
      const sub = await getActiveBrowserPushSubscription();
      setLocalHasSub(Boolean(sub));
    } finally {
      setBusyToggle(false);
    }
  };

  const handleTest = async () => {
    setTestState("sending");
    try {
      const outcome = await onSendTestNotification();
      if (outcome === "server") setTestState("server");
      else if (outcome === "local") setTestState("local");
      else setTestState("idle");
      setTimeout(() => setTestState("idle"), 2800);
    } catch {
      setTestState("idle");
    }
  };

  const supported = isNotificationSupported();

  return (
    <div ref={boxRef} className="flex-shrink-0 sm:relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label={t.notifications.title}
        title={t.notifications.title}
        className={`relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full transition ${
          open
            ? "bg-[#f5c518] text-[#09090d]"
            : "bg-white/8 text-white/85 ring-1 ring-white/10 hover:bg-white/15 hover:text-white"
        }`}
      >
        {unreadCount > 0 ? (
          <BellRing className="h-4 w-4" />
        ) : (
          <Bell className="h-4 w-4" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#f5c518] px-1 text-[10px] font-black text-[#09090d] shadow">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute inset-x-0 top-[calc(100%+0.625rem)] z-50 overflow-hidden rounded-2xl border border-white/15 bg-[#0e0e16] shadow-[0_24px_64px_rgba(0,0,0,0.92)] ring-1 ring-white/10 sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[370px]">
          {/* Header */}
          <div className="border-b border-white/10 px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white">
                  {t.notifications.title}
                </h3>
                <p className="text-[11px] text-white/55">{t.notifications.subtitle}</p>
              </div>
              <span
                className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  hasSub && notificationsEnabled
                    ? "bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30"
                    : "bg-white/8 text-white/60"
                }`}
              >
                <Radio className="h-2.5 w-2.5" />
                <span>
                  {hasSub && notificationsEnabled
                    ? t.notifications.serverPushActive
                    : t.notifications.localOnlyBadge}
                </span>
              </span>
            </div>

            {/* Push Toggle Row */}
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/8">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">{t.notifications.pushLabel}</p>
                <p className="text-[11px] leading-snug text-white/55">
                  {t.notifications.pushDesc}
                </p>
              </div>
              <button
                type="button"
                disabled={busyToggle || !supported}
                onClick={handleToggle}
                aria-pressed={notificationsEnabled}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition ${
                  notificationsEnabled ? "bg-[#f5c518]" : "bg-white/15"
                } disabled:opacity-45`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-[#09090d] transition ${
                    notificationsEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {!supported && (
              <p className="mt-2 text-[11px] text-amber-300/80">
                {t.notifications.unsupported}
              </p>
            )}
            {permission === "denied" && (
              <p className="mt-2 text-[11px] text-red-300">
                {t.notifications.permissionDenied}
              </p>
            )}

            {/* Quick Test Button */}
            <button
              type="button"
              disabled={testState === "sending"}
              onClick={handleTest}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#f5c518]/15 px-3 py-2 text-xs font-extrabold text-[#f5c518] ring-1 ring-[#f5c518]/35 transition hover:bg-[#f5c518] hover:text-[#09090d] disabled:opacity-50"
            >
              {testState === "server" || testState === "local" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>
                {testState === "sending"
                  ? t.notifications.testSending
                  : testState === "server"
                    ? t.notifications.testSentServer
                    : testState === "local"
                      ? t.notifications.testSentLocal
                      : t.notifications.sendTest}
              </span>
            </button>
          </div>

          {/* Sub-Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTab("alerts")}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  tab === "alerts"
                    ? "bg-[#f5c518] text-[#09090d]"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {t.notifications.alertsTab} ({alerts.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("reminders")}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  tab === "reminders"
                    ? "bg-[#f5c518] text-[#09090d]"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {t.notifications.remindersTab} ({reminders.length})
              </button>
            </div>

            {tab === "alerts" && unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#f5c518] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>{t.notifications.markAllRead}</span>
              </button>
            )}
          </div>

          {/* Body List */}
          <div className="max-h-[min(18rem,calc(100dvh-20rem))] overflow-y-auto p-2.5 sm:max-h-72">
            {tab === "alerts" ? (
              alerts.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs leading-relaxed text-white/50">
                  {t.notifications.emptyAlerts}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {alerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        if (alert.url) onNavigateUrl(alert.url);
                        setOpen(false);
                      }}
                      className={`w-full rounded-xl p-3 text-left transition hover:bg-white/10 ${
                        alert.read
                          ? "bg-white/[0.02] text-white/75"
                          : "bg-[#f5c518]/10 text-white ring-1 ring-[#f5c518]/30"
                      }`}
                    >
                      <p className="text-xs font-extrabold">{alert.title}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-white/65">
                        {alert.body}
                      </p>
                    </button>
                  ))}
                </div>
              )
            ) : reminders.length === 0 ? (
              <p className="px-3 py-8 text-center text-xs leading-relaxed text-white/50">
                {t.notifications.emptyReminders}
              </p>
            ) : (
              <div className="space-y-2">
                {reminders.map((rem) => (
                  <div
                    key={`${rem.mediaType}-${rem.id}`}
                    className="flex items-center gap-2.5 rounded-xl bg-white/[0.04] p-2 ring-1 ring-white/8"
                  >
                    <img
                      src={rem.posterUrl}
                      alt={rem.title}
                      className="h-12 w-8 flex-shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">{rem.title}</p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                        <span className="inline-flex items-center gap-1 text-white/60">
                          <Calendar className="h-3 w-3 text-[#f5c518]" />
                          {rem.releaseDate}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-bold ${
                            rem.notified
                              ? "bg-emerald-400/20 text-emerald-300"
                              : "bg-[#f5c518]/18 text-[#f5c518]"
                          }`}
                        >
                          {rem.notified
                            ? t.notifications.releasedBadge
                            : t.notifications.pendingBadge}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveReminder(rem.mediaType, rem.id)}
                      title={t.notifications.removeReminder}
                      aria-label={t.notifications.removeReminder}
                      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-white/6 text-white/60 transition hover:bg-red-500/25 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
