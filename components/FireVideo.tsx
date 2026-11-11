/**
 * Echtes Feuer-Video (Schwarz = unsichtbar durch mix-blend-mode: screen) über dem oberen Rand der Karte.
 * Datei: public/fire.mp4 (12 s Schleife, ohne Ton). Wichtig: Kein Vorfahre darf einen eigenen Stacking-Context
 * erzeugen (z. B. transform), sonst wird das Schwarz sichtbar – siehe .pod-cell / .hero in globals.css.
 */
export function FireVideo() {
  return (
    <video className="fire-video" src="/fire.mp4" autoPlay loop muted playsInline preload="auto" aria-hidden="true" tabIndex={-1} />
  );
}
