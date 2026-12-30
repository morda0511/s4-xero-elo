import Link from "next/link";
import { excludeMatchesAction, restoreMatchesAction } from "@/app/admin/actions";
import { crewFilter } from "@/lib/data";
import { listExcluded } from "@/lib/excludeStore";
import { seenTimes, STATIC_CREW, staticMatches } from "@/lib/sources/static";
import type { Match } from "@/lib/types";

const LIMIT = 40;

/** Admin: Matches aus der Wertung nehmen (z. B. Challenge-Runden) und wieder zurückholen. */
export async function AdminMatches({ showAll, canEdit }: { showAll: boolean; canEdit: boolean }) {
  let excluded: Set<string>;
  try {
    excluded = new Set(await listExcluded());
  } catch (e) {
    return <div className="banner">{(e as Error).message}</div>;
  }
  const all = crewFilter(staticMatches(new Set()), STATIC_CREW).reverse(); // neueste zuerst
  const active = all.filter((m) => !excluded.has(m.id));
  const removed = all.filter((m) => excluded.has(m.id));
  const times = seenTimes();

  const row = (m: Match) => {
    const seen = times.get(m.id);
    const team = (t: "A" | "B") => m.players.filter((p) => p.team === t).map((p) => p.name).join(", ");
    return (
      <label key={m.id} className="adm-row">
        <input type="checkbox" name="id" value={m.id} disabled={!canEdit} />
        <span className="adm-date muted">
          {new Date(m.playedAt).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" })}
          {seen ? ` ${new Date(seen).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })}` : ""}
        </span>
        <span className={m.winner === "A" ? "pos" : "neg"}>{team("A")}</span>
        <span className="adm-score">
          {m.scoreA} : {m.scoreB}
        </span>
        <span className={m.winner === "B" ? "pos" : "neg"}>{team("B")}</span>
      </label>
    );
  };

  return (
    <>
      <form action={excludeMatchesAction} className="card tight">
        <div style={{ padding: "16px 16px 0" }}>
          <h2 style={{ margin: 0 }}>Matches entfernen</h2>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: 15 }}>
            Anhaken und auf „Entfernen“ klicken. Entfernte Matches zählen nirgends mehr mit und können unten zurückgeholt werden.
          </p>
        </div>
        <div className="adm-list">{(showAll ? active : active.slice(0, LIMIT)).map(row)}</div>
        <div className="adm-bar">
          <Link className="link" href={showAll ? "/admin" : "/admin?all=1"} scroll={false}>
            {showAll ? `Nur die neuesten ${LIMIT} zeigen` : `Alle ${active.length} Matches zeigen`}
          </Link>
          <button className="primary" type="submit" disabled={!canEdit}>
            Ausgewählte entfernen
          </button>
        </div>
      </form>

      {removed.length > 0 && (
        <form action={restoreMatchesAction} className="card tight section">
          <h2 style={{ padding: "16px 16px 0", margin: 0 }}>Entfernte Matches ({removed.length})</h2>
          <div className="adm-list">{removed.map(row)}</div>
          <div className="adm-bar">
            <span />
            <button type="submit" disabled={!canEdit}>
              Wieder werten
            </button>
          </div>
        </form>
      )}
    </>
  );
}
