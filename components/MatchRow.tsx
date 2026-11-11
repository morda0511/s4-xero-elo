import Link from "next/link";
import { dateShort, playerHref } from "@/lib/format";
import type { ProcessedMatch } from "@/lib/types";

/** Kompakte Match-Zeile. `focus` hebt einen Spieler + seine ELO-Änderung hervor. */
export function MatchRow({ m, focus, q, showDate = false }: { m: ProcessedMatch; focus?: string; q?: string; showDate?: boolean }) {
  const side = (team: "A" | "B") =>
    m.players
      .filter((p) => p.team === team)
      .sort((a, b) => b.score - a.score)
      .map((p) => (
        <Link
          key={p.name}
          href={playerHref(p.name, q)}
          className={m.winner === team ? "won" : ""}
          style={p.name === focus ? { color: "var(--accent)", fontWeight: 800 } : undefined}
        >
          {p.name}
        </Link>
      ));
  const fd = focus ? m.deltas[focus] : undefined;
  return (
    <div className="match-row">
      <div className="side">{side("A")}</div>
      <Link href={`/match/${encodeURIComponent(m.id)}${q ? `?${q}` : ""}`} className="score">
        <span className={m.winner === "A" ? "team-a" : ""}>{m.scoreA}</span>
        <span className="muted"> : </span>
        <span className={m.winner === "B" ? "team-b" : ""}>{m.scoreB}</span>
        <small>
          {[showDate ? dateShort(m.playedAt) : null, m.map].filter(Boolean).join(" · ")}
          {fd && (
            <>
              {" · "}
              <b className={fd.delta >= 0 ? "pos" : "neg"}>{fd.delta >= 0 ? `+${fd.delta}` : fd.delta}</b>
            </>
          )}
        </small>
      </Link>
      <div className="side right">{side("B")}</div>
    </div>
  );
}
