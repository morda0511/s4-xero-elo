// Holt Level + Charaktere (Items, Waffen) der Crew über die Xero-API und speichert sie in data/loadouts.json.
// Aufruf: node --env-file=.env.local scripts/fetch-loadouts.mjs
import { readFileSync, writeFileSync } from "node:fs";

const CREW = ["Malena", "Nebus.", "Morda", "ZeroO", "-Darkstar", "BickD4ckEnergy", "Kesny", "Aferdita", "Troniix", "Tess1509", "Anbuu"];
const { XERO_API_KEY, XERO_API_SECRET } = process.env;
if (!XERO_API_KEY || !XERO_API_SECRET) throw new Error("XERO_API_KEY / XERO_API_SECRET fehlen in .env.local");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slim = (it) => (it ? { name: it.name, icon: it.icon, rarity: it.rarity?.color ?? null } : null);
const out = {};

for (const name of CREW) {
  const res = await fetch(`https://xero.gg/api/player/${encodeURIComponent(name)}`, {
    headers: { "x-api-access-key-id": XERO_API_KEY, "x-api-secret-access-key": XERO_API_SECRET },
  });
  const json = await res.json().catch(() => null);
  if (!json?.player) {
    console.log(`${name}: Fehler ${res.status} ${JSON.stringify(json)}`);
    await sleep(3000);
    continue;
  }
  const p = json.player;
  out[name] = {
    level: p.progression?.level?.value ?? null,
    characters: p.characters.map((c) => ({
      slot: c.slot,
      gender: c.gender?.name ?? null,
      items: Object.fromEntries(Object.entries(c.items).map(([k, v]) => [k, slim(v)])),
    })),
  };
  console.log(`${name}: Level ${out[name].level}, ${out[name].characters.length} Charaktere`);
  await sleep(2500);
}

const target = new URL("../data/loadouts.json", import.meta.url);
let old = null;
try { old = JSON.parse(readFileSync(target, "utf8")).players; } catch {}
// Spieler, bei denen die Abfrage schiefging, behalten ihren alten Stand
const merged = { ...(old ?? {}), ...out };
if (old && JSON.stringify(old) === JSON.stringify(merged)) {
  console.log("Keine Änderungen.");
} else {
  writeFileSync(target, JSON.stringify({ fetchedAt: new Date().toISOString(), players: merged }));
  console.log("Gespeichert: data/loadouts.json");
}
