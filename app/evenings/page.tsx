import Link from "next/link";
import { Suspense } from "react";
import { SeasonPicker } from "@/components/SeasonPicker";
import { DemoBanner, PlayerLink, TrophyIcon } from "@/components/ui";
import { ALL_TIME, getDataset, seasonQuery } from "@/lib/data";
import { buildEvenings, eveningRanking, MIN_GAMES_FOR_BEST } from "@/lib/evenings";
import { kd, pct, signed } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Spielabende" };

const SHOWN = 10;

export default async function Evenings({ searchParams }: { searchParams: Promise<{ season?: string; all?: string }> }) {
  const sp = await searchParams;
  const ds = await getDataset(sp.season);
  const q = seasonQuery(ds);
  const evenings = buildEvenings(ds.matches);
  const ranking = eveningRanking(evenings);
  const showAll = sp.all === "1";
  const list = showAll ? evenings : evenings.slice(0, SHOWN);

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="page-hero">
        <div className="hero-top">
          <div>
            <p className="kicker">{ds.season ? ds.season.name : "Allzeit"} · {evenings.length} Abende</p>
            <h1>Spielabende</h1>
            <p className="sub">
              Wer hat an dem Abend am besten abgeschnitten? Gewertet wird die ELO-Änderung über alle Matches des Tages (mindestens {MIN_GAMES_FOR_BEST} Matches).
            </p>
          </div>
          <Suspense>
            <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
          </Suspense>
        </div>
      </section>

      {evenings.length === 0 ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            Noch keine Spielabende in diesem Zeitraum.
          </p>
        </div>
      ) : (
        <div className="split-grid">
          <div className="evening-list">
            {list.map((ev) => (
              <section key={ev.key} className="card evening">
                <div className="evening-head">
                  <h2>{ev.label}</h2>
                  <span className="muted">
                    {ev.matches.length} Matches · {ev.players.length} Spieler
                  </span>
                </div>
                {ev.best && (
                  <div className="evening-best">
                    <TrophyIcon size={22} className="streak-hot" />
                    <span className="tag">Spieler des Abends</span>
                    <b>
                      <PlayerLink name={ev.best.name} q={q} loadout={false} />
                    </b>
                    <span className={ev.best.delta >= 0 ? "pos" : "neg"}>{signed(ev.best.delta)} ELO</span>
                    <small className="muted">
                      {ev.best.wins}–{ev.best.losses} in {ev.best.games} Matches
                    </small>
                  </div>
                )}
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Spieler</th>
                        <th className="num">Matches</th>
                        <th className="num">S–N</th>
                        <th className="num hide-sm">Winrate</th>
                        <th className="num">ELO Δ</th>
                        <th className="num hide-sm">K/D</th>
                        <th className="num hide-sm">MVP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ev.players.map((p) => (
                        <tr key={p.name} className={ev.best?.name === p.name ? "best-row" : undefined}>
                          <td>
                            <PlayerLink name={p.name} q={q} loadout={false} />
                          </td>
                          <td className="num">{p.games}</td>
                          <td className="num">
                            <span className="pos">{p.wins}</span>–<span className="neg">{p.losses}</span>
                          </td>
                          <td className="num hide-sm">{pct(p.wins / p.games)}</td>
                          <td className={`num delta ${p.delta > 0 ? "pos" : p.delta < 0 ? "neg" : "muted"}`}>{p.delta > 0 ? `+${p.delta}` : p.delta}</td>
                          <td className="num hide-sm">{p.deaths > 0 ? kd(p.kills / p.deaths) : "–"}</td>
                          <td className="num hide-sm">{p.mvps}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
            {!showAll && evenings.length > SHOWN && (
              <p style={{ margin: 0 }}>
                <Link className="link" href={`/evenings?${q}&all=1`}>
                  Alle {evenings.length} Abende anzeigen →
                </Link>
              </p>
            )}
          </div>

          <aside className="split-side">
            <div className="card tight">
              <h2 style={{ padding: "16px 16px 0" }}>Spieler des Abends</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Spieler</th>
                      <th className="num">Titel</th>
                      <th className="num">Abende</th>
                      <th className="num">Σ ELO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ranking.map((r, i) => (
                      <tr key={r.name}>
                        <td className="rank">{i + 1}</td>
                        <td>
                          <PlayerLink name={r.name} q={q} loadout={false} />
                        </td>
                        <td className="num elo">{r.won}</td>
                        <td className="num">{r.evenings}</td>
                        <td className={`num delta ${r.totalDelta > 0 ? "pos" : r.totalDelta < 0 ? "neg" : "muted"}`}>
                          {r.totalDelta > 0 ? `+${r.totalDelta}` : r.totalDelta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
