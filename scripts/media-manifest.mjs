// Erzeugt lib/media.generated.json aus public/banners (Dateiname = Spielername).
// Läuft automatisch vor "dev" und "build". Auf Vercel liegen die Bilder nicht im Server-Dateisystem, deshalb diese Liste.
import { readdirSync, writeFileSync } from "node:fs";

const EXT = /\.(png|jpe?g|webp)$/i;
const scan = (dir) => {
  const out = {};
  try {
    for (const f of readdirSync(new URL(`../public/${dir}/`, import.meta.url))) {
      if (EXT.test(f)) out[f.replace(EXT, "").toLowerCase().replace(/[.]+$/, "")] = f;
    }
  } catch {}
  return out;
};
const manifest = { banners: scan("banners") };
writeFileSync(new URL("../lib/media.generated.json", import.meta.url), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Medien: ${Object.keys(manifest.banners).length} Banner`);
