"use client";

import { useMemo, useState } from "react";
import { startTournament } from "./actions";

interface P {
  name: string;
  elo: number;
  games: number;
}
interface Team {
  id: number;
  a: string;
  b: string;
  elo: number; // Durchschnitt beider Spieler
}

const gauss = () => {
  let u = 0;
  while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
};

/** Teams auslosen: Stark + schwach zusammen, aber mit Zufall (±35 ELO), damit es nie zweimal gleich ist. */
function draw(players: P[]): { teams: Team[]; bench: string[] } {
  const pool = [...players].sort(() => Math.random() - 0.5);
  const bench: string[] = [];
  if (pool.length % 2 === 1) bench.push(pool.pop()!.name); // bei ungerader Zahl sitzt einer aus
  const jittered = pool.map((p) => ({ p, v: p.elo + gauss() * 35 })).sort((x, y) => y.v - x.v);
  const teams: Team[] = [];
  for (let i = 0; i < jittered.length / 2; i++) {
    const a = jittered[i].p;
    const b = jittered[jittered.length - 1 - i].p;
    teams.push({ id: i, a: a.name, b: b.name, elo: Math.round((a.elo + b.elo) / 2) });
  }
  return { teams, bench };
}

/** Einrichtung: Spieler wählen, auslosen, ggf. neu auslosen, dann starten. Danach läuft alles automatisch aus den Matchdaten. */
export function TournamentClient({ players }: { players: P[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [drawn, setDrawn] = useState<{ teams: Team[]; bench: string[] } | null>(null);

  const eloOf = useMemo(() => new Map(players.map((p) => [p.name, p.elo])), [players]);
  const chosen = players.filter((p) => picked.has(p.name));
  const toggle = (n: string) =>
    setPicked((s) => {
      const c = new Set(s);
      if (c.has(n)) c.delete(n);
      else c.add(n);
      return c;
    });

  if (!drawn) {
    return (
      <div className="card">
        <h2>Wer spielt mit?</h2>
        <p className="muted" style={{ margin: "0 0 12px" }}>
          Mindestens 4 Spieler. Bei einer ungeraden Zahl sitzt einer zufällig aus.
        </p>
        <div className="pick-grid">
          {players.map((p) => (
            <button key={p.name} className={`pick${picked.has(p.name) ? " on" : ""}`} onClick={() => toggle(p.name)}>
              <b>{p.name}</b>
              <small>{Math.round(p.elo)}</small>
            </button>
          ))}
        </div>
        <div className="tn-actions">
          <button className="primary" disabled={chosen.length < 4} onClick={() => setDrawn(draw(chosen))}>
            Teams auslosen
          </button>
          <span className="muted">
            {chosen.length} ausgewählt{chosen.length >= 4 ? ` · ${Math.floor(chosen.length / 2)} Teams` : ""}
          </span>
        </div>
      </div>
    );
  }

  const gap = Math.max(...drawn.teams.map((t) => t.elo)) - Math.min(...drawn.teams.map((t) => t.elo));
  return (
    <div className="card">
      <h2>Die Teams</h2>
      <p className="muted" style={{ margin: "0 0 12px" }}>
        Stark und schwach zusammengelost, mit etwas Zufall. Passt es nicht? Einfach neu auslosen.
      </p>
      <div className="tn-teams">
        {[...drawn.teams]
          .sort((a, b) => b.elo - a.elo)
          .map((t) => (
            <div key={t.id} className="tn-team">
              <div className="tn-names">
                <b>{t.a}</b>
                <span className="muted">+</span>
                <b>{t.b}</b>
              </div>
              <div className="tn-elo">
                Ø {t.elo}{" "}
                <small className="muted">
                  ({Math.round(eloOf.get(t.a) ?? 0)} / {Math.round(eloOf.get(t.b) ?? 0)})
                </small>
              </div>
            </div>
          ))}
      </div>
      {drawn.bench.length > 0 && <p className="muted">Sitzt aus: {drawn.bench.join(", ")}</p>}
      <p className="muted">{drawn.teams.length === 2 ? "Bei 2 Teams gibt es nur das Finale." : `${drawn.teams.length} Teams: ${drawn.teams.length * (drawn.teams.length - 1)} Serien (Hin- und Rückrunde), danach das Finale.`}</p>
      <p className="muted">Unterschied zwischen stärkstem und schwächstem Team: {gap} ELO</p>
      <div className="tn-actions">
        <form action={startTournament}>
          <input type="hidden" name="teams" value={JSON.stringify(drawn.teams)} />
          <input type="hidden" name="bench" value={JSON.stringify(drawn.bench)} />
          <button className="primary" type="submit">
            Turnier starten
          </button>
          <span className="tn-bo">
            <label>
              Gruppe{" "}
              <select name="groupBo" defaultValue="3">
                <option value="1">Best of 1</option>
                <option value="3">Best of 3</option>
              </select>
            </label>
            <label>
              Finale{" "}
              <select name="finalBo" defaultValue="5">
                <option value="1">Best of 1</option>
                <option value="3">Best of 3</option>
                <option value="5">Best of 5</option>
              </select>
            </label>
          </span>
        </form>
        <button onClick={() => setDrawn(draw(players.filter((p) => [...drawn.teams.flatMap((t) => [t.a, t.b]), ...drawn.bench].includes(p.name))))}>
          Neu auslosen
        </button>
        <button onClick={() => setDrawn(null)}>Zurück</button>
      </div>
    </div>
  );
}
