"use client";

import { useMemo, useState } from "react";
import { balanceTeams, type Split } from "@/lib/balancer";

interface P {
  name: string;
  elo: number;
  games: number;
}

export function BalancerClient({ players }: { players: P[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guests, setGuests] = useState<P[]>([]);
  const [together, setTogether] = useState<[string, string][]>([]);
  const [apart, setApart] = useState<[string, string][]>([]);
  const [pairA, setPairA] = useState("");
  const [pairB, setPairB] = useState("");
  const [copied, setCopied] = useState(false);

  const pool = useMemo(() => [...guests, ...players], [guests, players]);
  const byName = useMemo(() => new Map(pool.map((p) => [p.name, p])), [pool]);
  const visible = pool.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()));

  const toggle = (n: string) => setSelected((s) => (s.includes(n) ? s.filter((x) => x !== n) : s.length >= 16 ? s : [...s, n]));

  const { results, error } = useMemo((): { results: Split[]; error?: string } => {
    if (selected.length < 2) return { results: [] };
    try {
      const r = balanceTeams(
        selected.map((n) => ({ name: n, elo: byName.get(n)!.elo })),
        { top: 3, together, apart },
      );
      return r.length ? { results: r } : { results: [], error: "Mit diesen Regeln ist keine Aufteilung möglich." };
    } catch (e) {
      return { results: [], error: (e as Error).message };
    }
  }, [selected, byName, together, apart]);

  const copy = async (s: Split) => {
    const txt = `Team Alpha (Ø ${Math.round(s.avgA)}): ${s.teamA.map((p) => p.name).join(", ")}\nTeam Beta (Ø ${Math.round(s.avgB)}): ${s.teamB.map((p) => p.name).join(", ")}`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* Clipboard nicht verfügbar */
    }
  };

  const addRule = (kind: "together" | "apart") => {
    if (!pairA || !pairB || pairA === pairB) return;
    (kind === "together" ? setTogether : setApart)((r) => [...r, [pairA, pairB]]);
    setPairA("");
    setPairB("");
  };

  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card">
        <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          <input placeholder="Spieler suchen …" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ flex: 1, minWidth: 140 }} />
          <button onClick={() => setSelected([])} disabled={!selected.length}>
            Leeren ({selected.length})
          </button>
        </div>
        <div className="pick-grid">
          {visible.map((p) => (
            <div key={p.name} className={`pick ${selected.includes(p.name) ? "on" : ""}`} onClick={() => toggle(p.name)}>
              <span>{p.name}</span>
              <small>{p.elo}</small>
            </div>
          ))}
        </div>
        <form
          style={{ display: "flex", gap: 8, marginTop: 14 }}
          onSubmit={(e) => {
            e.preventDefault();
            const n = guestName.trim();
            if (!n || byName.has(n)) return;
            setGuests((g) => [{ name: n, elo: 1000, games: 0 }, ...g]);
            setSelected((s) => [...s, n]);
            setGuestName("");
          }}
        >
          <input placeholder="Neuer Spieler (startet mit 1000)" value={guestName} onChange={(e) => setGuestName(e.target.value)} style={{ flex: 1, minWidth: 0 }} />
          <button type="submit" style={{ flex: "none" }}>
            Hinzufügen
          </button>
        </form>

        <details style={{ marginTop: 14 }}>
          <summary className="muted" style={{ cursor: "pointer" }}>
            Regeln (z. B. Duo-Queue oder Rivalen trennen)
          </summary>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <select value={pairA} onChange={(e) => setPairA(e.target.value)}>
              <option value="">Spieler</option>
              {selected.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <select value={pairB} onChange={(e) => setPairB(e.target.value)}>
              <option value="">Spieler</option>
              {selected.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <button type="button" onClick={() => addRule("together")}>
              Zusammen
            </button>
            <button type="button" onClick={() => addRule("apart")}>
              Getrennt
            </button>
          </div>
          <ul style={{ margin: "10px 0 0", paddingLeft: 18, fontSize: 14 }}>
            {together.map(([a, b], i) => (
              <li key={`t${i}`}>
                {a} + {b} zusammen{" "}
                <a className="link" onClick={() => setTogether((r) => r.filter((_, j) => j !== i))} style={{ cursor: "pointer" }}>
                  entfernen
                </a>
              </li>
            ))}
            {apart.map(([a, b], i) => (
              <li key={`a${i}`}>
                {a} / {b} getrennt{" "}
                <a className="link" onClick={() => setApart((r) => r.filter((_, j) => j !== i))} style={{ cursor: "pointer" }}>
                  entfernen
                </a>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <div className="grid">
        {selected.length < 2 && <div className="card muted">Wähle mindestens 2 Spieler aus (max. 16).</div>}
        {error && <div className="card neg">{error}</div>}
        {results.map((s, i) => (
          <div key={i} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h2 style={{ margin: 0 }}>{i === 0 ? "Fairste Aufteilung" : `Alternative ${i}`}</h2>
              <button onClick={() => copy(s)}>{copied ? "Kopiert ✓" : "Kopieren"}</button>
            </div>
            <div className="prob" style={{ marginBottom: 6 }}>
              <div className="a" style={{ width: `${s.winProbA * 100}%` }} />
              <div className="b" style={{ width: `${(1 - s.winProbA) * 100}%` }} />
            </div>
            <p className="muted" style={{ fontSize: 13, margin: "0 0 12px" }}>
              Siegchance {Math.round(s.winProbA * 100)} : {Math.round((1 - s.winProbA) * 100)} · ELO-Differenz {s.diff.toFixed(0)}
            </p>
            <div className="teams">
              {(["A", "B"] as const).map((t) => {
                const team = t === "A" ? s.teamA : s.teamB;
                return (
                  <div key={t} className={`team-box ${t === "A" ? "a" : "b"}`}>
                    <b className={t === "A" ? "team-a" : "team-b"}>
                      {t === "A" ? "Alpha" : "Beta"} · Ø {Math.round(t === "A" ? s.avgA : s.avgB)}
                    </b>
                    <ul>
                      {[...team]
                        .sort((a, b) => b.elo - a.elo)
                        .map((p) => (
                          <li key={p.name}>
                            <span>{p.name}</span>
                            <span className="muted">{p.elo}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
