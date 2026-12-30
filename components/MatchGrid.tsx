import { MatchRow } from "@/components/MatchRow";
import { dayKey, dayLabel } from "@/lib/format";
import type { ProcessedMatch } from "@/lib/types";

/** Matches nach Tag gruppiert, pro Tag ein Raster aus Match-Karten. */
export function MatchGrid({ matches, focus, q, admin }: { matches: ProcessedMatch[]; focus?: string; q?: string; admin?: boolean }) {
  const groups: { key: string; label: string; items: ProcessedMatch[] }[] = [];
  for (const m of matches) {
    const key = dayKey(m.playedAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(m);
    else groups.push({ key, label: dayLabel(m.playedAt), items: [m] });
  }
  return (
    <div className="day-groups">
      {groups.map((g) => (
        <section key={g.key}>
          <h2 className="day-head">
            {g.label} <small>{g.items.length} {g.items.length === 1 ? "Match" : "Matches"}</small>
          </h2>
          <div className="match-grid">
            {g.items.map((m) => (
              <MatchRow key={m.id} m={m} focus={focus} q={q} rich admin={admin} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
