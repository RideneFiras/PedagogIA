"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

/* ─────────────────────────────────────────────────────────────────────────────
 * <InstallPrompt> — Phase 1.5.K "Add to home screen" banner.
 *
 * Behaviour:
 *   - Listens for the `beforeinstallprompt` event (Chrome / Edge / Android).
 *     Safari (iOS) doesn't fire it — we render `null` there for v1. A
 *     dedicated iOS hint ("Tape Partager → Sur l'écran d'accueil") is a
 *     v2-polishable item.
 *   - Trigger heuristic: show after the user's 2nd distinct session. Each
 *     JS load increments `localStorage["pedagogia.session-count"]` once
 *     (guarded with a per-tab `sessionStorage` flag so refreshes don't
 *     double-count within the same tab).
 *   - On dismiss ("Plus tard" or the explicit ×) we persist
 *     `localStorage["pedagogia.pwa.dismissed"] = "1"` and never show again.
 *   - On accept we call `prompt.prompt()` then await `prompt.userChoice`.
 *     Either outcome ends the banner — Chrome won't re-fire the event in
 *     this session, so dismissing the native dialog effectively dismisses
 *     the banner too.
 *   - Hidden when the app is already installed (display-mode: standalone).
 *
 * Visual: bottom-of-viewport sheet, mobile-first, mounted ABOVE the bottom
 * tab bar (bottom-20). On desktop it sits in the bottom-right corner.
 * ────────────────────────────────────────────────────────────────────────── */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const SESSION_COUNT_KEY = "pedagogia.session-count";
const SESSION_FLAG_KEY = "pedagogia.session-counted";
const DISMISSED_KEY = "pedagogia.pwa.dismissed";
const MIN_SESSIONS = 2;

export function InstallPrompt() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  // Session counter — increments once per tab JS-load, persisted across tabs
  // via localStorage. Idempotent inside a single tab via sessionStorage.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (sessionStorage.getItem(SESSION_FLAG_KEY) === "1") return;
      const prev = parseInt(localStorage.getItem(SESSION_COUNT_KEY) ?? "0", 10) || 0;
      localStorage.setItem(SESSION_COUNT_KEY, String(prev + 1));
      sessionStorage.setItem(SESSION_FLAG_KEY, "1");
    } catch {
      // Storage may be disabled — banner just won't show, that's fine.
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Already installed? Bail.
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      // iOS Safari quirk — older versions expose this:
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    // Permanently dismissed? Bail.
    try {
      if (localStorage.getItem(DISMISSED_KEY) === "1") return;
    } catch {
      return;
    }

    const onBeforeInstall = (e: Event) => {
      // Stash the event — calling `prompt()` later is the only way to
      // re-surface the native install dialog.
      e.preventDefault();
      const evt = e as BeforeInstallPromptEvent;

      let sessions = 0;
      try {
        sessions = parseInt(localStorage.getItem(SESSION_COUNT_KEY) ?? "0", 10) || 0;
      } catch {
        sessions = 0;
      }
      if (sessions < MIN_SESSIONS) return;

      setPrompt(evt);
      setVisible(true);
    };

    const onInstalled = () => {
      // App was installed — hide the banner and don't show again.
      try {
        localStorage.setItem(DISMISSED_KEY, "1");
      } catch {
        // ignore
      }
      setVisible(false);
      setPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
    setVisible(false);
    setPrompt(null);
  };

  const accept = async () => {
    if (!prompt) return;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      // ignore
    } finally {
      // Native dialog has been shown — Chrome won't fire the event again
      // this session. Treat as a dismissal so the banner doesn't linger.
      setVisible(false);
      setPrompt(null);
    }
  };

  if (!visible || !prompt) return null;

  return (
    <div
      role="dialog"
      aria-labelledby="pwa-install-title"
      aria-describedby="pwa-install-desc"
      className="fixed inset-x-3 bottom-20 lg:left-auto lg:right-6 lg:bottom-6 lg:w-[360px] z-50"
    >
      <div className="card p-4 shadow-2xl border border-primary/30 bg-surface/95 backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary/15 text-primary">
            <Download className="w-5 h-5" strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="pwa-install-title" className="text-h3 text-white mb-1">
              Installe Pedagog'IA sur ton téléphone
            </h2>
            <p id="pwa-install-desc" className="text-caption text-text-muted mb-3">
              Accès direct depuis l'écran d'accueil, sans passer par le navigateur.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={accept}
                className="btn-primary text-sm h-10 px-4 min-h-[44px]"
              >
                Installer
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="text-sm text-text-muted hover:text-white px-3 h-10 min-h-[44px] underline-offset-4 hover:underline"
              >
                Plus tard
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Fermer"
            className="shrink-0 -mr-1 -mt-1 p-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-text-muted hover:text-white"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </div>
  );
}
