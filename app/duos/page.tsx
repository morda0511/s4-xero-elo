import Link from "next/link";
import { Suspense } from "react";
import { SeasonPicker } from "@/components/SeasonPicker";
import { DemoBanner, PlayerLink, WinBar } from "@/components/ui";
import { ALL_TIME, getDataset, seasonQuery } from "@/lib/data";
import { buildCombos, type Combo } from "@/lib/combos";
import { pct } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Duos & Teams" };

const SIZES = [
  { size: 2, label: "Duos", single: "Duo", min: 8 },
  { size: 3, label: "Trios", single: "Trio", min: 6 },
  { size: 4, label: "Teams (4)", single: "Team", min: 5 },
] as const;

type SortKey = "winrate" | "games" | "diff";

export default async function Duos({ searchParams }: { searchParams: Promise<{ season?: string; size?: string; sort?: string }> }) {
  const sp = await searchParams;
  const ds = await getDataset(sp.season);
  const q = seasonQuery(ds);
  const cfg = SIZES.find((s) => String(s.size) === sp.size) ?? SIZES[0];
  const sort: SortKey = sp.sort === "games" || sp.sort === "diff" ? sp.sort : "winrate";

  const all = buildCombos(ds.matches, cfg.size).filter((c) => c.games >= cfg.min);
  const rate = (c: Combo) => (c.games ? c.wins / c.games : 0);
  const avgDiff = (c: Combo) => (c.games ? c.diff / c.games : 0);
  const value: Record<SortKey, (c: Combo) => number> = { winrate: rate, games: (c) => c.games, diff: avgDiff };
  const rows = [...all].sort((a, b) => value[sort](b) - value[sort](a) || b.games - a.games).slice(0, 30);

  const best = [...all].sort((a, b) => rate(b) - rate(a) || b.games - a.games)[0];
  const most = [...all].sort((a, b) => b.games - a.games || rate(b) - rate(a))[0];
  const worst = [...all].sort((a, b) => rate(a) - rate(b) || b.games - a.games)[0];

  const href = (size: number, s: SortKey = sort) => `/duos?${q}&size=${size}&sort=${s}`;
  const sortLink = (key: SortKey, label: string) => (
    <th className="num">
      <Link href={href(cfg.size, key)} className={sort === key ? "sorted" : ""} scroll={false}>
        {label}
        {sort === key ? " ▾" : ""}
      </Link>
    </th>
  );

  const names = (c: Combo) => (
    <span className="combo-names">
      {c.players.map((n, i) => (
        <span key={n}>
          <PlayerLink name={n} q={q} loadout={false} />
          {i < c.players.length - 1 && <span className="muted combo-plus">+</span>}
        </span>
      ))}
    </span>
  );

  const highlight = (title: string, c: Combo | undefined) => (
    <div className="card stat">
      <div className="label">{title}</div>
      <div className="value combo-value">{c ? names(c) : "–"}</div>
      <div className="hint">{c ? `${pct(rate(c))} Winrate · ${c.wins}–${c.losses} in ${c.games} Matches` : `min. ${cfg.min} gemeinsame Matches`}</div>
    </div>
  );

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="page-hero">
        <div className="hero-top">
          <div>
            <h1>Duos &amp; Teams</h1>
          </div>
          <div className="filter-bar">
            <div className="seg">
              {SIZES.map((s) => (
                <Link key={s.size} href={href(s.size)} className={s.size === cfg.size ? "on" : undefined}>
                  {s.label}
                </Link>
              ))}
            </div>
            <Suspense>
              <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
            </Suspense>
          </div>
        </div>
      </section>

      <div className="grid g4">
        {highlight(`Bestes ${cfg.single}`, best)}
        {highlight("Meistgespielt", most)}
        {highlight(`Schwächstes ${cfg.single}`, worst)}
      </div>

      <div className="section card tight">
        {rows.length ? (
          <>
          <div className="duo-sort">
            <span className="muted">Sortieren:</span>
            {([["winrate", "Winrate"], ["games", "Matches"], ["diff", "Ø Diff"]] as const).map(([k, l]) => (
              <Link key={k} href={href(cfg.size, k)} scroll={false} className={sort === k ? "on" : undefined}>
                {l}
              </Link>
            ))}
          </div>
          <div className="table-wrap duo-wrap">
            <table className="duo-table">
              <thead>
                <tr>
                  <th className="rank">#</th>
                  <th>{cfg.label}</th>
                  {sortLink("games", "Matches")}
                  <th className="num">S–N</th>
                  {sortLink("winrate", "Winrate")}
                  <th className="hide-sm" style={{ width: "18%" }} />
                  {sortLink("diff", "Ø Punkte-Diff")}
                </tr>
              </thead>
              <tbody>
                {rows.map((c, i) => (
                  <tr key={c.key} className={i === 0 ? "duo-best" : undefined}>
                    <td className="rank">{i + 1}</td>
                    <td>{names(c)}</td>
                    <td className="num" data-label="Matches">{c.games}</td>
                    <td className="num" data-label="S–N">
                      <span className="pos">{c.wins}</span>–<span className="neg">{c.losses}</span>
                    </td>
                    <td className="num elo" data-label="Winrate">{pct(rate(c))}</td>
                    <td className="hide-sm">
                      <WinBar value={rate(c)} />
                    </td>
                    <td data-label="Ø Diff" className={`num delta ${avgDiff(c) > 0 ? "pos" : avgDiff(c) < 0 ? "neg" : "muted"}`}>
                      {avgDiff(c) > 0 ? "+" : ""}
                      {avgDiff(c).toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <p className="muted" style={{ padding: 16, margin: 0 }}>
            Noch keine {cfg.label} mit mindestens {cfg.min} gemeinsamen Matches in diesem Zeitraum.
          </p>
        )}
      </div>
    </>
  );
}
