"use client";

import { useEffect, useState } from "react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Kleiner "App"-Knopf (nur auf dem Handy sichtbar): installiert die Seite als App.
 * Android/Chrome/Opera: nutzt den Installationsdialog des Browsers. iPhone/Safari: zeigt die Anleitung (Teilen → Zum Home-Bildschirm).
 * Verschwindet, sobald die App läuft oder installiert wurde.
 */
export function InstallButton() {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(true); // bis geprüft: nichts anzeigen
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!deferred && !ios)) return null;

  const click = async () => {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === "accepted") setInstalled(true);
      setDeferred(null);
    } else {
      setHint((h) => !h);
    }
  };

  return (
    <>
      <button type="button" className="install-btn" onClick={click} aria-label="Als App installieren">
        <span aria-hidden="true">⤓</span> App
      </button>
      {hint && (
        <div className="install-hint" role="dialog">
          <b>Als App speichern</b>
          <p>
            Tippe unten in Safari auf <b>Teilen</b> (Quadrat mit Pfeil) und wähle dann <b>„Zum Home-Bildschirm“</b>.
          </p>
          <button type="button" onClick={() => setHint(false)}>
            Verstanden
          </button>
        </div>
      )}
    </>
  );
}
