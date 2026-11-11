/**
 * Importiert Matches aus einer JSON-Datei direkt in die Datenbank.
 *   npm run import -- matches.json
 * Format: siehe examples/matches.example.json
 */
import { readFileSync } from "node:fs";
import { sql, upsertMatches } from "../lib/db";
import { parseMatches } from "../lib/validate";

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Aufruf: npm run import -- <datei.json>");
  const { matches, errors } = parseMatches(JSON.parse(readFileSync(file, "utf8")));
  errors.forEach((e) => console.warn("⚠", e));
  const n = await upsertMatches(matches, "import");
  console.log(`${n} Matches importiert.`);
  await sql().end();
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
