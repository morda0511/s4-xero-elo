import { CATEGORIES, TIER_COLOR, TIER_NAME, type Achievement, type Category } from "@/lib/achievements";

/** Welche Kategorien in einer Reihe stehen. */
const GROUPS: Category[][] = CATEGORIES.reduce<Category[][]>((g, c) => {
  if (c === "Auftritte") g[g.length - 1].push(c);
  else g.push([c]);
  return g;
}, []);

function Card({ a }: { a: Achievement }) {
  const color = TIER_COLOR[a.tier];
  const prev = a.tier === 0 ? 0 : a.thresholds[a.tier - 1];
  const progress = a.next === null ? 1 : Math.max(0, Math.min(1, (a.value - prev) / (a.next - prev)));
  return (
    <div className={`card ach${a.tier === 0 ? " locked" : ""}`} style={{ ["--ach" as string]: color } as React.CSSProperties}>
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
      <div className="ach-next muted">{a.next === null ? "Höchste Stufe erreicht" : `Nächste Stufe (${TIER_NAME[a.tier + 1]}): ${a.format(a.next)}`}</div>
    </div>
  );
}

/** Auszeichnungen eines Spielers nach Themen: freigeschaltete in Bronze/Silber/Gold, offene mit Fortschritt. */
export function Achievements({ items }: { items: Achievement[] }) {
  const earned = items.filter((a) => a.tier > 0).length;
  const counts = ([5, 4, 3, 2, 1] as const).map((tier) => ({ tier, n: items.filter((a) => a.tier === tier).length }));
  return (
    <section className="section">
      <div className="section-head">
        <h2>Auszeichnungen</h2>
        <span className="muted">
          {earned} von {items.length}
          {counts
            .filter((c) => c.n > 0)
            .map((c) => (
              <span key={c.tier}>
                {" · "}
                <span style={{ color: TIER_COLOR[c.tier] }}>
                  {c.n}× {TIER_NAME[c.tier]}
                </span>
              </span>
            ))}
          {" · Allzeit"}
        </span>
      </div>
      {GROUPS.map((group) => (
        <div key={group.join()} className={group.length > 1 ? "ach-row" : undefined}>
          {group.map((cat) => {
            const list = items.filter((a) => a.category === cat);
            if (!list.length) return null;
            return (
              <div key={cat} className="ach-cat">
                <h3 className="ach-cat-title">
                  {cat} <small>{list.filter((a) => a.tier > 0).length}/{list.length}</small>
                </h3>
                <div className="ach-grid">
                  {list.map((a) => (
                    <Card key={a.id} a={a} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}
