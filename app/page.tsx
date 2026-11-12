import Link from "next/link";
import { Suspense } from "react";
import { Sparkline } from "@/components/EloChart";
import { MatchRow } from "@/components/MatchRow";
import { FireVideo } from "@/components/FireVideo";
import { RoleBadgeHover } from "@/components/RoleHover";
import { SeasonPicker } from "@/components/SeasonPicker";
import { DemoBanner, FlameIcon, Form, PlayerLink, RoleBadge, Streak, TrophyIcon } from "@/components/ui";
import { ALL_TIME, getDataset, seasonQuery } from "@/lib/data";
import { kd, pct, signed } from "@/lib/format";
import { TIER_COLOR, TIER_NAME } from "@/lib/achievements";
import { ELO_CONFIG } from "@/lib/config";
import { getRecentUnlocks } from "@/lib/unlocks";
import { styleStats, type StyleStats } from "@/lib/style";
import type { PlayerStats } from "@/lib/types";

export const dynamic = "force-dynamic";

type SortKey = "elo" | "winrate" | "games" | "kd" | "avgScore" | "peakElo" | "mvps";
const SORTS: Record<SortKey, (p: PlayerStats) => number> = {
  elo: (p) => p.elo,
  winrate: (p) => p.winrate,
  games: (p) => p.games,
  kd: (p) => p.kd ?? 0,
  avgScore: (p) => p.avgScore,
  peakElo: (p) => p.peakElo,
  mvps: (p) => p.mvps,
};

export default async function Leaderboard({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; sort?: string; all?: string; view?: string }>;
}) {
  const sp = await searchParams;
  const ds = await getDataset(sp.season);
  const q = seasonQuery(ds);
  const sort: SortKey = sp.sort && sp.sort in SORTS ? (sp.sort as SortKey) : "elo";
  const showAll = sp.all === "1";
  // Neu freigeschaltete Auszeichnungen der letzten Spielabende (nur Silber und Gold, läuft als Band durch)
  const unlocks = (await getRecentUnlocks()).filter((u) => u.tier >= 2).slice(0, 14);
  const view: "table" | "style" = sp.view === "style" ? "style" : "table";
  const styleMap = styleStats(ds.matches);
  type StyleKey = "tdShare" | "dmgShare" | "dmgPerMin" | "ptsPerMin" | "kd";
  const STYLE_KEYS: StyleKey[] = ["tdShare", "dmgShare", "dmgPerMin", "ptsPerMin", "kd"];
  const styleSort: StyleKey = STYLE_KEYS.includes(sp.sort as StyleKey) ? (sp.sort as StyleKey) : "tdShare";
  const sv = (name: string, k: StyleKey) => styleMap.get(name)?.[k as keyof StyleStats] as number | null | undefined;

  const all = [...ds.players.values()];
  const placed = all.filter((p) => p.games >= ELO_CONFIG.minGamesForTier);
  const list = (showAll ? all : placed).sort((a, b) => SORTS[sort](b) - SORTS[sort](a) || b.elo - a.elo);
  const eloRank = new Map([...placed].sort((a, b) => b.elo - a.elo).map((p, i) => [p.name, i + 1]));

  // Highlights
  const weekAgo = Date.now() - 7 * 86400_000;
  const gains = all
    .map((p) => ({
      p,
      gain: p.history.filter((h) => new Date(h.playedAt).getTime() >= weekAgo).reduce((s, h) => s + h.delta, 0),
    }))
    .sort((a, b) => b.gain - a.gain);
  const recentAll = [...ds.matches].reverse();
  // so viele Matches zeigen, dass die rechte Karte etwa so hoch ist wie die Spielerliste
  const recent = recentAll.slice(0, Math.max(4, Math.round((list.length * 45 + 40) / 86)));
  // Gerade heiß: genau EIN Spieler. Heiß-Punkte = ELO-Gewinn der letzten 7 Tage + 20 pro Sieg in Folge.
  // Voraussetzung: mindestens 3 Siege in Folge oder +100 ELO in 7 Tagen, sonst gibt es keinen.
  const gainOf = new Map(gains.map((g) => [g.p.name, g.gain]));
  const heat = (p: PlayerStats) => (gainOf.get(p.name) ?? 0) + 20 * Math.max(0, p.streak);
  const hotPlayer =
    [...placed]
      .filter((p) => p.streak >= 3 || (gainOf.get(p.name) ?? 0) >= 100)
      .sort((x, y) => heat(y) - heat(x) || y.elo - x.elo)[0] ?? null;
  const hotInfo = (p: PlayerStats): string | null => {
    if (p !== hotPlayer) return null;
    const g = gainOf.get(p.name) ?? 0;
    return [p.streak >= 3 ? `${p.streak} Siege in Folge` : null, g > 0 ? `${signed(g)} diese Woche` : null].filter(Boolean).join(" · ");
  };
  const podium = [...placed].sort((a, b) => b.elo - a.elo).slice(0, 5);
  // Anordnung: #4 #2 #1 #3 #5 (Platz 1 in der Mitte, etwas höher)
  const podiumOrder = [3, 1, 0, 2, 4].map((i) => podium[i]).filter(Boolean);
  const hotOthers = placed.filter((p) => !podium.includes(p) && hotInfo(p)).sort((a, b) => b.elo - a.elo);

  const sortLink = (key: SortKey, label: string, cls = "num") => (
    <th className={cls}>
      <Link href={`/?${q}&sort=${key}${showAll ? "&all=1" : ""}`} className={sort === key ? "sorted" : ""} scroll={false}>
        {label}
        {sort === key ? " ▾" : ""}
      </Link>
    </th>
  );

  const styleSortLink = (key: StyleKey, label: string) => (
    <th className="num">
      <Link href={`/?${q}&view=style&sort=${key}${showAll ? "&all=1" : ""}`} className={styleSort === key ? "sorted" : ""} scroll={false}>
        {label}
        {styleSort === key ? " ▾" : ""}
      </Link>
    </th>
  );
  const fmtPct = (v: number | null | undefined) => (v == null ? "–" : `${(v * 100).toFixed(1).replace(".", ",")} %`);
  const fmtNum = (v: number | null | undefined, d = 0) => (v == null ? "–" : v.toFixed(d).replace(".", ","));

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="hero">
        <div className="hero-top">
          <div>
            <p className="kicker">{ds.season ? `${ds.season.name} · Live` : "Allzeit"}</p>
            <h1>Rangliste</h1>
          </div>
          <div className="hero-side">
            <Suspense>
              <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
            </Suspense>
          </div>
        </div>

        {podiumOrder.length > 0 && (
          <div className="podium">
            {podiumOrder.map((p) => {
              const pos = podium.indexOf(p) + 1;
              const hot = hotInfo(p);
              return (
                <div key={p.name} className={`pod-cell ${pos === 1 ? "p1" : ""}`} style={{ "--rank": pos } as React.CSSProperties}>
                  <div className={`card ${hot ? "hot" : ""}`}>
                    {hot && <FireVideo />}
                  <div className="pod-top">
                    <span className="pod-rank">#{pos}</span>
                    {pos === 1 ? <TrophyIcon className="streak-hot" /> : null}
                  </div>
                  {hot && (
                    <div className="pod-hot">
                      <b>
                        <FlameIcon size={14} /> Gerade heiß
                      </b>
                      <span>{hot}</span>
                    </div>
                  )}
                  <div className="pod-name">
                    <PlayerLink name={p.name} q={q} loadout={false} />
                  </div>
                  <div className="pod-elo">
                    <RoleBadge role={ds.roles.get(p.name)?.role} />
                    <span className="elo">{p.elo}</span>
                  </div>
                  <div className="pod-stats">
                    <div><b>{pct(p.winrate)}</b><small>Winrate</small></div>
                    <div><b>{p.mvps}</b><small>MVP</small></div>
                    <div><b>{p.peakElo}</b><small>Peak</small></div>
                  </div>
                </div>
                  </div>
              );
            })}
          </div>
        )}

        {hotOthers.map((p) => (
          <div key={p.name} className="hot-band">
            <FireVideo />
            <span className="tag">
              <FlameIcon size={16} /> Gerade heiß
            </span>
            <b>
              <Link href={`/player/${encodeURIComponent(p.name)}?${q}`}>{p.name}</Link>
            </b>
            <span className="gain">{hotInfo(p)}</span>
          </div>
        ))}
      </section>

      {unlocks.length > 0 && (
        <div className="unlock-strip">
          <span className="unlock-label">Neu freigeschaltet</span>
          <div className="unlock-ticker">
            <div className="unlock-track" style={{ ["--dur" as string]: `${Math.max(24, unlocks.length * 6)}s` } as React.CSSProperties}>
              {[0, 1].map((copy) => (
                <div key={copy} className="unlock-set" aria-hidden={copy === 1 ? true : undefined}>
                  {unlocks.map((u) => (
                    <Link key={u.name + u.id} href={`/player/${encodeURIComponent(u.name)}?${q}`} className="unlock-chip" tabIndex={copy === 1 ? -1 : undefined}>
                      <span className="uc-icon" style={{ color: TIER_COLOR[u.tier], borderColor: TIER_COLOR[u.tier] }}>{u.icon}</span>
                      <span className="uc-body">
                        <span className="uc-top">
                          <b>{u.name}</b>
                          <span className="uc-tier" style={{ color: TIER_COLOR[u.tier] }}>{TIER_NAME[u.tier]}</span>
                        </span>
                        <span className="uc-name">{u.achName}</span>
                        <span className="uc-desc">{u.value} {u.desc}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <Link className="link unlock-all" href="/trophies">
            Trophäen →
          </Link>
        </div>
      )}

      <div className="home-grid section">
        <div className="home-left">
      <div className="card tight">
        <div className="card-bar">
          <div className="seg">
            <Link href={`/?${q}${showAll ? "&all=1" : ""}`} className={view === "table" ? "on" : undefined} scroll={false}>
              Rangliste
            </Link>
            <Link href={`/?${q}&view=style${showAll ? "&all=1" : ""}`} className={view === "style" ? "on" : undefined} scroll={false}>
              Spielstil
            </Link>
          </div>
          {view === "style" && <span className="muted card-bar-note">Anteile am eigenen Team · nur Matches mit Xero-Details</span>}
        </div>
        {view === "style" ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="rank">#</th>
                  <th>Spieler</th>
                  <th className="hide-sm">Rolle</th>
                  {styleSortLink("tdShare", "TD-Anteil")}
                  {styleSortLink("dmgShare", "DMG-Anteil")}
                  {styleSortLink("dmgPerMin", "DMG/Min")}
                  {styleSortLink("ptsPerMin", "PTS/Min")}
                  {styleSortLink("kd", "K/D")}
                  <th className="num hide-sm c-sm">Matches</th>
                </tr>
              </thead>
              <tbody>
                {[...(showAll ? all : placed)]
                  .sort((a, b) => (sv(b.name, styleSort) ?? -1) - (sv(a.name, styleSort) ?? -1) || b.elo - a.elo)
                  .map((p, i) => (
                    <tr key={p.name}>
                      <td className="rank">{i + 1}</td>
                      <td>
                        <PlayerLink name={p.name} q={q} />
                      </td>
                      <td className="hide-sm">
                        <RoleBadgeHover up={i >= 4} role={ds.roles.get(p.name)?.role} stats={ds.roles.get(p.name)} />
                      </td>
                      <td className="num elo">{fmtPct(sv(p.name, "tdShare"))}</td>
                      <td className="num">{fmtPct(sv(p.name, "dmgShare"))}</td>
                      <td className="num">{fmtNum(sv(p.name, "dmgPerMin"))}</td>
                      <td className="num">{fmtNum(sv(p.name, "ptsPerMin"), 2)}</td>
                      <td className="num">{fmtNum(sv(p.name, "kd"), 2)}</td>
                      <td className="num hide-sm c-sm muted">{styleMap.get(p.name)?.games ?? 0}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="rank">#</th>
                  <th>Spieler</th>
                  {sortLink("elo", "ELO")}
                  <th className="num" title="ELO-Änderung in den letzten 10 Matches">Δ 10</th>
                  <th className="hide-sm">Rolle</th>
                  {sortLink("winrate", "Winrate")}
                  {sortLink("games", "Matches")}
                  <th className="hide-sm c-sm">S / N</th>
                  {sortLink("kd", "K/D", "num hide-sm")}
                  {sortLink("avgScore", "Ø Punkte", "num hide-sm c-md")}
                  {sortLink("mvps", "MVP", "num hide-sm c-lg2")}
                  {sortLink("peakElo", "Peak", "num hide-sm c-xl")}
                  <th className="hide-sm c-xl">Trend</th>
                  <th className="hide-sm c-lg">Form</th>
                  <th>Serie</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p, i) => {
                  const r = eloRank.get(p.name);
                  return (
                    <tr key={p.name}>
                      <td className={`rank ${r && r <= 3 ? `r${r}` : ""}`}>{sort === "elo" ? (r ?? "–") : i + 1}</td>
                      <td>
                        <PlayerLink name={p.name} q={q} />
                      </td>
                      <td className="num elo">{p.elo}</td>
                      <td className="num delta">
                        {(() => {
                          const d = p.history.slice(-10).reduce((s, h) => s + h.delta, 0);
                          return <span className={d > 0 ? "pos" : d < 0 ? "neg" : "muted"}>{d > 0 ? `+${d}` : d}</span>;
                        })()}
                      </td>
                      <td className="hide-sm">
                        <RoleBadgeHover up={i >= 4} role={ds.roles.get(p.name)?.role} stats={ds.roles.get(p.name)} />
                      </td>
                      <td className="num">{pct(p.winrate)}</td>
                      <td className="num">{p.games}</td>
                      <td className="hide-sm c-sm">
                        <span className="pos">{p.wins}</span> / <span className="neg">{p.losses}</span>
                      </td>
                      <td className="num hide-sm">{kd(p.kd)}</td>
                      <td className="num hide-sm c-md">{p.avgScore.toFixed(0)}</td>
                      <td className="num hide-sm c-lg2">{p.mvps}</td>
                      <td className="num hide-sm c-xl muted">{p.peakElo}</td>
                      <td className="hide-sm c-xl">
                        <Sparkline points={p.history} />
                      </td>
                      <td className="hide-sm c-lg">
                        <Form form={p.form.slice(-5)} />
                      </td>
                      <td>
                        <Streak streak={p.streak} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
      <p className="sub" style={{ fontSize: 13, padding: "10px 14px 12px", margin: 0 }}>
        {showAll ? (
          <Link className="link" href={`/?${q}&sort=${sort}`}>
            Nur platzierte Spieler zeigen
          </Link>
        ) : (
          <>
            Spieler mit weniger als 5 Matches sind ausgeblendet.{" "}
            <Link className="link" href={`/?${q}&sort=${sort}&all=1`}>
              Alle zeigen
            </Link>
          </>
        )}
      </p>
      </div>
        </div>

        <aside className="home-right">
          <div className="card tight">
            <div style={{ padding: "16px 16px 4px", display: "flex", justifyContent: "space-between" }}>
              <h2>Letzte Matches</h2>
              <Link className="link" href={`/matches?${q}`}>
                Alle →
              </Link>
            </div>
            <div className="match-list">
              {recent.map((m) => (
                <MatchRow key={m.id} m={m} q={q} showDate />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
