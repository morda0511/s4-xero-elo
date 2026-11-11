import Link from "next/link";
import { Suspense } from "react";
import { Sparkline } from "@/components/EloChart";
import { MatchRow } from "@/components/MatchRow";
import { SeasonPicker } from "@/components/SeasonPicker";
import { DemoBanner, FlameIcon, Form, PlayerLink, Stat, Streak, TierBadge, TrophyIcon } from "@/components/ui";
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
  const top = [...placed].sort((a, b) => b.elo - a.elo)[0];
  const recent = [...ds.matches].reverse().slice(0, 6);
  // Gerade heiß: 3+ Siege in Folge oder mindestens +100 ELO in 7 Tagen
  const gainOf = new Map(gains.map((g) => [g.p.name, g.gain]));
  const hotInfo = (p: PlayerStats): string | null =>
    p.streak >= 3 ? `${p.streak} Siege in Folge` : (gainOf.get(p.name) ?? 0) >= 100 ? `${signed(gainOf.get(p.name) ?? 0)} diese Woche` : null;
  const podium = [...placed].sort((a, b) => b.elo - a.elo).slice(0, 3);
  const podiumOrder = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;
  const hotOthers = placed.filter((p) => !podium.includes(p) && hotInfo(p)).sort((a, b) => b.elo - a.elo);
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
      <section className="hero">
        <div className="hero-top">
          <div>
            <p className="kicker">{ds.season ? `${ds.season.name} · Live` : "Allzeit"}</p>
            <h1>Rangliste</h1>
            <p className="sub">Fortschritt, Form und Rivalitäten deiner Crew – Match für Match.</p>
          </div>
          <Suspense>
            <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
          </Suspense>
        </div>

        {podiumOrder.length > 0 && (
          <div className="podium">
            {podiumOrder.map((p) => {
              const pos = podium.indexOf(p) + 1;
              const hot = hotInfo(p);
              return (
                <div key={p.name} className={`card ${pos === 1 ? "p1" : ""}`}>
                  <div className="pod-top">
                    <span className="pod-rank">#{pos}</span>
                    {pos === 1 ? <TrophyIcon className="streak-hot" /> : null}
                  </div>
                  {hot && (
                    <div className="pod-hot">
                      <b>
                        <FlameIcon size={14} /> Gerade heiß
                      </b>
                      <span>{hot}</span>
                    </div>
                  )}
                  <div className="pod-name">
                    <PlayerLink name={p.name} q={q} />
                  </div>
                  <div className="pod-elo">
                    <TierBadge elo={p.elo} games={p.games} />
                    <span className="elo">{p.elo}</span>
                  </div>
                  <div className="pod-stats">
                    <div><b>{pct(p.winrate)}</b><small>Winrate</small></div>
                    <div><b>{p.mvps}</b><small>MVP</small></div>
                    <div><b>{p.peakElo}</b><small>Peak</small></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {hotOthers.map((p) => (
          <div key={p.name} className="hot-band">
            <span className="tag">
              <FlameIcon size={16} /> Gerade heiß
            </span>
            <b>
              <Link href={`/player/${encodeURIComponent(p.name)}?${q}`}>{p.name}</Link>
            </b>
            <span className="gain">{hotInfo(p)}</span>
          </div>
        ))}
      </section>

      <div className="grid g4 section">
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
        </div>
      </div>
    </>
  );
}
