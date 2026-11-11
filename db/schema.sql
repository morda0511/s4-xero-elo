-- S4 Xero ELO – Datenbankschema (PostgreSQL, z. B. Neon über Vercel Marketplace)
-- Es werden nur Rohdaten gespeichert. ELO, Ränge und Statistiken werden daraus berechnet.

CREATE TABLE IF NOT EXISTS matches (
  id          TEXT PRIMARY KEY,              -- Match-ID aus der Quelle (z. B. Xero)
  played_at   TIMESTAMPTZ NOT NULL,
  map         TEXT,
  mode        TEXT DEFAULT 'TD',
  score_a     INT NOT NULL,
  score_b     INT NOT NULL,
  source      TEXT,                          -- 'xero', 'manual', 'import' …
  ignored     BOOLEAN NOT NULL DEFAULT FALSE, -- Match aus der Wertung nehmen (z. B. Fun-Runde)
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS matches_played_at_idx ON matches (played_at);

CREATE TABLE IF NOT EXISTS match_players (
  match_id    TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  team        CHAR(1) NOT NULL CHECK (team IN ('A', 'B')),
  score       INT NOT NULL DEFAULT 0,
  kills       INT,
  deaths      INT,
  touchdowns  INT,
  PRIMARY KEY (match_id, name)
);
CREATE INDEX IF NOT EXISTS match_players_name_idx ON match_players (name);

-- Umbenennungen / Zweitaccounts zusammenführen: alias -> canonical
CREATE TABLE IF NOT EXISTS player_aliases (
  alias       TEXT PRIMARY KEY,
  canonical   TEXT NOT NULL
);

-- Eure Crew: nur diese Spieler erscheinen in der Wertung (leer = alle)
CREATE TABLE IF NOT EXISTS crew_members (
  name        TEXT PRIMARY KEY,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seasons (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ                    -- NULL = laufende Saison
);

-- Beispiel: erste Saison anlegen
-- INSERT INTO seasons (name, starts_at) VALUES ('Saison 1', '2026-11-01');
