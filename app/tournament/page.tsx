import Link from "next/link";
import { Avatar, DemoBanner } from "@/components/ui";
import { ALL_TIME, getDataset } from "@/lib/data";
import {
  archiveFrom,
  computeStanding,
  getHistory,
  getTournament,
  simulateMatches,
  type Archived,
  type Series,
  type Team,
  type TournamentData,
} from "@/lib/tournament";
import { endTournament } from "./actions";
import { TournamentClient } from "./TournamentClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "2v2-Turnier" };

const label = (x?: Team) => (x ? `${x.a} + ${x.b}` : "wartet …");
const dayText = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" });

function Champion({ team, sub }: { team: Team; sub?: string }) {
  return (
    <div className="champ-card">
      <div className="champ-glow" aria-hidden="true" />
      <div className="champ-spark" aria-hidden="true">
        <i /><i /><i /><i /><i /><i />
      </div>
      <div className="champ-trophy">🏆</div>
      <div className="champ-kicker">Turniersieger</div>
      <div className="champ-team">
        {[team.a, team.b].map((n, i) => (
          <div key={n} className="champ-player">
            <Avatar name={n} size={64} />
            <span>{n}</span>
            {i === 0 && <em>+</em>}
          </div>
        ))}
      </div>
      {sub && <div className="champ-sub">{sub}</div>}
    </div>
  );
}

function History({ list }: { list: Archived[] }) {
  if (!list.length) return null;
  return (
    <section className="section">
      <div className="section-head">
        <h2>Bisherige Turniere</h2>
        <span className="muted">{list.length} gespielt</span>
      </div>
      <div className="hist-grid">
        {list.map((h) => (
          <div key={h.id} className="card hist">
            <div className="hist-top">
              <span className="hist-date">{dayText(h.endedAt)}</span>
              <span className="muted">
                Gruppe Bo{h.groupBo} · Finale Bo{h.finalBo}
              </span>
            </div>
            <div className="hist-win">
              <span className="hist-trophy">🏆</span>
              <div>
                <div className="hist-name">{label(h.champion)}</div>
                <div className="muted">
                  {h.finalScore ? `Finale ${h.finalScore}` : "Sieger"}
                  {h.runnerUp ? ` gegen ${label(h.runnerUp)}` : ""}
                </div>
              </div>
            </div>
            <div className="hist-table">
              {h.table.map((r, i) => (
                <div key={r.label} className="hist-row">
                  <span className="muted">{i + 1}.</span>
                  <span>{r.label}</span>
                  <b>{r.points} P</b>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function Tournament({ searchParams }: { searchParams: Promise<{ msg?: string; sim?: string }> }) {
  const sp = await searchParams;
  const sim = sp.sim === "1";
  const ds = await getDataset(ALL_TIME);
  const q = `season=${ALL_TIME}`;

  const players = [...ds.players.values()]
    .map((p) => ({ name: p.name, elo: p.elo, games: p.games, lastPlayed: p.lastPlayed ?? "" }))
    .sort((a, b) => b.lastPlayed.localeCompare(a.lastPlayed));

  let t: TournamentData | null;
  let matches = ds.matches;
  let history: Archived[];
  if (sim) {
    // Nur zum Anschauen: die 6 stärksten Spieler, stark + schwach gepaart, alles durchgespielt
    const top = [...players].sort((a, b) => b.elo - a.elo).slice(0, 6);
    const teams: Team[] = [0, 1, 2].map((i) => ({ id: i, a: top[i].name, b: top[5 - i].name, elo: Math.round((top[i].elo + top[5 - i].elo) / 2) }));
    t = { id: "sim", createdAt: new Date().toISOString(), afterMatchId: null, teams, bench: [], groupBo: 3, finalBo: 5 };
    matches = simulateMatches(t);
    const a = archiveFrom(t, computeStanding(t, matches));
    history = a ? [a] : [];
  } else {
    t = await getTournament();
    history = await getHistory();
  }

  const header = (
    <section className="page-hero">
      <p className="kicker">Turnier</p>
      <h1>2v2-Turnier</h1>
      <p className="sub">
        {t
          ? "Spielt ganz normal auf Xero. Tabelle, Spielplan und Finale füllen sich von selbst, sobald ein Match zwischen zwei Turnier-Teams in den Daten auftaucht."
          : "Wer ist online? Auswählen, die Teams werden nach ELO ausgelost (jedes Mal etwas anders). Dann spielt jeder gegen jeden zweimal, die Besten zwei spielen das Finale."}
      </p>
    </section>
  );
  const note = sp.msg ? <div className="card" style={{ marginBottom: 16 }}>{sp.msg}</div> : null;

  if (!t) {
    return (
      <>
        <DemoBanner demo={ds.demo} />
        {header}
        {note}
        <TournamentClient players={players} />
        <History list={history} />
      </>
    );
  }

  const st = computeStanding(t, matches);
  const team = (id: number) => t.teams.find((x) => x.id === id)!;
  const finalOnly = t.teams.length === 2;
  const groupPlayed = st.groupSeries.filter((s) => s.winner !== null).length;
  const runnerUp = st.final && st.champion ? team(st.final.x === st.champion.id ? st.final.y : st.final.x) : null;

  const seriesCard = (s: Series, key: string, title?: string) => {
    const done = s.winner !== null;
    const started = s.games.length > 0;
    return (
      <div key={key} className={`tn-card${done ? " done" : started ? " live" : ""}`}>
        {title && <div className="tn-title">{title}</div>}
        {[s.x, s.y].map((id) => (
          <div key={id} className={`tn-line${done && s.winner === id ? " won" : ""}${done && s.winner !== id ? " lost" : ""}`}>
            <span>{label(team(id))}</span>
            <b>{s.wins[id]}</b>
          </div>
        ))}
        <div className="tn-foot">
          <span className={done ? "muted" : "tn-wait"}>
            {done ? `Serie entschieden (Best of ${s.bo})` : started ? `läuft · Best of ${s.bo}` : `⏳ wartet · Best of ${s.bo}`}
          </span>
          <span className="tn-games">
            {s.games.map((g, i) =>
              g.matchId.startsWith("sim-") ? (
                <span key={g.matchId} className="muted" title={`Spiel ${i + 1}`}>
                  {g.score[s.x]}:{g.score[s.y]}
                </span>
              ) : (
                <Link key={g.matchId} className="link" href={`/match/${encodeURIComponent(g.matchId)}?${q}`} title={`Spiel ${i + 1}`}>
                  {g.score[s.x]}:{g.score[s.y]}
                </Link>
              )
            )}
          </span>
        </div>
      </div>
    );
  };

  const hin = st.groupSeries.filter((s) => s.leg === 1);
  const rueck = st.groupSeries.filter((s) => s.leg === 2);

  return (
    <>
      <DemoBanner demo={ds.demo} />
      {header}
      {note}
      {sim && (
        <div className="card" style={{ marginBottom: 16, borderColor: "var(--gold)" }}>
          <b style={{ color: "var(--gold)" }}>Simulation:</b> So sieht ein fertig gespieltes Turnier aus. Die Ergebnisse sind ausgedacht und werden nicht gespeichert.{" "}
          <Link className="link" href="/tournament">
            Simulation beenden →
          </Link>
        </div>
      )}
      {st.champion && (
        <Champion team={st.champion} sub={st.final && runnerUp ? `Finale ${st.final.wins[st.champion.id]}:${st.final.wins[runnerUp.id]} gegen ${label(runnerUp)}` : undefined} />
      )}

      <div className="chips-row" style={{ marginBottom: 14 }}>
        {!finalOnly && (
          <span className="chip-stat">
            <b>{groupPlayed}</b> von {st.groupSeries.length} Serien gespielt
          </span>
        )}
        <span className="chip-stat">
          Gruppe: Best of <b>{t.groupBo ?? 3}</b>
        </span>
        <span className="chip-stat">
          Finale: Best of <b>{t.finalBo ?? 5}</b>
        </span>
        {t.bench.length > 0 && (
          <span className="chip-stat">
            Sitzt aus: <b>{t.bench.join(", ")}</b>
          </span>
        )}
      </div>

      {!finalOnly && (
        <div className="card tight tn-table" style={{ marginBottom: 20 }}>
          <h2 style={{ padding: "16px 16px 0" }}>Tabelle</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="rank">#</th>
                  <th>Team</th>
                  <th className="num">Serien</th>
                  <th className="num">Spiele</th>
                  <th className="num">Punkte</th>
                </tr>
              </thead>
              <tbody>
                {st.rows.map((r) => (
                  <tr key={r.team.id} className={st.groupDone && r.place <= 2 ? "tn-qual" : undefined}>
                    <td className="rank">{r.place}</td>
                    <td>
                      <b>{label(r.team)}</b> <small className="muted">Ø {r.team.elo}</small>
                    </td>
                    <td className="num">
                      {r.seriesWon}:{r.seriesLost}
                    </td>
                    <td className="num">
                      {r.gamesWon}:{r.gamesLost}
                    </td>
                    <td className="num elo">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ padding: "0 16px 14px", margin: 0, fontSize: 14 }}>
            Serien-Sieg 3 Punkte. Bei Gleichstand: direkter Vergleich, dann Spiel-Differenz, dann gewonnene Spiele.
            {st.groupDone && !st.needsPlayoff ? " Platz 1 und 2 spielen das Finale." : ""}
          </p>
          {st.needsPlayoff && (
            <p style={{ padding: "0 16px 14px", margin: 0, color: "var(--gold)" }}>
              Platz 2 und 3 sind komplett gleichauf. Entscheidungsmatch nötig: Spielt einfach noch ein Match zwischen den beiden Teams, danach geht es weiter.
            </p>
          )}
        </div>
      )}

      {(st.final || (!finalOnly && !st.groupDone)) && (
        <section className="section">
          <div className="section-head">
            <h2>Finale</h2>
          </div>
          {st.final ? (
            <div className="tn-row-cards" style={{ justifyContent: "flex-start" }}>
              {seriesCard(st.final, "final", "Platz 1 gegen Platz 2")}
            </div>
          ) : (
            <p className="muted">Das Finale steht fest, sobald alle Gruppen-Serien gespielt sind.</p>
          )}
        </section>
      )}

      {!finalOnly && (
        <>
          <section className="section">
            <div className="section-head">
              <h2>Hinrunde</h2>
            </div>
            <div className="tn-row-cards" style={{ justifyContent: "flex-start" }}>
              {hin.map((s, i) => seriesCard(s, `h${i}`))}
            </div>
          </section>
          <section className="section">
            <div className="section-head">
              <h2>Rückrunde</h2>
            </div>
            <div className="tn-row-cards" style={{ justifyContent: "flex-start" }}>
              {rueck.map((s, i) => seriesCard(s, `r${i}`))}
            </div>
          </section>
        </>
      )}

      {!sim && (
        <div className="tn-actions">
          <form action={endTournament}>
            <button type="submit">{st.champion ? "Turnier abschließen und Sieger speichern" : "Turnier abbrechen"}</button>
          </form>
          <span className="muted">Ein Match zählt nur, wenn genau diese beiden Teams (je 2 Spieler) gegeneinander gespielt haben.</span>
        </div>
      )}

      <History list={history} />
    </>
  );
}
