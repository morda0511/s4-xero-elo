import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EloChart } from "@/components/EloChart";
import { Achievements } from "@/components/Achievements";
import { Characters } from "@/components/Characters";
import { MatchGrid } from "@/components/MatchGrid";
import { SeasonPicker } from "@/components/SeasonPicker";
import { Avatar, DemoBanner, Form, RoleBadge, Stat, Streak, WinBar } from "@/components/ui";
import { buildAchievements } from "@/lib/achievements";
import { ALL_TIME, getDataset, seasonQuery } from "@/lib/data";
import { bestTeammate, favoriteVictim, nemesis } from "@/lib/elo";
import { kd, nameColor, pct, playerHref, relative, signed } from "@/lib/format";
import { ROLE_COLOR, ROLE_INFO } from "@/lib/roles";
import { ELO_CONFIG } from "@/lib/config";
import type { Relation } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }) {
  return { title: decodeURIComponent((await params).name) };
}

export default async function PlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ name: string }>;
  searchParams: Promise<{ season?: string }>;
}) {
  const name = decodeURIComponent((await params).name);
  const sp = await searchParams;
  const ds = await getDataset(sp.season);
  const q = seasonQuery(ds);
  const p = ds.players.get(name);

  if (!p) {
    // Spieler existiert evtl. nur in einer anderen Saison
    const any = await getDataset(ALL_TIME);
    if (!any.players.has(name)) notFound();
    return (
      <>
        <div className="page-head">
          <h1>{name}</h1>
          <Suspense>
            <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
          </Suspense>
        </div>
        <p className="muted">
          {name} hat in {ds.season?.name ?? "diesem Zeitraum"} noch nicht gespielt.{" "}
          <Link className="link" href={playerHref(name, `season=${ALL_TIME}`)}>
            Allzeit-Statistik ansehen
          </Link>
        </p>
      </>
    );
  }

  // Auszeichnungen zählen über die gesamte Laufzeit (nicht nur die gewählte Saison)
  const career = await getDataset(ALL_TIME);
  const careerPlayer = career.players.get(name) ?? p;
  const achievements = buildAchievements({ p: careerPlayer, matches: career.matches });
  const roleInfo = ds.roles.get(name);
  const role = roleInfo?.role ?? null;
  const ranked = [...ds.players.values()].filter((x) => x.games >= ELO_CONFIG.minGamesForTier).sort((a, b) => b.elo - a.elo);
  const rank = ranked.findIndex((x) => x.name === name) + 1;
  const mate = bestTeammate(p);
  const nem = nemesis(p);
  const victim = favoriteVictim(p);
  const myMatches = ds.matches.filter((m) => m.deltas[name]).reverse();
  const biggestWin = [...p.history].sort((a, b) => b.delta - a.delta)[0];
  const biggestLoss = [...p.history].sort((a, b) => a.delta - b.delta)[0];

  const relTable = (title: string, rows: Relation[], label: string) => (
    <div className="card tight">
      <h2 style={{ padding: "16px 16px 0" }}>{title}</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Spieler</th>
              <th className="num">Matches</th>
              <th className="num">{label}</th>
              <th style={{ width: "35%" }} />
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 8).map((r) => (
              <tr key={r.name}>
                <td>
                  <Link href={playerHref(r.name, q)} style={{ fontWeight: 700 }}>
                    {r.name}
                  </Link>
                </td>
                <td className="num">{r.games}</td>
                <td className="num">{pct(r.wins / r.games)}</td>
                <td>
                  <WinBar value={r.wins / r.games} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const byGames = (o: Record<string, Relation>) => Object.values(o).sort((a, b) => b.games - a.games);

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="page-hero profile-hero">
        <div className="hero-top">
          <div className="hero-profile">
            <Avatar name={name} size={84} />
            <div>
              <p className="kicker">{ds.season ? ds.season.name : "Allzeit"} · Spielerprofil</p>
              <h1>{name}</h1>
              <div className="chips-row">
                <RoleBadge role={role} />
                {rank > 0 && (
                  <span className="chip">
                    #{rank} von {ranked.length}
                  </span>
                )}
                {p.lastPlayed && <span className="chip">zuletzt {relative(p.lastPlayed)}</span>}
              </div>
            </div>
          </div>
          <div className="profile-right">
            <div className="profile-elo">
              <div className="hero-elo">
                {p.elo}
              </div>
              <div className="muted">ELO · Peak {p.peakElo}</div>
            </div>
            <div className="filter-bar">
              <Link href={`/h2h?a=${encodeURIComponent(name)}&${q}`}>
                <button>Vergleichen</button>
              </Link>
              <Suspense>
                <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
              </Suspense>
            </div>
          </div>
        </div>

        <div className="rank-progress">
          {role ? (
            <>
              <b style={{ color: ROLE_COLOR[role] }}>{role}</b> <span className="muted">– {ROLE_INFO[role]}</span>
            </>
          ) : (
            <span className="muted">
              Eine Rolle (Spielstil) gibt es ab 5 Matches mit Xero-Details – bisher {roleInfo?.games ?? 0}.
            </span>
          )}
        </div>
      </section>

      <div className="grid stats8">
        <Stat label="Winrate" value={pct(p.winrate)} hint={`${p.wins} S · ${p.losses} N${p.draws ? ` · ${p.draws} U` : ""}`} />
        <Stat label="Matches" value={p.games} hint={<Form form={p.form} />} />
        <Stat label="K/D" value={kd(p.kd)} hint={`${p.kills} Kills · ${p.deaths} Tode`} />
        <Stat label="Ø Punkte" value={p.avgScore.toFixed(0)} hint={`${p.touchdowns} TD · ${p.mvps}× MVP`} />
        <Stat label="Aktuelle Serie" value={<Streak streak={p.streak} />} hint={`Beste: ${p.bestWinStreak} Siege`} />
        <Stat label="ELO-Spanne" value={`${p.lowestElo}–${p.peakElo}`} hint="Tiefst- und Höchstwert" />
        <Stat
          label="Größter Sprung"
          value={biggestWin ? <span className="pos">{signed(biggestWin.delta)}</span> : "–"}
          hint={biggestLoss ? <>schlimmster: <span className="neg">{signed(biggestLoss.delta)}</span></> : undefined}
        />
        <Stat label="MVP-Quote" value={pct(p.games ? p.mvps / p.games : 0)} hint="höchster Score im Match" />
      </div>

      <div className="profile-grid section">
        <div className="card">
          <h2>ELO-Verlauf</h2>
          <EloChart series={[{ name, color: nameColor(name), points: p.history }]} start={ELO_CONFIG.startElo} />
        </div>
        <aside className="profile-side">
          <Stat
            label="Bester Mitspieler"
            value={mate ? <Link href={playerHref(mate.name, q)}>{mate.name}</Link> : "–"}
            hint={mate ? `${pct(mate.wins / mate.games)} Winrate in ${mate.games} Matches` : "min. 3 gemeinsame Matches"}
          />
          <Stat
            label="Angstgegner"
            value={nem ? <Link href={playerHref(nem.name, q)}>{nem.name}</Link> : "–"}
            hint={nem ? `nur ${pct(nem.wins / nem.games)} Siege in ${nem.games} Duellen` : "min. 3 Duelle"}
          />
          <Stat
            label="Lieblingsgegner"
            value={victim ? <Link href={playerHref(victim.name, q)}>{victim.name}</Link> : "–"}
            hint={victim ? `${pct(victim.wins / victim.games)} Siege in ${victim.games} Duellen` : "min. 3 Duelle"}
          />
        </aside>
      </div>

      <Achievements items={achievements} />

      <Characters name={name} />

      <div className="section grid g2">
        {relTable("Mitspieler", byGames(p.teammates), "Winrate zusammen")}
        {relTable("Gegner", byGames(p.opponents), "Winrate gegen")}
      </div>

      <section className="section">
        <h2>Match-Historie</h2>
        <MatchGrid matches={myMatches.slice(0, 36)} focus={name} q={q} />
        {myMatches.length > 36 && (
          <p style={{ marginTop: 16 }}>
            <Link className="link" href={`/matches?player=${encodeURIComponent(name)}&${q}`}>
              Alle {myMatches.length} Matches ansehen →
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
