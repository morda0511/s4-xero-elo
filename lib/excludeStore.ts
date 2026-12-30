import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { gh, githubConfigured } from "./crewStore";

/**
 * Entfernte Matches (z. B. Challenge-Runden) stehen als ID-Liste in data/excluded.json.
 * Die Matchdaten selbst bleiben erhalten, man kann ein Match also jederzeit zurückholen.
 * Live wird die Datei per GitHub-API geändert (wie die Crew), lokal beim Entwickeln direkt auf der Platte.
 */
const FILE = "data/excluded.json";
const local = () => path.join(process.cwd(), FILE);
const useLocal = () => process.env.NODE_ENV === "development";
const toText = (ids: string[]) => JSON.stringify({ excluded: ids }, null, 2) + "\n";

async function read(): Promise<{ ids: string[]; sha?: string }> {
  if (useLocal() || !githubConfigured()) return { ids: JSON.parse(await readFile(local(), "utf8")).excluded };
  const res = await gh(`contents/${FILE}`);
  if (!res.ok) throw new Error(`GitHub: ${FILE} nicht lesbar (HTTP ${res.status})`);
  const json = (await res.json()) as { content: string; sha: string };
  return { ids: JSON.parse(Buffer.from(json.content, "base64").toString("utf8")).excluded, sha: json.sha };
}

export async function listExcluded(): Promise<string[]> {
  return (await read()).ids;
}

export async function setExcluded(ids: string[], exclude: boolean): Promise<void> {
  const { ids: current, sha } = await read();
  const next = new Set(current);
  for (const id of ids) exclude ? next.add(id) : next.delete(id);
  if (useLocal()) return writeFile(local(), toText([...next]));
  if (!githubConfigured()) throw new Error("GITHUB_TOKEN fehlt in den Vercel-Einstellungen.");
  const res = await gh(`contents/${FILE}`, {
    method: "PUT",
    body: JSON.stringify({
      message: `Admin: ${ids.length} Match(es) ${exclude ? "entfernt" : "wieder gewertet"}`,
      content: Buffer.from(toText([...next]), "utf8").toString("base64"),
      sha,
    }),
  });
  if (!res.ok) throw new Error(`GitHub: Speichern fehlgeschlagen (HTTP ${res.status})`);
}
