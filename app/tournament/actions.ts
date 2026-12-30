"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { ALL_TIME, getDataset } from "@/lib/data";
import { archiveFrom, computeStanding, getTournament, saveTournament, type Team } from "@/lib/tournament";

const back = (msg?: string) => redirect("/tournament" + (msg ? `?msg=${encodeURIComponent(msg)}` : ""));
const odd = (v: FormDataEntryValue | null, def: number) => {
  const n = Number(v);
  return [1, 3, 5, 7].includes(n) ? n : def;
};

export async function startTournament(form: FormData) {
  let msg: string | undefined;
  try {
    const teams = JSON.parse(String(form.get("teams") ?? "[]")) as Team[];
    const bench = JSON.parse(String(form.get("bench") ?? "[]")) as string[];
    if (!Array.isArray(teams) || teams.length < 2 || teams.length > 8) throw new Error("Zwischen 2 und 8 Teams nötig.");
    const ds = await getDataset(ALL_TIME);
    await saveTournament(
      {
        id: Date.now().toString(36),
        createdAt: new Date().toISOString(),
        afterMatchId: ds.matches.at(-1)?.id ?? null,
        teams: teams.map((t, i) => ({ id: i, a: String(t.a), b: String(t.b), elo: Number(t.elo) || 0 })),
        bench: bench.map(String),
        groupBo: odd(form.get("groupBo"), 3),
        finalBo: odd(form.get("finalBo"), 5),
      },
      "Turnier gestartet"
    );
  } catch (e) {
    msg = "Fehler: " + (e as Error).message;
  }
  revalidatePath("/tournament");
  back(msg);
}

/** Beendet das Turnier. Steht ein Sieger fest, wird das Ergebnis dauerhaft gespeichert. */
export async function endTournament() {
  let msg: string | undefined;
  try {
    const t = await getTournament();
    let archive = null;
    if (t) {
      const ds = await getDataset(ALL_TIME);
      archive = archiveFrom(t, computeStanding(t, ds.matches));
    }
    // Abbrechen (ohne Sieger) darf nur der Admin, den Sieger speichern darf jeder
    if (!archive && !(await isAdmin())) throw new Error("Abbrechen kann nur der Admin.");
    await saveTournament(null, archive ? "Turnier beendet (Sieger gespeichert)" : "Turnier abgebrochen", archive);
    if (!archive) msg = "Turnier beendet. Es gab noch keinen Sieger, deshalb wurde nichts gespeichert.";
  } catch (e) {
    msg = "Fehler: " + (e as Error).message;
  }
  revalidatePath("/tournament");
  back(msg);
}
