import Link from "next/link";
import { Suspense } from "react";
import { Sparkline } from "@/components/EloChart";
import { MatchRow } from "@/components/MatchRow";
import { SeasonPicker } from "@/components/SeasonPicker";
import { DemoBanner, Form, PlayerLink, Stat, Streak, TierBadge } from "@/components/ui";
import { ALL_TIME, getDataset, seasonQuery } from "@/lib/data";
import { kd, pct, relative, signed } from "@/lib/format";
import { TIERS, UNRANKED, tierFor } from "@/lib/tiers";
import type { PlayerStats } from "@/lib/types";

export const dynamic = "force-dynamic";

type SortKey = "elo" | "winrate" | "games" | "kd" | "avgScore" | "peakElo" | "mvps";
const SORTS: Record<SortKey, (p: PlayerStats) => number> = {
  elo: (p) => p.elo,
  winrate: (p) => p.winrate,
  games: (p) => p.games,
  kd: (p) => p.kd ?? 0,
  avgScore: (p) => p.avgScore,
  peakElo: (p) => p.peakElo,
  mvps: (p) => p.mvps,
};

export default async function Leaderboard({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; sort?: string; all?: string }>;
}) {
  const sp = await searchParams;
  const ds = await getDataset(sp.season);
  const q = seasonQuery(ds);
  const sort: SortKey = sp.sort && sp.sort in SORTS ? (sp.sort as SortKey) : "elo";
  const showAll = sp.all === "1";

  const all = [...ds.players.values()];
  const placed = all.filter((p) => tierFor(p.elo, p.games) !== UNRANKED);
  const list = (showAll ? all : placed).sort((a, b) => SORTS[sort](b) - SORTS[sort](a) || b.elo - a.elo);
  const eloRank = new Map([...placed].sort((a, b) => b.elo - a.elo).map((p, i) => [p.name, i + 1]));

  // Highlights
  const weekAgo = Date.now() - 7 * 86400_000;
  const gains = all
    .map((p) => ({
      p,
      gain: p.history.filter((h) => new Date(h.playedAt).getTime() >= weekAgo).reduce((s, h) => s + h.delta, 0),
    }))
    .sort((a, b) => b.gain - a.gain);
  const hottest = [...all].sort((a, b) => b.streak - a.streak)[0];
  const top = [...placed].sort((a, b) => b.elo - a.elo)[0];
  const recent = [...ds.matches].reverse().slice(0, 6);
  const tierCounts = TIERS.map((t) => ({ t, n: placed.filter((p) => tierFor(p.elo, p.games).id === t.id).length }));
  const maxTier = Math.max(1, ...tierCounts.map((x) => x.n));

  const sortLink = (key: SortKey, label: string, cls = "num") => (
    <th className={cls}>
      <Link href={`/?${q}&sort=${key}${showAll ? "&all=1" : ""}`} className={sort === key ? "sorted" : ""} scroll={false}>
        {label}
        {sort === key ? " ▾" : ""}
      </Link>
    </th>
  );

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <div className="page-head">
        <div>
          <h1>Rangliste {ds.season ? `· ${ds.season.name}` : "· Allzeit"}</h1>
          <p className="sub">S4 League Touchdown auf Xero: ELO, Winrates und Form aller Spieler.</p>
        </div>
        <Suspense>
          <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
        </Suspense>
      </div>

      <div className="grid g4">
        <Stat label="Matches" value={ds.matches.length} hint={recent[0] ? `letztes ${relative(recent[0].playedAt)}` : "–"} />
        <Stat label="Aktive Spieler" value={all.length} hint={`${placed.length} platziert`} />
        <Stat
          label="Nummer 1"
          value={top ? <Link href={`/player/${encodeURIComponent(top.name)}?${q}`}>{top.name}</Link> : "–"}
          hint={top ? `${top.elo} ELO · ${pct(top.winrate)} Winrate` : undefined}
        />
        <Stat
          label="Aufsteiger (7 Tage)"
          value={gains[0] && gains[0].gain > 0 ? gains[0].p.name : "–"}
          hint={gains[0] && gains[0].gain > 0 ? <span className="pos">{signed(gains[0].gain)} ELO</span> : "keine Matches"}
        />
      </div>

      <div className="section card tight">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="rank">#</th>
                <th>Spieler</th>
                {sortLink("elo", "ELO")}
                <th className="hide-sm">Rang</th>
                {sortLink("winrate", "Winrate")}
                {sortLink("games", "Matches")}
                <th className="hide-sm">S / N</th>
                {sortLink("kd", "K/D", "num hide-sm")}
                {sortLink("avgScore", "Ø Punkte", "num hide-sm")}
                {sortLink("mvps", "MVP", "num hide-sm")}
                {sortLink("peakElo", "Peak", "num hide-sm")}
                <th className="hide-sm">Trend</th>
                <th className="hide-sm">Form</th>
                <th>Serie</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p, i) => {
                const r = eloRank.get(p.name);
                return (
                  <tr key={p.name}>
                    <td className={`rank ${r && r <= 3 ? `r${r}` : ""}`}>{sort === "elo" ? (r ?? "–") : i + 1}</td>
                    <td>
                      <PlayerLink name={p.name} q={q} />
                    </td>
                    <td className="num elo">{p.elo}</td>
                    <td className="hide-sm">
                      <TierBadge elo={p.elo} games={p.games} />
                    </td>
                    <td className="num">{pct(p.winrate)}</td>
                    <td className="num">{p.games}</td>
                    <td className="hide-sm">
                      <span className="pos">{p.wins}</span> / <span className="neg">{p.losses}</span>
                    </td>
                    <td className="num hide-sm">{kd(p.kd)}</td>
                    <td className="num hide-sm">{p.avgScore.toFixed(0)}</td>
                    <td className="num hide-sm">{p.mvps}</td>
                    <td className="num hide-sm muted">{p.peakElo}</td>
                    <td className="hide-sm">
                      <Sparkline points={p.history} />
                    </td>
                    <td className="hide-sm">
                      <Form form={p.form.slice(-5)} />
                    </td>
                    <td>
                      <Streak streak={p.streak} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="sub" style={{ fontSize: 13 }}>
        {showAll ? (
          <Link className="link" href={`/?${q}&sort=${sort}`}>
            Nur platzierte Spieler zeigen
          </Link>
        ) : (
          <>
            Spieler mit weniger als 5 Matches sind ausgeblendet.{" "}
            <Link className="link" href={`/?${q}&sort=${sort}&all=1`}>
              Alle zeigen
            </Link>
          </>
        )}
      </p>

      <div className="section grid g2">
        <div className="card tight">
          <div style={{ padding: "16px 16px 4px", display: "flex", justifyContent: "space-between" }}>
            <h2>Letzte Matches</h2>
            <Link className="link" href={`/matches?${q}`}>
              Alle →
            </Link>
          </div>
          {recent.map((m) => (
            <MatchRow key={m.id} m={m} q={q} />
          ))}
        </div>
        <div className="grid" style={{ alignContent: "start" }}>
          <div className="card">
            <h2>Rang-Verteilung</h2>
            {tierCounts.map(({ t, n }) => (
              <div key={t.id} style={{ display: "grid", gridTemplateColumns: "80px 1fr 30px", gap: 10, alignItems: "center", margin: "7px 0" }}>
                <span style={{ color: t.color, fontWeight: 700, fontSize: 13 }}>{t.name}</span>
                <div className="bar">
                  <span style={{ width: `${(n / maxTier) * 100}%`, background: t.color }} />
                </div>
                <span className="num muted">{n}</span>
              </div>
            ))}
          </div>
          <div className="card">
            <h2>Gerade heiß</h2>
            {hottest && hottest.streak >= 2 ? (
              <p style={{ margin: 0 }}>
                <Link className="link" href={`/player/${encodeURIComponent(hottest.name)}?${q}`}>
                  {hottest.name}
                </Link>{" "}
                hat <b className="streak-hot">{hottest.streak} Siege in Folge</b>.
              </p>
            ) : (
              <p className="muted" style={{ margin: 0 }}>
                Gerade hat niemand eine Siegesserie.
              </p>
            )}
            {gains.filter((g) => g.gain !== 0).slice(0, 3).length > 0 && (
              <ul style={{ margin: "10px 0 0", paddingLeft: 18 }}>
                {gains
                  .filter((g) => g.gain > 0)
                  .slice(0, 3)
                  .map((g) => (
                    <li key={g.p.name}>
                      {g.p.name} <span className="pos">{signed(g.gain)}</span> <span className="muted">diese Woche</span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
