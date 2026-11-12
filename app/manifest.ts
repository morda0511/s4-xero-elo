import type { MetadataRoute } from "next";

/** Macht die Seite als App installierbar (Startbildschirm): ohne Adressleiste, im eigenen Fenster. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Xero Academia",
    short_name: "Xero Academia",
    description: "ELO-Rangliste, Spielerprofile und Turniere der Xero-Academia-Crew.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "de",
    background_color: "#0b0d1c",
    theme_color: "#0b0d1c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
