import { RoleBadge } from "@/components/ui";
import { ROLE_COLOR, ROLE_INFO, type Role, type RoleStats } from "@/lib/roles";

const AXES: { key: keyof RoleStats["index"]; label: string }[] = [
  { key: "offense", label: "Offense" },
  { key: "defense", label: "Defense" },
  { key: "rebounds", label: "Rebounds" },
  { key: "goals", label: "Touchdowns" },
  { key: "kills", label: "Kills" },
  { key: "killAssists", label: "Kill-Assists" },
];

const MAX = 2; // Außenring = doppelter Teamschnitt
const R = 62;
const C = 98;

const pt = (i: number, v: number) => {
  const a = (-90 + (360 / AXES.length) * i) * (Math.PI / 180);
  const r = (Math.min(v, MAX) / MAX) * R;
  return [C + Math.cos(a) * r, C + Math.sin(a) * r] as const;
};

/** Netzdiagramm: wie weit liegt der Spieler bei jedem Bereich über (>1) oder unter (<1) dem Schnitt seines Teams? */
function Radar({ stats, color }: { stats: RoleStats; color: string }) {
  const poly = AXES.map((a, i) => pt(i, stats.index[a.key]).join(",")).join(" ");
  return (
    <svg viewBox="0 0 196 196" width="196" height="196" role="img" aria-label="Rollen-Netzdiagramm" style={{ display: "block", margin: "0 auto" }}>
      {[0.5, 1, 1.5, 2].map((ring) => (
        <polygon
          key={ring}
          points={AXES.map((_, i) => pt(i, ring).join(",")).join(" ")}
          fill="none"
          stroke={ring === 1 ? color : "currentColor"}
          strokeOpacity={ring === 1 ? 0.75 : 0.18}
          strokeDasharray={ring === 1 ? "4 3" : undefined}
          strokeWidth={ring === 1 ? 1.2 : 1}
        />
      ))}
      {AXES.map((_, i) => {
        const [x, y] = pt(i, MAX);
        return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="currentColor" strokeOpacity={0.18} />;
      })}
      <polygon points={poly} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={2} strokeLinejoin="round" />
      {AXES.map((a, i) => {
        const [x, y] = pt(i, stats.index[a.key]);
        return <circle key={a.key} cx={x} cy={y} r={3} fill={color} />;
      })}
      {AXES.map((a, i) => {
        const [lx, ly] = pt(i, MAX * 1.32);
        const anchor = lx < C - 6 ? "end" : lx > C + 6 ? "start" : "middle";
        return (
          <text key={a.key} x={lx} y={ly - 2} textAnchor={anchor} fontSize="10" fill="currentColor" opacity={0.85}>
            <tspan x={lx}>{a.label}</tspan>
            <tspan x={lx} dy="11" fontWeight={700} fill={color}>
              ×{stats.index[a.key].toFixed(2)}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}

/** Rollen-Abzeichen; beim Drüberfahren erscheint das Netzdiagramm mit der Erklärung. */
export function RoleBadgeHover({ role, stats, up = false }: { role: Role | null | undefined; stats?: RoleStats; up?: boolean }) {
  if (!role || !stats) return <RoleBadge role={role} />;
  const color = ROLE_COLOR[role];
  return (
    <span className={`role-hover${up ? " up" : ""}`}>
      <RoleBadge role={role} />
      <span className="role-card" role="tooltip">
        <b style={{ color }} className="role-card-title">
          {role}
        </b>
        <span className="role-card-info">{ROLE_INFO[role]}</span>
        <Radar stats={stats} color={color} />
        <small className="muted">
          Wert 1,0 = Schnitt des eigenen Teams · {stats.games} Matches mit Xero-Details
        </small>
      </span>
    </span>
  );
}
