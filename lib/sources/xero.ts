import type { Match } from "../types";
import { parseMatches } from "../validate";

/**
 * Xero-Sync (xero.gg)
 * ====================
 * xero.gg zeigt den Matchverlauf nur eingeloggt (/player/<Name>/matches).
 * Wie genau die Seite die Daten lädt, ist nicht öffentlich dokumentiert.
 * Deshalb ist dieser Teil bewusst in zwei Modi gebaut:
 *
 * 1) JSON-Modus (empfohlen): Im Browser auf xero.gg F12 → Network → Fetch/XHR
 *    die Anfrage finden, die die Matches liefert. Deren URL als XERO_MATCHES_URL
 *    eintragen, mit {player} als Platzhalter, z. B.
 *    https://xero.gg/api/player/{player}/matches
 *    Danach in `mapRawMatch` unten die Feldnamen anpassen.
 *
 * 2) HTML-Modus: Wenn es keine JSON-Anfrage gibt, liest `extractEmbeddedJson`
 *    eingebettete Daten (z. B. __NEXT_DATA__) aus dem HTML. Reicht das nicht,
 *    muss ein HTML-Parser ergänzt werden.
 *
 * Login: XERO_COOKIE = der komplette Cookie-Header eines eingeloggten Accounts
 * (F12 → Network → beliebige xero.gg-Anfrage → Request Headers → cookie).
 * Am besten einen eigenen Account dafür nutzen und vorher beim Xero-Team fragen.
 */

const UA = "Mozilla/5.0 (compatible; S4-Xero-ELO/1.0)";

/** `crew`: wird genutzt, wenn XERO_PLAYERS leer ist – dann werden die Matchverläufe aller Crew-Mitglieder abgefragt. */
export async function syncFromXero(crew: string[] = []): Promise<{ matches: Match[]; errors: string[] }> {
  const fromEnv = (process.env.XERO_PLAYERS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const players = fromEnv.length ? fromEnv : crew;
  const cookie = process.env.XERO_COOKIE;
  if (!players.length) return { matches: [], errors: ["Keine Spieler: Crew im Admin eintragen oder XERO_PLAYERS setzen"] };
  if (!cookie) return { matches: [], errors: ["XERO_COOKIE fehlt"] };

  const template = process.env.XERO_MATCHES_URL ?? "https://xero.gg/player/{player}/matches";
  const byId = new Map<string, Match>();
  const errors: string[] = [];

  for (const player of players) {
    const url = template.replace("{player}", encodeURIComponent(player));
    try {
      const res = await fetch(url, { headers: { cookie, "user-agent": UA, accept: "application/json, text/html" }, cache: "no-store" });
      if (!res.ok) {
        errors.push(`${player}: HTTP ${res.status}`);
        continue;
      }
      const type = res.headers.get("content-type") ?? "";
      const text = await res.text();
      if (/signed in to view/i.test(text)) {
        errors.push(`${player}: nicht eingeloggt – XERO_COOKIE abgelaufen?`);
        continue;
      }
      const raw = type.includes("json") ? JSON.parse(text) : extractEmbeddedJson(text);
      if (!raw) {
        errors.push(`${player}: keine Matchdaten gefunden – XERO_MATCHES_URL bzw. Parser anpassen (siehe lib/sources/xero.ts)`);
        continue;
      }
      const list: unknown[] = Array.isArray(raw) ? raw : (raw.matches ?? raw.data ?? raw.items ?? []);
      const parsed = parseMatches(list.map(mapRawMatch).filter(Boolean));
      parsed.matches.forEach((m) => byId.set(m.id, m));
      errors.push(...parsed.errors.map((e) => `${player}: ${e}`));
      await new Promise((r) => setTimeout(r, 400)); // Server schonen
    } catch (e) {
      errors.push(`${player}: ${(e as Error).message}`);
    }
  }
  const onlyTD = process.env.XERO_ONLY_TD !== "false";
  const matches = [...byId.values()].filter((m) => !onlyTD || /td|touch/i.test(m.mode ?? "TD"));
  return { matches, errors };
}

/**
 * HIER ANPASSEN: wandelt ein Match aus der Xero-Antwort in unser Format um.
 * Die Feldnamen unten sind Vermutungen und müssen an die echte Antwort angepasst werden.
 */
function mapRawMatch(r: any): unknown {
  if (!r) return null;
  const players = r.players ?? r.participants ?? [];
  return {
    id: `xero-${r.id ?? r.matchId ?? r.match_id}`,
    playedAt: r.playedAt ?? r.date ?? r.endTime ?? r.created_at,
    map: r.map ?? r.mapName ?? null,
    mode: r.mode ?? r.gameMode ?? "TD",
    scoreA: r.scoreA ?? r.score?.alpha ?? r.alphaScore,
    scoreB: r.scoreB ?? r.score?.beta ?? r.betaScore,
    players: players.map((p: any) => ({
      name: p.name ?? p.nickname ?? p.username,
      team: p.team === "A" || /alpha|red|^0$/i.test(String(p.team)) ? "A" : "B",
      score: p.score ?? p.points ?? 0,
      kills: p.kills ?? null,
      deaths: p.deaths ?? null,
      touchdowns: p.touchdowns ?? p.td ?? p.goals ?? null,
    })),
  };
}

function extractEmbeddedJson(html: string): any | null {
  const next = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (next) {
    try {
      const data = JSON.parse(next[1]);
      return findMatchArray(data);
    } catch {
      /* ignorieren */
    }
  }
  return null;
}

/** Sucht rekursiv das erste Array, das wie eine Match-Liste aussieht. */
function findMatchArray(o: any, depth = 0): any[] | null {
  if (!o || depth > 8) return null;
  if (Array.isArray(o) && o.length && typeof o[0] === "object" && ("players" in o[0] || "participants" in o[0])) return o;
  if (typeof o === "object") for (const v of Object.values(o)) {
    const f = findMatchArray(v, depth + 1);
    if (f) return f;
  }
  return null;
}
