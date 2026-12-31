export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);
export const kd = (v: number | null) => (v === null ? "–" : v.toFixed(2));

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

/** Nur das Datum (die Uhrzeit ist bei vielen Matches nur ein Platzhalter). */
export function dateShort(iso: string) {
  return new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Berlin" });
}

/** Ungefähre Uhrzeit, z. B. "ca. 22:40". */
export const clock = (iso: string) => `ca. ${new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })}`;

/** Schlüssel + Überschrift für die Gruppierung nach Tag. */
export const dayKey = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
export function dayLabel(iso: string) {
  return new Date(iso).toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" });
}

export function relative(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 3600) return `vor ${Math.max(1, Math.round(diff / 60))} Min.`;
  if (diff < 86400) return `vor ${Math.round(diff / 3600)} Std.`;
  const d = Math.round(diff / 86400);
  return d === 1 ? "gestern" : `vor ${d} Tagen`;
}

/** Stabile Farbe pro Spielername für Avatare. */
export function nameColor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 85% 68%)`;
}

export const playerHref = (name: string, q?: string) => `/player/${encodeURIComponent(name)}${q ? `?${q}` : ""}`;
