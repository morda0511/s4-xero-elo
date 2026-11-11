import { charactersOf, loadoutsFetchedAt, type Character, type LoadoutItem } from "@/lib/levels";
import { dateShort } from "@/lib/format";

const TYPE: Record<string, string> = {
  hair: "Haare", face: "Gesicht", shirt: "Oberteil", pants: "Hose", gloves: "Handschuhe", shoes: "Schuhe",
  accessory: "Accessoire", pet: "Pet", weapon1: "Waffe 1", weapon2: "Waffe 2", weapon3: "Waffe 3", skill: "Skill",
};
const LEFT = ["hair", "face", "shirt", "pants"] as const;
const RIGHT = ["gloves", "shoes", "accessory", "pet"] as const;
const WEAPONS = ["weapon1", "weapon2", "weapon3", "skill"] as const;

function Eq({ kind, item }: { kind: string; item: LoadoutItem | null | undefined }) {
  return (
    <div className={`eq ${item ? "" : "empty"}`} title={item ? `${TYPE[kind]}: ${item.name}` : `${TYPE[kind]}: leer`}>
      <small className="type">{TYPE[kind]}</small>
      <span className="slot big" style={item?.rarity ? { boxShadow: `inset 0 0 0 1px ${item.rarity}99, 0 0 12px ${item.rarity}33` } : undefined}>
        {item && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.icon} alt={item.name} width={52} height={52} loading="lazy" />
        )}
      </span>
      <small className="name" style={item?.rarity ? { color: item.rarity } : undefined}>
        {item ? item.name : "–"}
      </small>
    </div>
  );
}

function CharacterPanel({ c }: { c: Character }) {
  return (
    <div className="card char-panel">
      <div className="char-head">
        <span className="char-no">Charakter {c.slot}</span>
        <span className={`char-gender ${c.gender === "Female" ? "f" : "m"}`}>{c.gender === "Female" ? "♀ Weiblich" : "♂ Männlich"}</span>
      </div>
      <div className="char-body">
        <div className="char-col">
          {LEFT.map((k) => (
            <Eq key={k} kind={k} item={c.items[k]} />
          ))}
        </div>
        <div className={`char-fig ${c.gender === "Female" ? "f" : "m"}`}>{c.gender === "Female" ? "♀" : "♂"}</div>
        <div className="char-col">
          {RIGHT.map((k) => (
            <Eq key={k} kind={k} item={c.items[k]} />
          ))}
        </div>
      </div>
      <div className="char-weapons">
        {WEAPONS.map((k) => (
          <Eq key={k} kind={k} item={c.items[k]} />
        ))}
      </div>
    </div>
  );
}

/** Alle Charaktere eines Spielers mit Kleidung, Waffen und Skill (Daten aus der Xero-API, täglich aktualisiert). */
export function Characters({ name }: { name: string }) {
  const chars = charactersOf(name);
  if (!chars.length) return null;
  return (
    <section className="section">
      <div className="section-head">
        <h2>Charaktere &amp; Ausrüstung</h2>
        {loadoutsFetchedAt && <span className="muted">Stand {dateShort(loadoutsFetchedAt)}</span>}
      </div>
      <div className="char-grid">
        {chars.map((c) => (
          <CharacterPanel key={c.slot} c={c} />
        ))}
      </div>
    </section>
  );
}
