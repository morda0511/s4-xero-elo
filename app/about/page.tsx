import { RoleBadge } from "@/components/ui";
import { ELO_CONFIG as C } from "@/lib/config";
import { MIN_ROLE_GAMES, ROLES, ROLE_INFO } from "@/lib/roles";

export const metadata = { title: "So funktioniert's" };

export default function About() {
  return (
    <div style={{ maxWidth: 860 }}>
      <section className="page-hero">
        <p className="kicker">Transparenz</p>
        <h1>So funktioniert das Rating</h1>
        <p className="sub">Damit jeder nachvollziehen kann, warum er Punkte bekommt oder verliert.</p>
      </section>

      <div className="grid">
        <div className="card">
          <h2>1. ELO – jeder gegen den Schnitt der Gegner</h2>
          <p>
            Alle starten mit <b>{C.startElo} ELO</b>. Nach jedem Match wird jeder Spieler einzeln gewertet: Seine ELO wird mit dem Durchschnitt
            der gegnerischen ELO verglichen. Daraus ergibt sich die erwartete Siegchance (klassische ELO-Formel). Gewinnt der Außenseiter,
            gibt es viele Punkte, gewinnt der klare Favorit, nur wenige. Der K-Faktor ist immer <b>{C.k}</b>, ein Sieg bringt höchstens +{C.k},
            eine Niederlage kostet höchstens −{C.k}. Spielstand, Kills oder Score ändern daran nichts, es zählt nur Sieg oder Niederlage.
          </p>
        </div>

        <div className="card">
          <h2>2. Welche Matches zählen</h2>
          <p>
            Nur Touchdown-Matches, in denen <b>ausschließlich Crew-Spieler</b> mitspielen. Außerdem müssen die Teams gleich groß sein
            (mindestens 2v2) und es muss einen Sieger geben. Spieler, die weniger als die Hälfte des Matches dabei waren (Nachzügler,
            Leaver), werden nicht gewertet. Einzelne Matches können von Hand ausgenommen werden.
          </p>
        </div>

        <div className="card">
          <h2>3. Saisons</h2>
          <p>
            Die ELO läuft über alle Saisons <b>ohne Reset</b> weiter. Eine Saison filtert nur die angezeigten Matches und Statistiken. Eine
            neue Saison beginnt, wenn die Crew lange (über 90 Tage) nicht gespielt hat. Weil alles aus den gespeicherten Matches neu berechnet
            wird, gelten Änderungen an der Formel sofort rückwirkend.
          </p>
        </div>

        <div className="card">
          <h2>4. Rollen – der Spielstil</h2>
          <p>
            Statt eines Skill-Rangs bekommt jeder eine Rolle, die zeigt, <b>wie</b> er spielt. Sie ergibt sich aus Offense, Defense, Rebounds,
            Touchdowns und Kills im Vergleich zum Schnitt des eigenen Teams im selben Match (so sind 2v2 und 4v4 vergleichbar). Eine Rolle gibt
            es ab {MIN_ROLE_GAMES} Matches mit Xero-Details. Wer bei keinem Bereich klar über dem Teamschnitt liegt, ist Allrounder.
          </p>
          <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
            {ROLES.map((r) => (
              <div key={r} style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 12, alignItems: "center" }}>
                <div>
                  <RoleBadge role={r} />
                </div>
                <span className="muted">{ROLE_INFO[r]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2>5. Rangliste &amp; Platzierung</h2>
          <p>
            In der Rangliste stehen Spieler ab {C.minGamesForTier} gewerteten Matches. Wer weniger gespielt hat, ist mit „Alle zeigen"
            sichtbar. „Δ 10" ist die ELO-Änderung der letzten 10 Matches. „Gerade heiß" bekommt, wer die meisten Heiß-Punkte hat: ELO-Gewinn der
            letzten 7 Tage plus 20 pro Sieg in Folge (mindestens 3 Siege in Folge oder +100 ELO).
          </p>
        </div>
      </div>
    </div>
  );
}
