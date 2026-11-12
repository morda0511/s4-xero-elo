import { FireVideo } from "@/components/FireVideo";
import Link from "next/link";
import { nameColor, playerHref } from "@/lib/format";
import { charactersOf, levelImage, levelOf, type LoadoutItem } from "@/lib/levels";
import { ROLE_COLOR, type Role } from "@/lib/roles";

export function Avatar({ name, size }: { name: string; size?: number }) {
  const level = levelOf(name);
  if (level) {
    const px = size ?? 32;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className="level-logo"
        src={levelImage(level)}
        alt={`Level ${level}`}
        title={`Level ${level}`}
        width={px}
        height={px}
        loading="lazy"
      />
    );
  }
  return (
    <span
      className="avatar"
      style={{ background: nameColor(name), ...(size ? { width: size, height: size, fontSize: size * 0.4 } : {}) }}
    >
      {name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "?"}
    </span>
  );
}

const LEFT = ["hair", "face", "shirt", "pants"] as const;
const RIGHT = ["gloves", "shoes", "accessory", "pet"] as const;
const WEAPONS = ["weapon1", "weapon2", "weapon3", "skill"] as const;

function Slot({ item }: { item: LoadoutItem | null | undefined }) {
  if (!item) return <span className="slot empty" />;
  return (
    <span className="slot" title={item.name} style={item.rarity ? { boxShadow: `inset 0 0 0 1px ${item.rarity}88` } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.icon} alt={item.name} width={36} height={36} loading="lazy" />
    </span>
  );
}

/** Hover-Karte mit den Charakteren (wie auf xero.gg → Characters). */
function LoadoutCard({ name }: { name: string }) {
  const chars = charactersOf(name);
  if (!chars.length) return null;
  return (
    <span className="loadout-card" role="tooltip">
      <b className="loadout-title">{name}</b>
      <span className="loadout-chars">
        {chars.map((c) => (
          <span key={c.slot} className="loadout-char">
            <span className="loadout-slot-no">{c.slot}</span>
            <span className="loadout-body">
              <span className="loadout-col">{LEFT.map((k) => <Slot key={k} item={c.items[k]} />)}</span>
              <span className={`loadout-figure ${c.gender === "Female" ? "f" : "m"}`}>{c.gender === "Female" ? "♀" : "♂"}</span>
              <span className="loadout-col">{RIGHT.map((k) => <Slot key={k} item={c.items[k]} />)}</span>
            </span>
            <span className="loadout-weapons">{WEAPONS.map((k) => <Slot key={k} item={c.items[k]} />)}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

export function PlayerLink({ name, q, avatar = true, loadout = true, fire = false, up = false, color }: { name: string; q?: string; avatar?: boolean; loadout?: boolean; fire?: boolean; up?: boolean; color?: string }) {
  return (
    <span className={`player-hover${up ? " up" : ""}`}>
      <Link href={playerHref(name, q)} className="player-cell">
        {avatar && (fire ? (
          <span className="avatar-fire" title="Gerade heiß">
            <FireVideo />
            <Avatar name={name} />
          </span>
        ) : (
          <Avatar name={name} />
        ))}
        <span style={color ? { color } : undefined}>{name}</span>
      </Link>
      {loadout && <LoadoutCard name={name} />}
    </span>
  );
}

/** Rolle (Spielstil) statt Skill-Rang, wie auf der alten Seite. */
export function RoleBadge({ role }: { role: Role | null | undefined }) {
  if (!role) {
    return (
      <span className="tier" style={{ color: "var(--muted)", borderColor: "var(--line-strong)", background: "oklch(0.14 0.03 270 / 60%)" }}>
        <i style={{ background: "var(--muted)" }} />
        Rolle offen
      </span>
    );
  }
  const color = ROLE_COLOR[role];
  return (
    <span className="tier" style={{ color, borderColor: color, background: "oklch(0.14 0.03 270 / 60%)" }}>
      <i style={{ background: color }} />
      {role}
    </span>
  );
}

export function Form({ form }: { form: ("W" | "L" | "D")[] }) {
  const label = { W: "S", L: "N", D: "U" } as const;
  return (
    <span className="form" title="Letzte Matches (neuestes rechts)">
      {form.map((r, i) => (
        <b key={i} className={r}>
          {label[r]}
        </b>
      ))}
    </span>
  );
}

export function FlameIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2c.6 3.2-1.2 4.6-2.7 6.3C7.8 10 6.5 11.7 6.5 14.3a5.5 5.5 0 0 0 11 0c0-1.9-.8-3.3-1.7-4.4-.3 1.2-.9 2-1.8 2.4.5-3.6-.3-7.2-2-10.3Z" />
    </svg>
  );
}

export function TrophyIcon({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
    </svg>
  );
}

export function Streak({ streak }: { streak: number }) {
  if (streak >= 5)
    return (
      <span className="streak-hot" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <FlameIcon className="flicker" /> {streak}S
      </span>
    );
  if (streak >= 3) return <span className="streak-hot">{streak}S</span>;
  if (streak > 0) return <span className="pos">{streak}S</span>;
  if (streak < 0) return <span className="neg">{-streak}N</span>;
  return <span className="muted">–</span>;
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="card stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function WinBar({ value, color = "var(--win)" }: { value: number; color?: string }) {
  return (
    <div className="bar" title={`${Math.round(value * 100)}%`}>
      <span style={{ width: `${Math.round(value * 100)}%`, background: color }} />
    </div>
  );
}

export function DemoBanner({ demo }: { demo: boolean }) {
  if (!demo) return null;
  return (
    <div className="banner">
      Demo-Modus: Es ist noch keine Datenbank verbunden, daher siehst du Beispieldaten. Setze <code>DATABASE_URL</code> in
      Vercel, um echte Matches zu nutzen.
    </div>
  );
}
