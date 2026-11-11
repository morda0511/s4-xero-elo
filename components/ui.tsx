import Link from "next/link";
import { nameColor, playerHref } from "@/lib/format";
import { charactersOf, levelImage, levelOf, type LoadoutItem } from "@/lib/levels";
import { tierFor, type Tier } from "@/lib/tiers";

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

export function PlayerLink({ name, q, avatar = true }: { name: string; q?: string; avatar?: boolean }) {
  return (
    <span className="player-hover">
      <Link href={playerHref(name, q)} className="player-cell">
        {avatar && <Avatar name={name} />}
        <span>{name}</span>
      </Link>
      <LoadoutCard name={name} />
    </span>
  );
}

export function TierBadge({ tier, elo, games }: { tier?: Tier; elo?: number; games?: number }) {
  const t = tier ?? tierFor(elo ?? 0, games ?? 0);
  return (
    <span className="tier" style={{ color: t.color, borderColor: `${t.color}55`, background: `${t.color}14` }}>
      <i style={{ background: t.color }} />
      {t.name}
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

export function Streak({ streak }: { streak: number }) {
  if (streak >= 3) return <span className="streak-hot">🔥 {streak}S</span>;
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
