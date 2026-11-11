import Link from "next/link";
import { EloChart } from "@/components/EloChart";
import { MatchRow } from "@/components/MatchRow";
import { DemoBanner, RoleBadge } from "@/components/ui";
import { ALL_TIME, getDataset, seasonQuery } from "@/lib/data";
import { expected } from "@/lib/elo";
import { kd, pct } from "@/lib/format";
import { ELO_CONFIG } from "@/lib/config";
import type { PlayerStats } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Head-to-Head" };

export default async function H2H({ searchParams }: { searchParams: Promise<{ a?: string; b?: string; season?: string }> }) {
  const sp = await searchParams;
  const ds = await getDataset(sp.season);
  const q = seasonQuery(ds);
  const names = [...ds.players.keys()].sort((x, y) => x.localeCompare(y));
  const A = sp.a ? ds.players.get(sp.a) : undefined;
  const B = sp.b ? ds.players.get(sp.b) : undefined;

  const picker = (
    <form className="card" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
      <input type="hidden" name="season" value={ds.season?.id ?? ALL_TIME} />
      <select name="a" defaultValue={sp.a ?? ""} required>
        <option value="">Spieler 1</option>
        {names.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      <b className="muted">vs</b>
      <select name="b" defaultValue={sp.b ?? ""} required>
        <option value="">Spieler 2</option>
        {names.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      <button className="primary" type="submit">
        Vergleichen
      </button>
    </form>
  );

  if (!A || !B || A.name === B.name) {
    return (
      <>
        <DemoBanner demo={ds.demo} />
        <section className="page-hero">
          <p className="kicker">Vergleich</p>
          <h1>Head-to-Head</h1>
          <p className="sub">Zwei Spieler direkt vergleichen: Duelle gegeneinander, Bilanz als Team und ELO-Verlauf.</p>
        </section>
        {picker}
      </>
    );
  }

  const against = ds.matches.filter((m) => m.deltas[A.name] && m.deltas[B.name] && team(m, A.name) !== team(m, B.name));
  const together = ds.matches.filter((m) => m.deltas[A.name] && m.deltas[B.name] && team(m, A.name) === team(m, B.name));
  const aWins = against.filter((m) => m.winner === team(m, A.name)).length;
  const bWins = against.filter((m) => m.winner === team(m, B.name)).length;
  const togetherWins = together.filter((m) => m.winner === team(m, A.name)).length;
  const prob = expected(A.elo, B.elo);

  const rows: [string, (p: PlayerStats) => string | number, boolean?][] = [
    ["ELO", (p) => p.elo],
    ["Peak-ELO", (p) => p.peakElo],
    ["Winrate", (p) => pct(p.winrate)],
    ["Matches", (p) => p.games],
    ["K/D", (p) => kd(p.kd)],
    ["Ø Punkte", (p) => p.avgScore.toFixed(0)],
    ["MVPs", (p) => p.mvps],
    ["Beste Siegesserie", (p) => p.bestWinStreak],
  ];
  const num = (v: string | number) => parseFloat(String(v).replace("%", "")) || 0;

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="page-hero">
        <p className="kicker">Head-to-Head</p>
        <h1>
          <span className="team-a">{A.name}</span> <span className="muted">vs</span> <span className="team-b">{B.name}</span>
        </h1>
      </section>
      {picker}

      <div className="section grid g4">
        <div className="card stat">
          <div className="label">Direkte Duelle</div>
          <div className="value">
            <span className="team-a">{aWins}</span> : <span className="team-b">{bWins}</span>
          </div>
          <div className="hint">{against.length} Matches gegeneinander</div>
        </div>
        <div className="card stat">
          <div className="label">Als Team</div>
          <div className="value">{together.length ? pct(togetherWins / together.length) : "–"}</div>
          <div className="hint">{together.length} Matches zusammen</div>
        </div>
        <div className="card stat">
          <div className="label">Prognose 1-gegen-1</div>
          <div className="value">
            <span className="team-a">{pct(prob)}</span> : <span className="team-b">{pct(1 - prob)}</span>
          </div>
          <div className="hint">laut aktueller ELO</div>
        </div>
      </div>

      <div className="section card tight">
        <table>
          <thead>
            <tr>
              <th className="num team-a">{A.name}</th>
              <th style={{ textAlign: "center" }} />
              <th className="team-b">{B.name}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="num">
                <RoleBadge role={ds.roles.get(A.name)?.role} />
              </td>
              <td style={{ textAlign: "center" }} className="muted">
                Rang
              </td>
              <td>
                <RoleBadge role={ds.roles.get(B.name)?.role} />
              </td>
            </tr>
            {rows.map(([label, f]) => {
              const va = f(A);
              const vb = f(B);
              return (
                <tr key={label}>
                  <td className="num" style={{ fontWeight: num(va) > num(vb) ? 800 : 400, color: num(va) > num(vb) ? "var(--text)" : "var(--muted)" }}>
                    {va}
                  </td>
                  <td style={{ textAlign: "center" }} className="muted">
                    {label}
                  </td>
                  <td style={{ fontWeight: num(vb) > num(va) ? 800 : 400, color: num(vb) > num(va) ? "var(--text)" : "var(--muted)" }}>
                    {vb}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="section card">
        <h2>ELO-Verlauf im Vergleich</h2>
        <EloChart
          start={ELO_CONFIG.startElo}
          series={[
            { name: A.name, color: "#4fd2ff", points: A.history },
            { name: B.name, color: "#ff4fd8", points: B.history },
          ]}
        />
      </div>

      <div className="section card tight">
        <h2 style={{ padding: "16px 16px 4px" }}>Direkte Duelle</h2>
        {against.length ? (
          [...against].reverse().map((m) => <MatchRow key={m.id} m={m} focus={A.name} q={q} />)
        ) : (
          <p className="muted" style={{ padding: 16 }}>
            Die beiden haben noch nie gegeneinander gespielt.
          </p>
        )}
      </div>
      <p className="sub" style={{ fontSize: 13 }}>
        <Link className="link" href={`/h2h?a=${encodeURIComponent(B.name)}&b=${encodeURIComponent(A.name)}&${q}`}>
          Seiten tauschen
        </Link>
      </p>
    </>
  );
}

function team(m: { players: { name: string; team: "A" | "B" }[] }, name: string) {
  return m.players.find((p) => p.name === name)!.team;
}
