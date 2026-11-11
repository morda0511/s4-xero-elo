import { Suspense } from "react";
import { SeasonPicker } from "@/components/SeasonPicker";
import { DemoBanner } from "@/components/ui";
import { ALL_TIME, getDataset } from "@/lib/data";
import { BalancerClient } from "./BalancerClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team-Balancer" };

export default async function Balancer({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const sp = await searchParams;
  // Standard: Allzeit-ELO, weil sie auf den meisten Matches beruht.
  const ds = await getDataset(sp.season ?? ALL_TIME);
  const players = [...ds.players.values()]
    .map((p) => ({ name: p.name, elo: p.elo, games: p.games, lastPlayed: p.lastPlayed ?? "" }))
    .sort((a, b) => b.lastPlayed.localeCompare(a.lastPlayed));

  return (
    <>
      <DemoBanner demo={ds.demo} />
      <section className="page-hero">
        <div className="hero-top">
          <div>
            <p className="kicker">Faire Teams</p>
            <h1>Team-Balancer</h1>
            <p className="sub">Wer ist heute online? Auswählen und die fairsten Teams nach ELO bekommen.</p>
          </div>
          <Suspense>
            <SeasonPicker seasons={ds.seasons} current={ds.season?.id ?? ALL_TIME} />
          </Suspense>
        </div>
      </section>
      <BalancerClient players={players} />
    </>
  );
}
