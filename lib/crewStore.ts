import { addCrewMembers, hasDb, loadCrewFromDb, removeCrewMember } from "./db";
import { STATIC_CREW } from "./sources/static";

/**
 * Crew-Verwaltung ohne Dateien-Gefummel:
 * - Mit Datenbank (DATABASE_URL): Crew liegt in der Datenbank.
 * - Sonst: Die Crew steht in data/crew.json im GitHub-Repo. Die Seite ändert sie per GitHub-API (Commit);
 *   Vercel baut danach automatisch neu, und die Sync-Jobs lesen dieselbe Datei.
 *   Dafür nötig (in Vercel als Umgebungsvariablen): GITHUB_TOKEN (Contents + Actions: Read and write), optional GITHUB_REPO.
 */
const REPO = process.env.GITHUB_REPO ?? "morda0511/s4-xero-elo";
const FILE = "data/crew.json";

export const githubConfigured = () => Boolean(process.env.GITHUB_TOKEN);

export async function gh(path: string, init: RequestInit = {}) {
  return fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "s4-xero-elo",
      ...(init.headers ?? {}),
    },
  });
}

async function readFile(): Promise<{ crew: string[]; sha: string }> {
  const res = await gh(`contents/${FILE}`);
  if (!res.ok) throw new Error(`GitHub: ${FILE} nicht lesbar (HTTP ${res.status})`);
  const json = (await res.json()) as { content: string; sha: string };
  const data = JSON.parse(Buffer.from(json.content, "base64").toString("utf8")) as { crew: string[] };
  return { crew: data.crew, sha: json.sha };
}

async function writeFile(crew: string[], sha: string, message: string) {
  const body = JSON.stringify({ crew }, null, 2) + "\n";
  const res = await gh(`contents/${FILE}`, {
    method: "PUT",
    body: JSON.stringify({ message, content: Buffer.from(body, "utf8").toString("base64"), sha }),
  });
  if (!res.ok) throw new Error(`GitHub: Speichern fehlgeschlagen (HTTP ${res.status})`);
}

/** Level + Ausrüstung der neuen Leute gleich holen (statt erst beim täglichen Lauf). Fehler sind nicht schlimm. */
async function triggerLoadouts() {
  try {
    await gh("actions/workflows/update-loadouts.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main" }) });
  } catch {
    /* egal */
  }
}

export async function listCrew(): Promise<string[]> {
  if (hasDb()) return loadCrewFromDb();
  if (githubConfigured()) return (await readFile()).crew;
  return STATIC_CREW;
}

export async function addCrew(names: string[]): Promise<{ added: string[]; already: string[] }> {
  if (hasDb()) {
    const have = new Set((await loadCrewFromDb()).map((n) => n.toLowerCase()));
    const added = names.filter((n) => !have.has(n.toLowerCase()));
    if (added.length) await addCrewMembers(added);
    return { added, already: names.filter((n) => have.has(n.toLowerCase())) };
  }
  if (!githubConfigured()) throw new Error("GITHUB_TOKEN fehlt in den Vercel-Einstellungen.");
  const { crew, sha } = await readFile();
  const have = new Set(crew.map((n) => n.toLowerCase()));
  const added = [...new Set(names)].filter((n) => !have.has(n.toLowerCase()));
  const already = names.filter((n) => have.has(n.toLowerCase()));
  if (added.length) {
    await writeFile([...crew, ...added], sha, `Crew: ${added.join(", ")} hinzugefügt`);
    await triggerLoadouts();
  }
  return { added, already };
}

export async function removeCrew(name: string): Promise<void> {
  if (hasDb()) return removeCrewMember(name);
  if (!githubConfigured()) throw new Error("GITHUB_TOKEN fehlt in den Vercel-Einstellungen.");
  const { crew, sha } = await readFile();
  const next = crew.filter((n) => n.toLowerCase() !== name.toLowerCase());
  if (next.length !== crew.length) await writeFile(next, sha, `Crew: ${name} entfernt`);
}
