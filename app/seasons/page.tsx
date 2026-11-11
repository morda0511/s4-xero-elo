import Link from "next/link";
import { DemoBanner, RoleBadge } from "@/components/ui";
import { getDataset } from "@/lib/data";
import { pct } from "@/lib/format";
import { ELO_CONFIG } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata = { title: "Saisons & Hall of Fame" };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

export default async function Seasons() {
  const base = await getDataset("all");
  const seasons = [...base.seasons].reverse();
  const data = await Promise.all(seasons.map((s) => getDataset(s.id)));

  // Allzeit-Rekorde
  const all = [...base.players.values()];
  const rec = (label: string, p: (typeof all)[number] | undefined, value: string) => ({ label, p, value });
  const by = <T,>(xs: T[], f: (x: T) => number) => [...xs].sort((a, b) => f(b) - f(a))[0];
  const qualified = all.filter((p) => p.games >= 20);
  const records = [
    rec("Höchste ELO aller Zeiten", by(all, (p) => p.peakElo), String(by(all, (p) => p.peakElo)?.peakElo ?? "–")),
    rec("Längste Siegesserie", by(all, (p) => p.bestWinStreak), `${by(all, (p) => p.bestWinStreak)?.bestWinStreak ?? 0} Siege`),
    rec("Meiste Matches", by(all, (p) => p.games), `${by(all, (p) => p.games)?.games ?? 0}`),
    rec("Meiste MVPs", by(all, (p) => p.mvps), `${by(all, (p) => p.mvps)?.mvps ?? 0}`),
    rec("Beste Winrate (ab 20 Matches)", by(qualified, (p) => p.winrate), qualified.length ? pct(by(qualified, (p) => p.winrate).winrate) : "–"),
  ];

  return (
    <>
      <DemoBanner demo={base.demo} />
      <section className="page-hero">
        <p className="kicker">Hall of Fame</p>
        <h1>Saisons &amp; Rekorde</h1>
        <p className="sub">Die ELO läuft über alle Saisons durch (Start 1500, kein Reset). Eine Saison zeigt, wer in diesem Zeitraum am stärksten war.</p>
      </section>

      <div className="card tight">
        <h2 style={{ padding: "16px 16px 0" }}>Allzeit-Rekorde</h2>
        <table>
          <tbody>
            {records.map((r) => (
              <tr key={r.label}>
                <td className="muted">{r.label}</td>
                <td>
                  {r.p ? (
                    <Link className="link" href={`/player/${encodeURIComponent(r.p.name)}?season=all`}>
                      {r.p.name}
                    </Link>
                  ) : (
                    "–"
                  )}
                </td>
                <td className="num" style={{ fontWeight: 800 }}>
                  {r.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!seasons.length && (
        <p className="section muted">
          Noch keine Saisons angelegt. Lege sie in der Tabelle <code>seasons</code> an (siehe README).
        </p>
      )}

      {seasons.map((s, i) => {
        const ds = data[i];
        const top = [...ds.players.values()]
          .filter((p) => p.games >= ELO_CONFIG.minGamesForTier)
          .sort((a, b) => b.elo - a.elo)
          .slice(0, 3);
        const order = [top[1], top[0], top[2]];
        return (
          <div key={s.id} className="section">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
              <h2>
                {s.name} {!s.endsAt && <span className="chip">laufend</span>}
              </h2>
              <span className="muted" style={{ fontSize: 13 }}>
                {fmt(s.startsAt)} – {s.endsAt ? fmt(s.endsAt) : "heute"} · {ds.matches.length} Matches ·{" "}
                <Link className="link" href={`/?season=${s.id}`}>
                  Rangliste →
                </Link>
              </span>
            </div>
            {top.length ? (
              <div className="season-podium">
                {order.map((p, j) =>
                  p ? (
                    <Link key={p.name} href={`/player/${encodeURIComponent(p.name)}?season=${s.id}`} className={`card ${j === 1 ? "p1" : ""}`}>
                      <div style={{ fontSize: 28 }}>{["🥈", "🥇", "🥉"][j]}</div>
                      <div style={{ fontWeight: 800, fontSize: 18, margin: "4px 0" }}>{p.name}</div>
                      <div className="elo">{p.elo}</div>
                      <div style={{ marginTop: 6 }}>
                        <RoleBadge role={ds.roles.get(p.name)?.role} />
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                        {pct(p.winrate)} · {p.games} Matches
                      </div>
                    </Link>
                  ) : (
                    <div key={j} />
                  ),
                )}
              </div>
            ) : (
              <p className="muted">Noch keine platzierten Spieler.</p>
            )}
          </div>
        );
      })}
    </>
  );
}
