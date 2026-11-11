/** Alle Stellschrauben des Rating-Systems an einem Ort. */
export const ELO_CONFIG = {
  /** Start-ELO jedes neuen Spielers (wie auf der alten Seite). Die ELO läuft über alle Seasons durch, kein Reset. */
  startElo: 1500,
  /** K-Faktor (konstant). */
  k: 32,
  /** Matches, bis ein Spieler in der Rangliste auftaucht (weniger = ausgeblendet). */
  minGamesForTier: 5,
};
