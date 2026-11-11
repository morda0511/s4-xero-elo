import { TIER_COLOR, TIER_NAME, type Achievement } from "@/lib/achievements";

/** Auszeichnungen eines Spielers: freigeschaltete in Bronze/Silber/Gold, offene mit Fortschritt zur nächsten Stufe. */
export function Achievements({ items }: { items: Achievement[] }) {
  const earned = items.filter((a) => a.tier > 0);
  const gold = items.filter((a) => a.tier === 3).length;
  return (
    <section className="section">
      <div className="section-head">
        <h2>Auszeichnungen</h2>
        <span className="muted">
          {earned.length} von {items.length} freigeschaltet{gold ? ` · ${gold}× Gold` : ""} · Allzeit
        </span>
      </div>
      <div className="ach-grid">
        {items.map((a) => {
          const color = TIER_COLOR[a.tier];
          const prev = a.tier === 0 ? 0 : a.thresholds[a.tier - 1];
          const progress = a.next === null ? 1 : Math.max(0, Math.min(1, (a.value - prev) / (a.next - prev)));
          return (
            <div key={a.id} className={`card ach${a.tier === 0 ? " locked" : ""}`} style={{ ["--ach" as string]: color } as React.CSSProperties}>
              <div className="ach-top">
                <span className="ach-icon">{a.icon}</span>
                <span className="ach-tier" style={{ color }}>
                  {a.tier === 0 ? "gesperrt" : TIER_NAME[a.tier]}
                </span>
              </div>
              <div className="ach-name">{a.name}</div>
              <div className="ach-desc">{a.desc}</div>
              <div className="ach-value">{a.format(a.value)}</div>
              <div className="bar">
                <span style={{ width: `${progress * 100}%`, background: color }} />
              </div>
              <div className="ach-next muted">
                {a.next === null ? "Höchste Stufe erreicht" : `Nächste Stufe (${TIER_NAME[a.tier + 1]}): ${a.format(a.next)}`}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
