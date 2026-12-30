import Link from "next/link";
import { Suspense } from "react";
import { MatchGrid } from "@/components/MatchGrid";
import { SeasonPicker } from "@/components/SeasonPicker";
import { DemoBanner } from "@/components/ui";
import { isAdmin } from "@/lib/auth";
import { ALL_TIME, getDataset, seasonQuery } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Matches" };

const PER_PAGE = 48;

export default async function Matches({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; player?: string; map?: string; page?: string; msg?: string }>;
}) {
  const sp = await searchParams;
  const ds = await getDataset(sp.season);
  const admin = await isAdmin();
  const q = seasonQuery(ds);
  const maps = [...new Set(ds.matches.map((m) => m.map).filter(Boolean) as string[])].sort();
  const players = [...ds.players.keys()].sort((a, b) => a.localeCompare(b));

  let list = [...ds.matches].reverse();
  if (sp.player) list = list.filter((m) => m.deltas[sp.player!]);
  if (sp.map) list = list.filter((m) => m.map === sp.map);
  const page = Math.max(1, Number(sp.page) || 1);
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const upsets = ds.matches.filter((m) => m.winner && (m.winner === "A" ? m.winProbA : 1 - m.winProbA) < 0.4).length;

  const href = (p: number) => {
    const u = new URLSearchParams({ season: ds.season?.id ?? ALL_TIME });
    if (sp.player) u.set("player", sp.player);
    if (sp.map) u.set("map", sp.map);
    u.set("page", String(p));
    return `/matches?${u}`;
  };

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="page-hero">
        <div className="hero-top">
          <div>
            <h1>Matches</h1>
            <p className="sub">
              {list.length} Matches · {upsets} Überraschungssiege
            </p>
          </div>
          <div className="filter-bar">
            <form>
              <input type="hidden" name="season" value={ds.season?.id ?? ALL_TIME} />
              <select name="player" defaultValue={sp.player ?? ""}>
                <option value="">Alle Spieler</option>
                {players.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
              <select name="map" defaultValue={sp.map ?? ""}>
                <option value="">Alle Maps</option>
                {maps.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <button className="primary" type="submit">
                Filtern
              </button>
              {(sp.player || sp.map) && (
                <Link className="link" href={`/matches?${q}`}>
                  Zurücksetzen
                </Link>
              )}
            </form>
            <Suspense>
              <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
            </Suspense>
          </div>
        </div>
      </section>

      {sp.msg && admin && <div className="banner">{sp.msg}</div>}
      {admin && (
        <p className="muted">
          Admin-Modus ·{" "}
          <Link className="link" href="/admin">
            Entfernte Matches zurückholen
          </Link>
        </p>
      )}

      {shown.length ? (
        <MatchGrid matches={shown} focus={sp.player} q={q} admin={admin} />
      ) : (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            Keine Matches gefunden.
          </p>
        </div>
      )}

      {pages > 1 && (
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 20, alignItems: "center" }}>
          {page > 1 && (
            <Link href={href(page - 1)}>
              <button>← Neuer</button>
            </Link>
          )}
          <span className="muted">
            Seite {page} / {pages}
          </span>
          {page < pages && (
            <Link href={href(page + 1)}>
              <button>Älter →</button>
            </Link>
          )}
        </div>
      )}
    </>
  );
}
