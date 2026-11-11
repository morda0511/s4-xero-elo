import Link from "next/link";
import { DemoBanner, PlayerLink } from "@/components/ui";
import { buildAchievements, CATEGORIES, TIER_COLOR, TIER_NAME, type Achievement, type Category } from "@/lib/achievements";
import { ALL_TIME, getDataset } from "@/lib/data";
import { dayLabel } from "@/lib/format";
import { buildRecords } from "@/lib/records";
import { getRecentUnlocks } from "@/lib/unlocks";

export const dynamic = "force-dynamic";
export const metadata = { title: "Trophäenschrank" };

const POINTS = [0, 1, 2, 3];

export default async function Trophies({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const sp = await searchParams;
  const ds = await getDataset(ALL_TIME);
  const q = `season=${ALL_TIME}`;
  const cat = CATEGORIES.find((c) => c === sp.cat) as Category | undefined;

  const players = [...ds.players.values()].filter((p) => p.games >= 5);
  const achOf = new Map(players.map((p) => [p.name, buildAchievements({ p, matches: ds.matches })]));
  const tiers = (name: string) => achOf.get(name) ?? [];
  const points = (name: string) => tiers(name).reduce((s, a) => s + POINTS[a.tier], 0);
  const count = (name: string, tier: number) => tiers(name).filter((a) => a.tier === tier).length;
  const ranked = [...players].sort((a, b) => points(b.name) - points(a.name) || count(b.name, 3) - count(a.name, 3));
  const maxPoints = Math.max(1, ...ranked.map((p) => points(p.name)));

  const records = buildRecords(ds.players, ds.matches);
  const unlocks = await getRecentUnlocks();
  const byDay = new Map<string, typeof unlocks>();
  for (const u of unlocks) byDay.set(u.date, [...(byDay.get(u.date) ?? []), u]);

  // Pro Auszeichnung: die drei Besten
  const template: Achievement[] = achOf.get(ranked[0]?.name ?? "") ?? [];
  const board = template
    .filter((a) => !cat || a.category === cat)
    .map((a) => {
      const all = ranked.map((p) => ({ name: p.name, a: tiers(p.name).find((x) => x.id === a.id)! }));
      const top = [...all].sort((x, y) => y.a.value - x.a.value).filter((x) => x.a.tier > 0).slice(0, 3);
      return { a, top, golds: all.filter((x) => x.a.tier === 3).length, total: all.length };
    });
  const shownCats = CATEGORIES.filter((c) => board.some((b) => b.a.category === c));

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="page-hero">
        <p className="kicker">Allzeit · {template.length} Auszeichnungen</p>
        <h1>Trophäenschrank</h1>
        <p className="sub">Wer sammelt am meisten? Gold zählt 3, Silber 2, Bronze 1 Punkt.</p>
      </section>

      <div className="split-grid">
        <div className="card tight" style={{ minWidth: 0 }}>
          <h2 style={{ padding: "16px 16px 0" }}>Sammler-Rangliste</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="rank">#</th>
                  <th>Spieler</th>
                  <th className="num" style={{ color: TIER_COLOR[3] }}>Gold</th>
                  <th className="num" style={{ color: TIER_COLOR[2] }}>Silber</th>
                  <th className="num" style={{ color: TIER_COLOR[1] }}>Bronze</th>
                  <th className="num">Punkte</th>
                  <th className="hide-sm" style={{ width: "28%" }} />
                </tr>
              </thead>
              <tbody>
                {ranked.map((p, i) => (
                  <tr key={p.name}>
                    <td className="rank">{i + 1}</td>
                    <td>
                      <PlayerLink name={p.name} q={q} loadout={false} />
                    </td>
                    <td className="num elo" style={{ color: TIER_COLOR[3] }}>{count(p.name, 3)}</td>
                    <td className="num elo" style={{ color: TIER_COLOR[2] }}>{count(p.name, 2)}</td>
                    <td className="num elo" style={{ color: TIER_COLOR[1] }}>{count(p.name, 1)}</td>
                    <td className="num elo">{points(p.name)}</td>
                    <td className="hide-sm">
                      <div className="bar">
                        <span style={{ width: `${(points(p.name) / maxPoints) * 100}%`, background: TIER_COLOR[3] }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="split-side">
          <div className="card">
            <h2>Rekorde</h2>
            <div className="rec-list">
              {records.map((r) => (
                <div key={r.id} className="rec-row">
                  <span className="rec-icon">{r.icon}</span>
                  <span className="rec-main">
                    <span className="rec-label">{r.label}</span>
                    <span className="rec-holder">
                      {r.holder.includes(" + ") || r.holder === "Crew-Match" ? (
                        r.holder
                      ) : (
                        <Link className="link" href={`/player/${encodeURIComponent(r.holder)}?${q}`}>
                          {r.holder}
                        </Link>
                      )}
                      {r.detail ? <span className="muted"> · {r.detail}</span> : null}
                    </span>
                  </span>
                  <b className="rec-value">{r.value}</b>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <section className="section">
        <div className="section-head">
          <h2>Auszeichnungen</h2>
          <div className="seg">
            <Link href="/trophies" className={!cat ? "on" : undefined} scroll={false}>
              Alle
            </Link>
            {CATEGORIES.map((c) => (
              <Link key={c} href={`/trophies?cat=${encodeURIComponent(c)}`} className={cat === c ? "on" : undefined} scroll={false}>
                {c}
              </Link>
            ))}
          </div>
        </div>
        <p className="muted" style={{ margin: "0 0 4px" }}>
          Pro Auszeichnung siehst du die drei Besten und wie viele Spieler die höchste Stufe (Gold) erreicht haben.
        </p>

        {shownCats.map((c) => (
          <div key={c} className="ach-cat">
            <h3 className="ach-cat-title">{c}</h3>
            <div className="trophy-grid">
              {board
                .filter((b) => b.a.category === c)
                .map(({ a, top, golds, total }) => (
                  <div key={a.id} className="card trophy">
                    <div className="trophy-head">
                      <span className="trophy-icon">{a.icon}</span>
                      <span>
                        <span className="trophy-name">{a.name}</span>
                        <span className="trophy-desc">{a.desc}</span>
                      </span>
                    </div>
                    <div className="holders">
                      {top.length === 0 ? (
                        <div className="muted holder-none">Noch niemand</div>
                      ) : (
                        top.map((h, i) => (
                          <div key={h.name} className="holder-row">
                            <span className="holder-rank">{i + 1}</span>
                            <span className="medal" style={{ background: TIER_COLOR[h.a.tier] }} />
                            <Link className="holder-name" href={`/player/${encodeURIComponent(h.name)}?${q}`}>
                              {h.name}
                            </Link>
                            <b className="holder-val">{h.a.format(h.a.value)}</b>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="trophy-foot muted">
                      {golds === 0 ? "Noch kein Gold vergeben" : `${golds} von ${total} haben ${TIER_NAME[3]}`}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </section>

      <section className="section">
        <div className="card">
          <h2>Zuletzt freigeschaltet</h2>
          {unlocks.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              In den letzten Spielabenden wurde nichts Neues freigeschaltet.
            </p>
          ) : (
            <div className="unlock-cols">
              {[...byDay.entries()].map(([day, list]) => (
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
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
