import loadouts from "../data/loadouts.json";

/**
 * Level und Charaktere der Crew (per Xero-API abgefragt, siehe scripts/fetch-loadouts.mjs).
 * Das Level-Logo kommt von xero.gg: /assets/img/grade/xero/<größe>/<level>.png
 */
export interface LoadoutItem { name: string; icon: string; rarity: string | null }
export interface Character { slot: number; gender: string | null; items: Record<string, LoadoutItem | null> }
interface PlayerLoadout { level: number | null; characters: Character[] }

const PLAYERS = (loadouts as unknown as { players: Record<string, PlayerLoadout> }).players;
export const loadoutsFetchedAt: string | null = (loadouts as unknown as { fetchedAt?: string }).fetchedAt ?? null;

function find(name: string): PlayerLoadout | null {
  const key = Object.keys(PLAYERS).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? PLAYERS[key] : null;
}

export const levelOf = (name: string): number | null => find(name)?.level ?? null;
export const charactersOf = (name: string): Character[] => find(name)?.characters ?? [];

export const levelImage = (level: number, size: 42 | 84 = 84) =>
  `https://xero.gg/assets/img/grade/xero/${size}/${level}.png`;
