import { TierBadge } from "@/components/ui";
import { ELO_CONFIG as C } from "@/lib/config";
import { TIERS } from "@/lib/tiers";

export const metadata = { title: "So funktioniert's" };

export default function About() {
  return (
    <div style={{ maxWidth: 760 }}>
      <h1>So funktioniert das Rating</h1>
      <p className="sub">Transparent, damit jeder nachvollziehen kann, warum er Punkte bekommt oder verliert.</p>

      <div className="section card">
        <h2>1. Teamstärke und Erwartung</h2>
        <p>
          Vor jedem Match wird die durchschnittliche ELO beider Teams verglichen. Daraus ergibt sich die erwartete
          Siegchance (klassische ELO-Formel). Gewinnt der Außenseiter, gibt es viele Punkte. Gewinnt der klare Favorit,
          gibt es wenige.
        </p>
      </div>
      <div className="section card">
        <h2>2. Wie hoch war der Sieg?</h2>
        <p>
          Ein 10:0 zählt mehr als ein 10:9. Der Punkteabstand verstärkt die Änderung um bis zu{" "}
          {Math.round(C.marginWeight * 100)} %.
        </p>
      </div>
      <div className="section card">
        <h2>3. Persönliche Leistung</h2>
        <p>
          Wer im eigenen Team überdurchschnittlich viele Punkte macht, bekommt bei einem Sieg bis zu{" "}
          {Math.round(C.performanceWeight * 100)} % mehr ELO und verliert bei einer Niederlage bis zu{" "}
          {Math.round(C.performanceWeight * 100)} % weniger. Mitgezogen werden lohnt sich also weniger als selbst zu carrien.
        </p>
      </div>
      <div className="section card">
        <h2>4. Platzierung</h2>
        <p>
          Alle starten mit {C.startElo} ELO. In den ersten {C.placementGames} Matches ändert sich die ELO schneller
          (K = {C.placementK} statt {C.k}), damit neue Spieler zügig richtig eingestuft werden. Einen Rang gibt es ab{" "}
          {C.minGamesForTier} Matches.
        </p>
      </div>
      <div className="section card">
        <h2>Ränge</h2>
        <div style={{ display: "grid", gap: 8 }}>
          {TIERS.map((t, i) => (
            <div key={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <TierBadge tier={t} />
              <span className="muted">
                {Number.isFinite(t.min) ? `ab ${t.min}` : `unter ${TIERS[i - 1].min}`}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="section card">
        <h2>Saisons</h2>
        <p>
          Jede Saison startet für alle wieder bei {C.startElo}. Die Allzeit-Wertung rechnet über alle Matches durchgehend.
          Weil alles aus den gespeicherten Matches neu berechnet wird, gelten Änderungen an der Formel sofort rückwirkend.
        </p>
      </div>
    </div>
  );
}
