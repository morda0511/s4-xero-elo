import { readdirSync } from "node:fs";
import path from "node:path";
import manifest from "./media.generated.json";

const EXT = /.(png|jpe?g|webp)$/i;
const norm = (s: string) => s.toLowerCase().replace(/[.]+$/, ""); // "Nebus." und "Nebus" sind derselbe Dateiname

/** Banner-Dateien (live, solange es das Dateisystem gibt – lokal), sonst die beim Build erzeugte Liste. */
function banners(): Record<string, string> {
  try {
    const out: Record<string, string> = {};
    for (const f of readdirSync(path.join(process.cwd(), "public", "banners"))) if (EXT.test(f)) out[norm(f.replace(EXT, ""))] = f;
    if (Object.keys(out).length) return out;
  } catch {
    /* auf Vercel nicht vorhanden */
  }
  return (manifest as { banners: Record<string, string> }).banners ?? {};
}

/** Banner eines Spielers (Dateiname = Spielername), falls vorhanden. */
export function profileMedia(name: string): { banner: string | null } {
  const b = banners()[norm(name)];
  return { banner: b ? `/banners/${encodeURIComponent(b)}` : null };
}
