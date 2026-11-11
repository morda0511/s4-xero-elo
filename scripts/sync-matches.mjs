// Holt neue Matches der Crew vom eingeloggten Xero-Matchverlauf und fügt sie zu data/site-matches.json hinzu.
// Aufruf lokal:  node --env-file=.env.local scripts/sync-matches.mjs
// Braucht XERO_COOKIE (kompletter Cookie-Header eines eingeloggten xero.gg-Accounts).
import { readFileSync, writeFileSync } from "node:fs";

const CREW = (process.env.CREW ?? "Malena,Nebus.,Morda,ZeroO,-Darkstar,BickD4ckEnergy,Kesny,Aferdita,Troniix")
  .split(",").map((s) => s.trim()).filter(Boolean);
const COOKIE = process.env.XERO_COOKIE;
if (!COOKIE) { console.error("XERO_COOKIE fehlt."); process.exit(1); }

const FILE = new URL("../data/site-matches.json", import.meta.url);
const MAX_PAGES = 6; // pro Spieler max. 60 Matches zurück
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const crewSet = new Set(CREW.map((c) => c.toLowerCase()));
const F = { Goal: "goals", "Goal Assist": "assists", "Damage Dealt": "damage", "Total Score": "score", Kills: "kills", Deaths: "deaths", "Kills Assists": "killAssists", Suicides: "suicides", "Damage Received": "damageReceived", "Healing Provided": "healing", "Healing Received": "healingReceived", Rebound: "rebounds", Offense: "offense", "Offense Assist": "offenseAssists", Defense: "defense", "Defense Assist": "defenseAssists" };

async function getJson(path, tries = 4) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(`https://xero.gg${path}`, { headers: { cookie: COOKIE, accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; S4-Xero-ELO/1.0)", "x-requested-with": "XMLHttpRequest" } });
    const type = res.headers.get("content-type") ?? "";
    if (res.ok && type.includes("json")) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(1500 * (i + 1)); continue; }
    const body = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
    console.error(`Antwort: ${res.status} ${type} server=${res.headers.get("server") ?? "?"} cf-mitigated=${res.headers.get("cf-mitigated") ?? "-"} body="${body}"`);
    const hint =res.status === 400 || res.status === 401 || res.status === 403 || !type.includes("json") ? " – XERO_COOKIE ungültig oder abgelaufen?" : "";
    throw new Error(`HTTP ${res.status} bei ${path}${hint}`);
  }
  throw new Error(`Zu viele Versuche: ${path}`);
}

const data = JSON.parse(readFileSync(FILE, "utf8"));
const known = new Set(data.matches.flatMap((m) => [m.id, m.legacyId].filter(Boolean)));
const dateById = new Map(data.matches.map((m) => [m.id, m.date]));

// 1) Listen aller Crew-Spieler durchgehen, bis eine Seite nur noch Bekanntes enthält
const found = new Set();
const ends = {};
const order = {}; // pro Spieler: uids, neueste zuerst
for (const name of CREW) {
  order[name] = [];
  let cursor = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const state = (await getJson(`/player/${encodeURIComponent(name)}/matches/data${cursor ? `?i=${encodeURIComponent(cursor)}` : ""}`)).state;
    let unknown = 0;
    for (const m of state.matches) {
      order[name].push(m.uid);
      if (m.playerTime?.end) ends[m.uid] = m.playerTime.end;
      if (!known.has(m.uid)) { unknown++; if (m.modeName === "Touchdown") found.add(m.uid); }
    }
    if (!state.rowsMore || unknown === 0) break;
    cursor = state.lastMatchId;
    await sleep(500);
  }
  await sleep(500);
}
console.log(`Unbekannte Touchdown-Matches: ${found.size}`);

// 2) Datum schätzen: eigene Zeit, sonst nächster älterer bekannter Nachbar in einer Spielerliste, sonst heute
function dateFor(uid) {
  if (ends[uid]) return { date: ends[uid].slice(0, 10), estimated: false };
  for (const list of Object.values(order)) {
    const i = list.indexOf(uid);
    if (i < 0) continue;
    for (let j = i + 1; j < list.length; j++) {
      const d = ends[list[j]]?.slice(0, 10) ?? dateById.get(list[j]);
      if (d) return { date: d, estimated: true };
    }
  }
  return { date: new Date().toISOString().slice(0, 10), estimated: true };
}

// 3) Details holen, nur Matches mit mindestens 50 % Crew behalten
const parse = (rec) => Object.fromEntries(String(rec ?? "").split("<br>").map((l) => l.split(": ")).filter((x) => x[0]).map(([k, v]) => [k.trim(), parseFloat(v)]));
const added = [];
for (const uid of found) {
  try {
    const st = (await getJson(`/match/${uid}/data`)).state;
    const h = st.header, t = st.overview.teams;
    const side = (arr, team) => arr.map((p) => {
      const r = parse(p.record);
      const o = { name: p.name, team, playtime: h.playtimeSeconds };
      for (const [k, v] of Object.entries(F)) o[v] = Math.round((r[k] ?? p.stats?.[v] ?? 0) * 100) / 100;
      o.tags = [];
      return o;
    });
    const players = [...side(t.alpha, 0), ...side(t.beta, 1)];
    const crewCount = players.filter((p) => crewSet.has(p.name.toLowerCase())).length;
    if (crewCount * 2 < players.length) continue; // Pub-Match mit Fremden
    const { date, estimated } = dateFor(uid);
    added.push({
      id: uid, source: "xero", date, ...(estimated ? { dateEstimated: true } : {}), seenAt: new Date().toISOString(),
      map: h.map.name, durationSec: h.playtimeSeconds, score: [h.score.alpha, h.score.beta],
      winner: h.score.alpha > h.score.beta ? 0 : h.score.beta > h.score.alpha ? 1 : null, players,
    });
  } catch (e) {
    console.log(`Match ${uid}: ${e.message}`);
  }
  await sleep(600);
}

if (!added.length) { console.log("Keine neuen Crew-Matches."); process.exit(0); }
// Älteste zuerst anhängen (Listen sind neueste zuerst)
added.reverse();
data.matches.push(...added);
writeFileSync(FILE, JSON.stringify(data));
console.log(`${added.length} neue Crew-Matches gespeichert (gesamt ${data.matches.length}).`);
