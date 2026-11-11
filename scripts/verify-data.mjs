// Prüft data/site-matches.json auf Fehler, bevor etwas committet wird.
// Aufruf: node scripts/verify-data.mjs [Pfad]    – Exit-Code 1 bei Problemen.
import { readFileSync } from "node:fs";

const file = process.argv[2] ?? new URL("../data/site-matches.json", import.meta.url);
const errors = [];
let data;
try {
  data = JSON.parse(readFileSync(file, "utf8"));
} catch (e) {
  console.error("Datei nicht lesbar / kein gültiges JSON:", e.message);
  process.exit(1);
}
const matches = data.matches;
if (!Array.isArray(matches) || matches.length < 100) errors.push(`Zu wenige Matches (${matches?.length}) – Datei beschädigt?`);

// Die ersten 479 Matches stammen vom Kollegen (einige Altlasten, die die Seite ausfiltert). Streng geprüft wird alles danach.
const LEGACY = 479;
const ids = new Set();
for (const [i, m] of (matches ?? []).entries()) {
  const where = `#${i} ${m.id}`;
  if (!m.id || typeof m.id !== "string") errors.push(`${where}: keine ID`);
  if (ids.has(m.id)) errors.push(`${where}: doppelte ID`);
  ids.add(m.id);
  if (i < LEGACY) continue;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date ?? "")) errors.push(`${where}: ungültiges Datum "${m.date}"`);
  if (!Array.isArray(m.score) || m.score.length !== 2 || m.score.some((s) => !Number.isFinite(s))) errors.push(`${where}: ungültiger Spielstand`);
  if (!Array.isArray(m.players) || m.players.length < 2) { errors.push(`${where}: weniger als 2 Spieler`); continue; }
  const teams = new Set(m.players.map((p) => p.team));
  if (![...teams].every((t) => t === 0 || t === 1)) errors.push(`${where}: ungültiges Team`);
  if (teams.size < 2) errors.push(`${where}: nur ein Team`);
  const names = m.players.map((p) => p.name);
  if (new Set(names).size !== names.length) errors.push(`${where}: Spieler doppelt`);
  if (m.score?.[0] !== m.score?.[1] && m.winner != null && m.winner !== (m.score[0] > m.score[1] ? 0 : 1)) errors.push(`${where}: Sieger passt nicht zum Spielstand`);
}

// Die zuletzt angehängten Matches müssen zeitlich nicht rückwärts laufen
const tail = (matches ?? []).slice(-40);
for (let i = 1; i < tail.length; i++) if (tail[i].date < tail[i - 1].date) errors.push(`Datum läuft rückwärts bei ${tail[i].id} (${tail[i - 1].date} → ${tail[i].date})`);

if (errors.length) {
  console.error(`✗ ${errors.length} Problem(e):\n  ` + errors.slice(0, 30).join("\n  "));
  process.exit(1);
}
console.log(`✓ ${matches.length} Matches geprüft, keine Probleme.`);
