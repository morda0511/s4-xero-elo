// Holt neue Crew-Matches über die offizielle Xero-API (/api/match/player/<Name>) – ohne Login-Cookie.
// Aufruf lokal:  node --env-file=.env.local scripts/sync-matches-api.mjs          (speichert)
//                DRY=1 node --env-file=.env.local scripts/sync-matches-api.mjs     (nur anzeigen)
//
// Die API liefert pro Match: Endstand, Karte, Spielzeit und ob der abgefragte Spieler gewonnen hat.
// Daraus ergibt sich, in welchem Team jeder Crew-Spieler war. Nicht enthalten: Kills, Score, Schaden
// und der Zeitpunkt. Solche "lite"-Matches zählen fürs ELO (Sieg/Niederlage + Team-Schnitt).
import { readFileSync, writeFileSync } from "node:fs";

const CREW = (process.env.CREW ?? "Malena,Nebus.,Morda,ZeroO,-Darkstar,BickD4ckEnergy,Kesny,Aferdita,Troniix")
  .split(",").map((s) => s.trim()).filter(Boolean);
const { XERO_API_KEY, XERO_API_SECRET } = process.env;
if (!XERO_API_KEY || !XERO_API_SECRET) { console.error("XERO_API_KEY / XERO_API_SECRET fehlen."); process.exit(1); }
const DRY = process.env.DRY === "1";
const LIMIT = 25; // mehr gibt die API nicht zurück
const FILE = new URL("../data/site-matches.json", import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch(`https://xero.gg${path}`, { headers: { "x-api-access-key-id": XERO_API_KEY, "x-api-secret-access-key": XERO_API_SECRET, accept: "application/json" } });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    if (res.ok && json) return json;
    if (/try again/i.test(json?.text ?? "") || res.status === 429 || res.status >= 500) { await sleep(2500 * (i + 1)); continue; }
    const body = text.replace(/\s+/g, " ").slice(0, 160);
    throw new Error(`HTTP ${res.status} bei ${path}: ${body}`);
  }
  throw new Error(`Zu viele Versuche: ${path}`);
}

const data = JSON.parse(readFileSync(FILE, "utf8"));
const known = new Set(data.matches.flatMap((m) => [m.id, m.legacyId].filter(Boolean)));

// uid -> { match, players: [{ name, won }] }
const seen = new Map();
for (const name of CREW) {
  const { matches } = await api(`/api/match/player/${encodeURIComponent(name)}?limit=${LIMIT}`);
  for (const m of matches) {
    if (known.has(m.uid) || m.mode?.abbreviation !== "TD") continue;
    if (!seen.has(m.uid)) seen.set(m.uid, { match: m, players: [] });
    seen.get(m.uid).players.push({ name, won: m.won });
  }
  await sleep(2200);
}

const today = new Date().toISOString().slice(0, 10);
const added = [];
for (const { match: m, players } of seen.values()) {
  const { alpha, beta } = m.score;
  if (alpha === beta) continue; // Unentschieden: Team nicht ableitbar
  const winnerTeam = alpha > beta ? 0 : 1;
  const rows = players.map((p) => ({ name: p.name, team: p.won === 1 ? winnerTeam : 1 - winnerTeam }));
  const a = rows.filter((r) => r.team === 0).length;
  const b = rows.length - a;
  if (a !== b || a < 2) continue; // nur ausgeglichene Crew-Matches (mind. 2v2)
  added.push({
    id: m.uid, source: "api", lite: true, date: today, dateEstimated: true, seenAt: new Date().toISOString(),
    map: m.map?.name ?? null, durationSec: m.playtime, score: [alpha, beta], winner: winnerTeam,
    players: rows.map((r) => ({ name: r.name, team: r.team, playtime: m.playtime, goals: null, assists: null, damage: null, score: null, kills: null, deaths: null })),
  });
}

console.log(`Gesehen: ${seen.size} unbekannte TD-Matches, übernommen: ${added.length}`);
for (const m of added) console.log(`  ${m.id}  ${m.score.join(":")}  ${m.map}  ${m.durationSec}s  ${m.players.map((p) => `${p.name}(${p.team ? "B" : "A"})`).join(" ")}`);
if (!added.length || DRY) process.exit(0);
added.reverse(); // Listen sind neueste zuerst
data.matches.push(...added);
writeFileSync(FILE, JSON.stringify(data));
console.log(`Gespeichert (gesamt ${data.matches.length}).`);
