/** Alle Stellschrauben des Rating-Systems an einem Ort. */
export const ELO_CONFIG = {
  /** Start-ELO jedes Spielers (und nach Saison-Reset). */
  startElo: 1000,
  /** Normaler K-Faktor. */
  k: 32,
  /** Höherer K-Faktor in den ersten Matches, damit neue Spieler schnell richtig eingestuft werden. */
  placementK: 48,
  placementGames: 10,
  /** Matches, bis ein Spieler einen Rang (Tier) bekommt. */
  minGamesForTier: 5,
  /**
   * Gewicht des Punkteabstands (Margin of Victory).
   * 0 = egal ob 10:9 oder 10:0. 0.5 = ein 10:0 zählt bis zu 1,5x.
   */
  marginWeight: 0.5,
  /** Maximaler Punkteabstand, auf den normiert wird (TD geht typischerweise bis 10). */
  marginCap: 10,
  /**
   * Gewicht der persönlichen Leistung (Score im Vergleich zum Team-Schnitt).
   * 0 = rein teambasiert. 0.2 = Top-Performer bekommen bis zu 20 % mehr
   * bei Siegen bzw. verlieren bis zu 20 % weniger bei Niederlagen.
   */
  performanceWeight: 0.2,
};
