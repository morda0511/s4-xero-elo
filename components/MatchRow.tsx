import Link from "next/link";
import { RemoveMatch } from "@/components/RemoveMatch";
import { clock, dateShort, playerHref } from "@/lib/format";
import type { ProcessedMatch } from "@/lib/types";

const num = (v: number | null | undefined) => (v == null ? "–" : String(v));

/**
 * Kompakte Match-Zeile. `focus` hebt einen Spieler + seine ELO-Änderung hervor.
 * `rich` (Matches-Seite): ELO-Änderung bei jedem Spieler, Überraschungs-Animation und aufklappbare Details.
 */
export function MatchRow({ m, focus, q, showDate = false, rich = false, admin = false }: { m: ProcessedMatch; focus?: string; q?: string; showDate?: boolean; rich?: boolean; admin?: boolean }) {
  // MVP = höchster Score im Match (wie in der Wertung)
  const top = Math.max(0, ...m.players.map((p) => p.score ?? 0));
  const mvp = (p: { score?: number | null }) => top > 0 && (p.score ?? 0) === top;
  // Meiste Touchdowns im Match
  const topTd = Math.max(0, ...m.players.map((p) => p.touchdowns ?? 0));
  const td = (p: { touchdowns?: number | null }) => topTd > 0 && (p.touchdowns ?? 0) === topTd;
  const winChance = m.winner ? (m.winner === "A" ? m.winProbA : 1 - m.winProbA) : 1;
  const upset = rich && winChance < 0.4; // Außenseiter-Sieg (unter 30 % gab es in den Daten nie)

  const arrow = (d: number) => (d > 0 ? "▲" : d < 0 ? "▼" : "▬");
  const delta = (name: string, before: boolean) => {
    const d = m.deltas[name];
    if (!rich || !d) return null;
    return (
      <span className={`mini-delta ${d.delta > 0 ? "pos" : d.delta < 0 ? "neg" : ""}${before ? " before" : ""}`}>
        {arrow(d.delta)} {Math.abs(d.delta)}
      </span>
    );
  };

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
          {team === "A" && delta(p.name, true)}
          {team === "B" && p.left && <span className="left-tag mvp-before" title="Früh raus">RAGEQUIT</span>}
          {team === "B" && td(p) && <span className="td-tag mvp-before">TD</span>}
          {team === "B" && mvp(p) && <span className="mvp-tag mvp-before">MVP</span>}
          {p.name}
          {team === "A" && mvp(p) && <span className="mvp-tag">MVP</span>}
          {team === "A" && td(p) && <span className="td-tag">TD</span>}
          {team === "A" && p.left && <span className="left-tag" title="Früh raus">RAGEQUIT</span>}
          {team === "B" && delta(p.name, false)}
        </Link>
      ));
  const fd = focus && !rich ? m.deltas[focus] : undefined;

  const rows = (team: "A" | "B") =>
    m.players
      .filter((p) => p.team === team)
      .sort((a, b) => b.score - a.score)
      .map((p) => {
        const d = m.deltas[p.name];
        return (
          <tr key={p.name} className={m.winner === team ? "won" : undefined}>
            <td>
              <Link href={playerHref(p.name, q)}>{p.name}</Link>
              {mvp(p) && <span className="mvp-tag">MVP</span>}
              {td(p) && <span className="td-tag">TD</span>}
              {p.left && <span className="left-tag" title="Früh raus">RAGEQUIT</span>}
            </td>
            <td className="num">{p.left ? "–" : p.score}</td>
            <td className="num">
              {num(p.kills)}/{num(p.deaths)}
            </td>
            <td className="num">{num(p.touchdowns)}</td>
            <td className="num hide-sm">{p.damage == null ? "–" : p.damage.toLocaleString("de-DE")}</td>
            <td className="num">{d ? <b className={d.delta > 0 ? "pos" : d.delta < 0 ? "neg" : ""}>{arrow(d.delta)} {Math.abs(d.delta)}</b> : "–"}</td>
          </tr>
        );
      });

  return (
    <div className={`match-row${upset ? " upset" : ""}${m.winner === "A" ? " win-a" : m.winner === "B" ? " win-b" : ""}`}>
      {upset && <span className="upset-tag">⚡ Überraschung · {Math.round(winChance * 100)} % Chance</span>}
      <div className="side">{side("A")}</div>
      <Link href={`/match/${encodeURIComponent(m.id)}${q ? `?${q}` : ""}`} className="score">
        <span className={m.winner === "A" ? "team-a" : ""}>{m.scoreA}</span>
        <span className="muted"> : </span>
        <span className={m.winner === "B" ? "team-b" : ""}>{m.scoreB}</span>
        <small>
          {[showDate ? dateShort(m.playedAt) : null, m.startedAt ? clock(m.startedAt) : null, m.map].filter(Boolean).join(" · ")}
          {fd && (
            <>
              {" · "}
              <b className={fd.delta >= 0 ? "pos" : "neg"}>{fd.delta >= 0 ? `+${fd.delta}` : fd.delta}</b>
            </>
          )}
        </small>
      </Link>
      <div className="side right">{side("B")}</div>
      {rich && (
        <details className="match-more">
          <summary>Details</summary>
          <table>
            <thead>
              <tr>
                <th>Spieler</th>
                <th className="num">Score</th>
                <th className="num">K/D</th>
                <th className="num">TD</th>
                <th className="num hide-sm">Schaden</th>
                <th className="num">ELO</th>
              </tr>
            </thead>
            <tbody>
              {rows("A")}
              <tr className="sep">
                <td colSpan={6} />
              </tr>
              {rows("B")}
            </tbody>
          </table>
          <Link className="link more-link" href={`/match/${encodeURIComponent(m.id)}${q ? `?${q}` : ""}`}>
            Alle Werte →
          </Link>
        </details>
      )}
      {admin && <RemoveMatch id={m.id} />}
    </div>
  );
}
