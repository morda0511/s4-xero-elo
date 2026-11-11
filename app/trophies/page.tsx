import Link from "next/link";
import { DemoBanner, PlayerLink } from "@/components/ui";
import { buildAchievements, CATEGORIES, TIER_COLOR, TIER_NAME } from "@/lib/achievements";
import { ALL_TIME, getDataset } from "@/lib/data";
import { dayLabel } from "@/lib/format";
import { buildRecords } from "@/lib/records";
import { getRecentUnlocks } from "@/lib/unlocks";

export const dynamic = "force-dynamic";
export const metadata = { title: "Trophäenschrank" };

const POINTS = [0, 1, 2, 3];

export default async function Trophies() {
  const ds = await getDataset(ALL_TIME);
  const q = `season=${ALL_TIME}`;
  const players = [...ds.players.values()].filter((p) => p.games >= 5);
  const achOf = new Map(players.map((p) => [p.name, buildAchievements({ p, matches: ds.matches })]));
  const points = (name: string) => (achOf.get(name) ?? []).reduce((s, a) => s + POINTS[a.tier], 0);
  const count = (name: string, tier: number) => (achOf.get(name) ?? []).filter((a) => a.tier === tier).length;
  const ranked = [...players].sort((a, b) => points(b.name) - points(a.name) || count(b.name, 3) - count(a.name, 3));
  const records = buildRecords(ds.players, ds.matches);
  const unlocks = await getRecentUnlocks();

  const template = achOf.get(ranked[0]?.name ?? "") ?? [];
  const byDay = new Map<string, typeof unlocks>();
  for (const u of unlocks) byDay.set(u.date, [...(byDay.get(u.date) ?? []), u]);

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="page-hero">
        <p className="kicker">Allzeit · {template.length} Auszeichnungen</p>
        <h1>Trophäenschrank</h1>
        <p className="sub">Alle Auszeichnungen der Crew auf einen Blick, die seltensten Erfolge und die Rekorde.</p>
      </section>

      <h2>Rekorde</h2>
      <div className="grid g4" style={{ marginBottom: 6 }}>
        {records.map((r) => (
          <div key={r.id} className="card stat">
            <div className="label">
              {r.icon} {r.label}
            </div>
            <div className="value">{r.value}</div>
            <div className="hint">
              {r.holder.includes(" + ") || r.holder === "Crew-Match" ? (
                r.holder
              ) : (
                <Link className="link" href={`/player/${encodeURIComponent(r.holder)}?${q}`}>
                  {r.holder}
                </Link>
              )}
              {r.detail ? <span className="muted"> · {r.detail}</span> : null}
            </div>
          </div>
        ))}
      </div>

      <div className="split-grid section">
        <div className="card tight" style={{ minWidth: 0 }}>
          <h2 style={{ padding: "16px 16px 0" }}>Alle Auszeichnungen</h2>
          <div className="table-wrap">
            <table className="matrix">
              <thead>
                <tr>
                  <th>Auszeichnung</th>
                  {ranked.map((p) => (
                    <th key={p.name} className="num">
                      <PlayerLink name={p.name} q={q} loadout={false} avatar={false} />
                      <div className="matrix-pts">
                        <span style={{ color: TIER_COLOR[3] }}>{count(p.name, 3)}</span> · <span style={{ color: TIER_COLOR[2] }}>{count(p.name, 2)}</span> ·{" "}
                        <span style={{ color: TIER_COLOR[1] }}>{count(p.name, 1)}</span>
                      </div>
                    </th>
                  ))}
                  <th className="num">Gold</th>
                </tr>
              </thead>
              <tbody>
                {CATEGORIES.map((cat) => (
                  <>
                    <tr key={`c-${cat}`} className="matrix-cat">
                      <td colSpan={ranked.length + 2}>{cat}</td>
                    </tr>
                    {template
                      .filter((a) => a.category === cat)
                      .map((a) => {
                        const cells = ranked.map((p) => achOf.get(p.name)!.find((x) => x.id === a.id)!);
                        const golds = cells.filter((c) => c.tier === 3).length;
                        return (
                          <tr key={a.id}>
                            <td className="matrix-name">
                              <span className="matrix-icon">{a.icon}</span> {a.name}
                              <small className="muted"> {a.desc}</small>
                            </td>
                            {cells.map((c, i) => (
                              <td key={ranked[i].name} className="num">
                                <span className="medal" style={{ background: TIER_COLOR[c.tier], opacity: c.tier === 0 ? 0.35 : 1 }} aria-label={TIER_NAME[c.tier]} />
                                <small className="matrix-val">{c.format(c.value)}</small>
                              </td>
                            ))}
                            <td className="num" style={{ color: golds ? TIER_COLOR[3] : undefined }}>
                              {golds}×
                            </td>
                          </tr>
                        );
                      })}
                  </>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ padding: "6px 16px 14px", margin: 0, fontSize: 14 }}>
            Unter den Namen: Anzahl Gold · Silber · Bronze. Die Spalte „Gold" zeigt, wie viele Spieler die höchste Stufe erreicht haben (je kleiner, desto seltener).
          </p>
        </div>

        <aside className="split-side">
          <div className="card">
            <h2>Zuletzt freigeschaltet</h2>
            {unlocks.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                In den letzten Spielabenden wurde nichts Neues freigeschaltet.
              </p>
            ) : (
              [...byDay.entries()].map(([day, list]) => (
                <div key={day} className="unlock-day">
                  <div className="unlock-date">{dayLabel(day + "T12:00:00Z")}</div>
                  {list.map((u) => (
                    <div key={u.name + u.id} className="unlock-row">
                      <span className="medal" style={{ background: TIER_COLOR[u.tier] }} />
                      <span>
                        {u.icon} <b>{u.achName}</b> <span style={{ color: TIER_COLOR[u.tier] }}>{TIER_NAME[u.tier]}</span>
                        <br />
                        <Link className="link" href={`/player/${encodeURIComponent(u.name)}?${q}`}>
                          {u.name}
                        </Link>{" "}
                        <span className="muted">· {u.value}</span>
                      </span>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
