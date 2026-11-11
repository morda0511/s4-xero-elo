import { TIERS } from "@/lib/tiers";
import type { HistoryPoint } from "@/lib/types";

interface Series {
  name: string;
  color: string;
  points: HistoryPoint[];
}

/**
 * Server-gerendertes SVG – keine Chart-Library, lädt sofort, funktioniert ohne JS.
 * Zeigt Tier-Grenzen als Hintergrundbänder, Peak-Markierung und Start-Linie.
 */
export function EloChart({ series, start = 1000, height = 260 }: { series: Series[]; start?: number; height?: number }) {
  const W = 800;
  const H = height;
  const pad = { l: 46, r: 14, t: 14, b: 28 };
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return <p className="muted">Noch zu wenige Matches für einen Verlauf.</p>;

  const times = all.map((p) => new Date(p.playedAt).getTime());
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const elos = [start, ...all.map((p) => p.elo)];
  const lo = Math.floor((Math.min(...elos) - 25) / 50) * 50;
  const hi = Math.ceil((Math.max(...elos) + 25) / 50) * 50;

  const x = (iso: string) => pad.l + ((new Date(iso).getTime() - t0) / Math.max(1, t1 - t0)) * (W - pad.l - pad.r);
  const y = (e: number) => pad.t + (1 - (e - lo) / (hi - lo)) * (H - pad.t - pad.b);

  const ticks: number[] = [];
  const step = hi - lo > 600 ? 200 : hi - lo > 250 ? 100 : 50;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);

  const bands = TIERS.map((t, i) => {
    const top = i === 0 ? hi : TIERS[i - 1].min;
    const bottom = Number.isFinite(t.min) ? t.min : lo;
    return { t, top: Math.min(hi, top), bottom: Math.max(lo, bottom) };
  }).filter((b) => b.top > b.bottom);

  const months: { label: string; x: number }[] = [];
  const d = new Date(t0);
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  while (d.getTime() <= t1) {
    if (d.getTime() >= t0) months.push({ label: d.toLocaleDateString("de-DE", { month: "short" }), x: x(d.toISOString()) });
    d.setUTCMonth(d.getUTCMonth() + 1);
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="ELO-Verlauf" style={{ display: "block" }}>
      {bands.map((b) => (
        <g key={b.t.id}>
          <rect x={pad.l} width={W - pad.l - pad.r} y={y(b.top)} height={y(b.bottom) - y(b.top)} fill={b.t.color} opacity={0.05} />
          <text x={W - pad.r - 4} y={y(b.top) + 12} textAnchor="end" fontSize="10" fill={b.t.color} opacity={0.7}>
            {b.t.name}
          </text>
        </g>
      ))}
      {ticks.map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#222c45" strokeDasharray={v === start ? "0" : "3 4"} />
          <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#8a96b0">
            {v}
          </text>
        </g>
      ))}
      {months.map((m) => (
        <text key={m.label + m.x} x={m.x} y={H - 8} fontSize="11" fill="#8a96b0" textAnchor="middle">
          {m.label}
        </text>
      ))}
      {series.map((s) => {
        if (!s.points.length) return null;
        const first = s.points[0];
        const pts = [`${x(first.playedAt)},${y(start)}`, ...s.points.map((p) => `${x(p.playedAt)},${y(p.elo)}`)];
        const peak = s.points.reduce((a, b) => (b.elo > a.elo ? b : a));
        const last = s.points[s.points.length - 1];
        const gid = `g-${s.name.replace(/[^a-z0-9]/gi, "")}`;
        return (
          <g key={s.name}>
            {series.length === 1 && (
              <>
                <defs>
                  <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon
                  points={`${x(first.playedAt)},${H - pad.b} ${pts.join(" ")} ${x(last.playedAt)},${H - pad.b}`}
                  fill={`url(#${gid})`}
                />
              </>
            )}
            <polyline points={pts.join(" ")} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx={x(peak.playedAt)} cy={y(peak.elo)} r="4" fill={s.color}>
              <title>{`Peak ${s.name}: ${peak.elo}`}</title>
            </circle>
            <circle cx={x(last.playedAt)} cy={y(last.elo)} r="5" fill="#070a12" stroke={s.color} strokeWidth="2.5" />
          </g>
        );
      })}
    </svg>
  );
}

export function Sparkline({ points, width = 90, height = 26 }: { points: HistoryPoint[]; width?: number; height?: number }) {
  const last = points.slice(-20);
  if (last.length < 2) return <span className="muted">–</span>;
  const vals = last.map((p) => p.elo);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pts = vals
    .map((v, i) => `${(i / (vals.length - 1)) * width},${height - 2 - ((v - lo) / Math.max(1, hi - lo)) * (height - 4)}`)
    .join(" ");
  const up = vals[vals.length - 1] >= vals[0];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline points={pts} fill="none" stroke={up ? "var(--win)" : "var(--loss)"} strokeWidth="1.8" />
    </svg>
  );
}
