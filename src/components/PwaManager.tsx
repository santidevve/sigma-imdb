"use client";

import { useEffect, useState } from "react";
import { Download, Share, Smartphone, WifiOff, X } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { LanguageCode } from "@/lib/types";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_INSTALL_KEY = "sigmaimdb_pwa_dismissed_v1";

interface PwaManagerProps {
  lang: LanguageCode;
  hasMiniPlayer: boolean;
}

export function PwaManager({ lang, hasMiniPlayer }: PwaManagerProps) {
  const t = UI_TEXT[lang];
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    // 1. Register Service Worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    // 2. Online / Offline listener
    const syncNetwork = () => setIsOffline(!navigator.onLine);
    Promise.resolve().then(syncNetwork);
    window.addEventListener("online", syncNetwork);
    window.addEventListener("offline", syncNetwork);

    // 3. Check install prompt eligibility (Android / Chrome / iOS Safari)
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

    let wasDismissed = false;
    try {
      wasDismissed = localStorage.getItem(DISMISS_INSTALL_KEY) === "true";
    } catch {}

    Promise.resolve().then(() => {
      setDismissed(wasDismissed || isStandalone);
      if (!isStandalone && !wasDismissed) {
        const ua = navigator.userAgent.toLowerCase();
        const isIos = /iphone|ipad|ipod/.test(ua);
        const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
        if (isIos && isSafari) {
          setShowIosGuide(true);
        }
      }
    });

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      if (!wasDismissed && !isStandalone) {
        setDismissed(false);
      }
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setShowIosGuide(false);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("online", syncNetwork);
      window.removeEventListener("offline", syncNetwork);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShowIosGuide(false);
    try {
      localStorage.setItem(DISMISS_INSTALL_KEY, "true");
    } catch {}
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  };

  const showInstallBanner = !dismissed && (Boolean(deferredPrompt) || showIosGuide);

  return (
    <>
      {/* Offline Indicator Pill */}
      {isOffline && (
        <div className="fixed inset-x-0 top-20 z-40 flex justify-center px-4 pointer-events-none">
          <div className="glass-pill pointer-events-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-[#f5c518] shadow-xl ring-1 ring-[#f5c518]/40">
            <WifiOff className="h-3.5 w-3.5" />
            <span>{t.pwa.offlineBanner}</span>
          </div>
        </div>
      )}

      {/* Install App Banner (Android/Desktop prompt or iOS Safari guide) */}
      {showInstallBanner && !hasMiniPlayer && (
        <div className="fixed bottom-20 left-3 right-3 z-30 mx-auto max-w-sm md:bottom-4 md:left-4 md:right-auto md:mx-0">
          <div className="glass-panel flex items-start gap-3 rounded-2xl p-3.5 shadow-2xl ring-1 ring-[#f5c518]/40">
            <div className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#f5c518] text-[#09090d]">
              {deferredPrompt ? (
                <Smartphone className="h-5 w-5" />
              ) : (
                <Share className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-extrabold text-white">
                {deferredPrompt ? t.pwa.installTitle : t.pwa.iosTitle}
              </p>
              <p className="text-[11px] leading-relaxed text-white/70">
                {deferredPrompt ? t.pwa.installDesc : t.pwa.iosDesc}
              </p>
              {deferredPrompt && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#f5c518] px-3.5 py-1.5 text-xs font-extrabold text-[#09090d] shadow-md shadow-[#f5c518]/25 transition hover:bg-[#ffcf2e]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.pwa.installButton}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label={t.pwa.dismiss}
              className="text-white/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
