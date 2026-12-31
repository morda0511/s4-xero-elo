import Link from "next/link";
import { notFound } from "next/navigation";
import { RemoveMatch } from "@/components/RemoveMatch";
import { PlayerLink } from "@/components/ui";
import { isAdmin } from "@/lib/auth";
import { getDataset, seasonQuery } from "@/lib/data";
import { clock, dateShort, pct, signed } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ season?: string }>;
}) {
  const id = decodeURIComponent((await params).id);
  const sp = await searchParams;
  let ds = await getDataset(sp.season);
  let m = ds.matches.find((x) => x.id === id);
  if (!m) {
    ds = await getDataset("all");
    m = ds.matches.find((x) => x.id === id);
  }
  if (!m) notFound();
  const q = seasonQuery(ds);
  const admin = await isAdmin();
  const top = Math.max(...m.players.map((p) => p.score));
  const topTd = Math.max(0, ...m.players.map((p) => p.touchdowns ?? 0));
  const favA = m.winProbA >= 0.5;
  const upset = m.winner && (m.winner === "A" ? m.winProbA : 1 - m.winProbA) < 0.4;

  const team = (t: "A" | "B") => {
    const rows = m!.players.filter((p) => p.team === t).sort((a, b) => b.score - a.score);
    return (
      <div className={`card tight team-box ${t === "A" ? "a" : "b"}`} style={{ padding: 0 }}>
        <div style={{ padding: "14px 16px", display: "flex", justifyContent: "space-between" }}>
          <h2 className={t === "A" ? "team-a" : "team-b"} style={{ margin: 0 }}>
            Team {t === "A" ? "Alpha" : "Beta"} {m!.winner === t ? "🏆" : ""}
          </h2>
          <span className="muted">Ø {t === "A" ? m!.avgEloA : m!.avgEloB} ELO</span>
        </div>
        <div className="table-wrap">
          <table className="match-table">
            <thead>
              <tr>
                <th>Spieler</th>
                <th className="num">Punkte</th>
                <th className="num">K</th>
                <th className="num">D</th>
                <th className="num">TD</th>
                <th className="num">ELO</th>
                <th className="num">±</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const d = m!.deltas[p.name];
                return (
                  <tr key={p.name}>
                    <td>
                      <PlayerLink name={p.name} q={q} />
                      {p.score === top && top > 0 && <span className="mvp-tag">MVP</span>}
                      {p.left && <span className="left-tag" title="Früh aus dem Match geflogen">RAGEQUIT</span>}
                      {topTd > 0 && (p.touchdowns ?? 0) === topTd && <span className="td-tag">TD</span>}
                    </td>
                    <td className="num">{p.left ? "–" : p.score}</td>
                    <td className="num">{p.kills ?? "–"}</td>
                    <td className="num">{p.deaths ?? "–"}</td>
                    <td className="num">{p.touchdowns ?? "–"}</td>
                    <td className="num muted">{d.before}</td>
                    <td className={`num ${d.delta >= 0 ? "pos" : "neg"}`} style={{ fontWeight: 800 }}>
                      {signed(d.delta)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="page-head">
        <div>
          <p className="sub">
            <Link className="link" href={`/matches?${q}`}>
              ← Alle Matches
            </Link>
          </p>
          <h1>
            <span className="team-a">{m.scoreA}</span> : <span className="team-b">{m.scoreB}</span>
            {upset && <span className="chip" style={{ marginLeft: 10, verticalAlign: "middle" }}>Überraschung!</span>}
          </h1>
          <p className="sub">
            {dateShort(m.playedAt)}
            {m.startedAt ? `, ${clock(m.startedAt)} Uhr` : ""} · {m.mode ?? "TD"}
            {m.map ? ` · ${m.map}` : ""}
          </p>
        </div>
        {admin && <RemoveMatch id={m.id} />}
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8 }}>
          <span className="team-a">Alpha {pct(m.winProbA)}</span>
          <span className="muted">Siegchance vor dem Match laut ELO</span>
          <span className="team-b">{pct(1 - m.winProbA)} Beta</span>
        </div>
        <div className="prob">
          <div className="a" style={{ width: `${m.winProbA * 100}%` }} />
          <div className="b" style={{ width: `${(1 - m.winProbA) * 100}%` }} />
        </div>
        <p className="muted" style={{ fontSize: 13, margin: "10px 0 0" }}>
          Favorit war Team {favA ? "Alpha" : "Beta"}.{" "}
          {m.winner === null ? "Unentschieden." : m.winner === (favA ? "A" : "B") ? "Der Favorit hat gewonnen." : "Der Außenseiter hat gewonnen."}
        </p>
      </div>
      <div className="grid">
        {team("A")}
        {team("B")}
      </div>
    </>
  );
}
