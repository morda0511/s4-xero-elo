// Holt neue Crew-Matches über die offizielle Xero-API und hängt sie an data/site-matches.json an.
// Aufruf lokal:  node --env-file=.env.local scripts/sync-matches-api.mjs          (speichert)
//                DRY=1 node --env-file=.env.local scripts/sync-matches-api.mjs     (nur anzeigen)
//
// /api/match/player/<Name>?players=1 liefert die letzten 25 Matches eines Spielers inkl. aller Mitspieler
// mit Kills, Toden, Schaden, Score, Spielzeit usw. (so macht es auch das Dashboard des Kollegen).
// Es zählen nur Touchdown-Matches, in denen AUSSCHLIESSLICH Crew-Mitglieder spielen.
// Die API liefert kein Datum: neue Matches bekommen den heutigen Tag (der Sync läuft alle 15 Minuten).
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const CREW = process.env.CREW
  ? process.env.CREW.split(",").map((s) => s.trim()).filter(Boolean)
  : JSON.parse(readFileSync(new URL("../data/crew.json", import.meta.url), "utf8")).crew;
const ALIASES = { Nebus: "Nebus.", Darkstar: "-Darkstar", BicKD4ckEnergy: "BickD4ckEnergy" };
const canon = (n) => ALIASES[n] ?? n;
const crewSet = new Set(CREW.map((c) => c.toLowerCase()));
const { XERO_API_KEY, XERO_API_SECRET } = process.env;
if (!XERO_API_KEY || !XERO_API_SECRET) { console.error("XERO_API_KEY / XERO_API_SECRET fehlen."); process.exit(1); }
const DRY = process.env.DRY === "1";
const FILE = process.env.DATA_FILE ? pathToFileURL(process.env.DATA_FILE) : new URL("../data/site-matches.json", import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch(`https://xero.gg${path}`, { headers: { "x-api-access-key-id": XERO_API_KEY, "x-api-secret-access-key": XERO_API_SECRET, accept: "application/json" } });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    if (res.ok && json?.matches) return json;
    if (/try again/i.test(json?.text ?? "") || res.status === 429 || res.status >= 500) { await sleep(3000 * (i + 1)); continue; }
    throw new Error(`HTTP ${res.status} bei ${path}: ${text.replace(/\s+/g, " ").slice(0, 160)}`);
  }
  throw new Error(`Zu viele Versuche: ${path}`);
}

// Wer früh aus einem Match fliegt, fehlt in der Spielerliste des Matches, steht aber in seiner eigenen Match-Liste.
// Deshalb: Crew-Mitglieder, deren Liste das Match enthält, die aber nicht in den Match-Spielern stehen = Ragequit.
const listedBy = new Map(); // uid -> Namen der Crew-Spieler, in deren Liste das Match steht
const leaversOf = (uid, names) => [...(listedBy.get(uid) ?? [])].filter((n) => !names.includes(n));

const toMatch = (m) => ({
  id: m.uid, source: "xero", map: m.map?.name ?? null, durationSec: m.playtime,
  score: [m.score?.alpha ?? 0, m.score?.beta ?? 0],
  winner: (() => { const w = new Set(m.players.filter((p) => p.won).map((p) => (p.team.id === 1 ? 0 : 1))); return w.size === 1 ? [...w][0] : null; })(),
  players: m.players.map((p) => {
    const s = p.stats;
    return {
      name: canon(p.name), team: p.team.id === 1 ? 0 : 1, playtime: p.playtime,
      goals: s.goal, assists: s.goalAssist, damage: s.damageDealt, score: s.totalScore, kills: s.kills, deaths: s.deaths,
      killAssists: s.killAssists, suicides: s.suicides, damageReceived: s.damageReceived, healing: s.healingProvided,
      healingReceived: s.healingReceived, rebounds: s.rebound, offense: s.offense, offenseAssists: s.offenseAssist,
      defense: s.defense, defenseAssists: s.defenseAssist, apiAssists: s.assists, tags: p.tags ?? [],
    };
  }),
  ...(leaversOf(m.uid, m.players.map((p) => canon(p.name))).length ? { leavers: leaversOf(m.uid, m.players.map((p) => canon(p.name))) } : {}),
});

const data = JSON.parse(readFileSync(FILE, "utf8"));
const known = new Set(data.matches.flatMap((m) => [m.id, m.legacyId].filter(Boolean)));

const fetched = new Map(); // uid -> API-Match
const chains = []; // pro Spieler: Gruppen-Match-IDs, älteste zuerst
const tail = []; // IDs, die in einer Liste NACH einem bekannten Match stehen (= älter als Bekanntes)
for (const name of CREW) {
  const { matches } = await api(`/api/match/player/${encodeURIComponent(name)}?players=1&limit=25`);
  for (const m of matches) { if (!listedBy.has(m.uid)) listedBy.set(m.uid, new Set()); listedBy.get(m.uid).add(canon(name)); }
  const group = matches.filter((m) => m.mode?.name === "Touchdown" && (m.players?.length ?? 0) >= 2 && m.players.every((p) => crewSet.has(canon(p.name).toLowerCase())));
  let seenKnown = false;
  for (const m of group) {
    if (known.has(m.uid)) { seenKnown = true; continue; }
    if (seenKnown) tail.push(m.uid); // älter als ein bekanntes Match: Lücke, nicht "neu"
    fetched.set(m.uid, m);
  }
  chains.push(group.map((m) => m.uid).reverse());
  await sleep(3000);
}

const tailSet = new Set(tail);
const newIds = [...fetched.keys()].filter((u) => !known.has(u) && !tailSet.has(u));
const gaps = [...fetched.keys()].filter((u) => !known.has(u) && tailSet.has(u));

// Chronologische Reihenfolge der neuen Matches aus den Teil-Reihenfolgen (einfache topologische Sortierung)
const first = new Map();
for (const c of chains) for (const u of c) if (!first.has(u)) first.set(u, first.size);
const succ = new Map(newIds.map((u) => [u, new Set()]));
const indeg = new Map(newIds.map((u) => [u, 0]));
// Kante nur hinzufügen, wenn sie keinen Widerspruch (Kreis) erzeugt – die API liefert manchmal Duplikate
const reaches = (from, to) => {
  const stack = [from], seen = new Set();
  while (stack.length) {
    const n = stack.pop();
    if (n === to) return true;
    if (!seen.has(n)) { seen.add(n); stack.push(...succ.get(n)); }
  }
  return false;
};
for (const c of chains) {
  const ids = [...new Set(c.filter((u) => succ.has(u)))]; // Duplikate entfernen
  for (let i = 0; i + 1 < ids.length; i++) {
    const [x, y] = [ids[i], ids[i + 1]];
    if (x !== y && !succ.get(x).has(y) && !reaches(y, x)) { succ.get(x).add(y); indeg.set(y, indeg.get(y) + 1); }
  }
}
const order = [];
const ready = newIds.filter((u) => indeg.get(u) === 0).sort((a, b) => first.get(a) - first.get(b));
while (ready.length) {
  const u = ready.shift();
  order.push(u);
  for (const s of succ.get(u)) { indeg.set(s, indeg.get(s) - 1); if (indeg.get(s) === 0) ready.push(s); }
  ready.sort((a, b) => first.get(a) - first.get(b));
}
for (const u of newIds) if (!order.includes(u)) order.push(u); // Widersprüche: Rest hinten anfügen

// Datum: heute (Berliner Zeit); ein Match ist beim Sync höchstens ~20 Minuten alt
const berlin = (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(d);
const date = berlin(new Date(Date.now() - 20 * 60 * 1000));
const added = order.map((u) => ({ ...toMatch(fetched.get(u)), date, seenAt: new Date().toISOString() }));

// Bereits gespeicherte Matches nachtragen, bei denen jemand früh raus ist (nur wenn noch nicht eingetragen)
const backfill = [];
for (const m of data.matches) {
  if (m.leavers || !listedBy.has(m.id)) continue;
  const names = m.players.map((p) => canon(p.name));
  const lv = leaversOf(m.id, names).filter((n) => crewSet.has(n.toLowerCase()));
  if (lv.length) backfill.push({ m, lv });
}
for (const b of backfill) console.log(`  Ragequit nachgetragen: ${b.m.id} ${b.m.date} ${b.m.score.join(":")}  ->  ${b.lv.join(", ")}`);

console.log(`Neue Crew-Matches: ${added.length}${gaps.length ? `  (+${gaps.length} ältere Lücken-Matches übersprungen: ${gaps.join(", ")})` : ""}`);
for (const m of added) console.log(`  ${m.id} ${m.score.join(":")} ${m.players.length} Spieler  ${m.players.map((p) => `${p.name} ${p.kills}/${p.deaths}`).join(", ")}`);
if (DRY || (!added.length && !backfill.length)) process.exit(0);
for (const b of backfill) b.m.leavers = b.lv;

// Sicherheitsprüfung vor dem Speichern: nur plausible, noch nicht vorhandene Matches
const ok = added.filter((m) => {
  const teams = new Set(m.players.map((p) => p.team));
  const good = !known.has(m.id) && m.players.length >= 2 && teams.size === 2 && m.score.every(Number.isFinite) && m.players.every((p) => Number.isFinite(p.kills) && Number.isFinite(p.deaths));
  if (!good) console.error(`  ! Match ${m.id} verworfen (unplausibel)`);
  return good;
});
if (ok.length !== added.length) { console.error("Abbruch: unplausible Matches gefunden – nichts gespeichert."); process.exit(1); }
const before = data.matches.length;
data.matches.push(...ok);
if (data.matches.length !== before + ok.length || new Set(data.matches.map((m) => m.id)).size !== data.matches.length) { console.error("Abbruch: Doppelte IDs – nichts gespeichert."); process.exit(1); }
// atomar schreiben: erst Temp-Datei, dann umbenennen (kaputte Datei bei Absturz unmöglich)
const tmp = new URL(FILE.href + ".tmp");
writeFileSync(tmp, JSON.stringify(data));
renameSync(tmp, FILE);
console.log(`Gespeichert (gesamt ${data.matches.length}).`);
