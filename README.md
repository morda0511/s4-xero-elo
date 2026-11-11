# S4 Xero ELO

ELO-Rangliste für **S4 League Touchdown** auf dem Xero-Server: Next.js 15, deploybar auf Vercel.

## Features

| Bereich | Was drin ist |
|---|---|
| **Rangliste** | ELO, Rang-Tier, Winrate, S/N, K/D, Ø Punkte, MVPs, Peak, Trend-Sparkline, Form, Serie. Alle Spalten sortierbar. |
| **Spielerprofile** | ELO-Verlauf mit Tier-Bändern, Fortschritt zum nächsten Rang, bester Mitspieler, Angstgegner, Lieblingsgegner, größter Sprung, Mitspieler- und Gegner-Tabellen, Match-Historie mit ELO ± pro Match |
| **Ränge & Saisons** | Bronze → Silber → Gold → Platin → Diamant → Master → Legende. Saison-Reset auf 1000, Allzeit-Wertung parallel, Hall of Fame mit Podium und Rekorden |
| **Team-Balancer** | Spieler antippen → exakt die fairsten Teams (alle Kombinationen, bis 16 Spieler), Siegchance, 2 Alternativen, Regeln „zusammen/getrennt“, neue Spieler, Kopieren für Discord |
| **Head-to-Head** | Direkte Duelle, Bilanz als Team, Prognose, Stat-Vergleich, beide ELO-Kurven übereinander |
| **Matches** | Filter nach Spieler und Map, Seiten, Überraschungssiege. Match-Detail mit Siegchance vorher und ELO-Änderung pro Spieler |
| **Transparenz** | Seite „So funktioniert's“ erklärt die Formel |

### Das Rating (besser als reines ELO)
- **Team-ELO**: Durchschnitt der Teams, klassische Erwartungsformel
- **Punkteabstand**: 10:0 zählt bis zu 1,5× mehr als 10:9
- **Persönliche Leistung**: Wer im Team überdurchschnittlich punktet, bekommt bei Siegen bis zu 20 % mehr und verliert bei Niederlagen bis zu 20 % weniger
- **Platzierung**: Die ersten 10 Matches mit K=48, danach K=32. Ein Rang erst ab 5 Matches
- Alles steht in `lib/config.ts` und ist dort einstellbar. ELO wird bei jedem Aufruf aus den Rohdaten neu berechnet, Änderungen gelten also sofort rückwirkend.

## Schnellstart (Demo, ohne Datenbank)

```bash
npm install
npm run dev
```
Ohne `DATABASE_URL` läuft die Seite mit Beispieldaten. So kannst du sie sofort auf Vercel ansehen.

## Auf Vercel deployen

1. Projekt in ein GitHub-Repo pushen → auf vercel.com **Add New → Project** → Repo importieren → **Deploy**
2. **Datenbank:** im Vercel-Projekt **Storage → Create → Neon (Postgres)** wählen und mit dem Projekt verbinden. `DATABASE_URL` wird dann automatisch gesetzt.
3. Lokal `.env.local` anlegen (Vorlage: `.env.example`) und `DATABASE_URL` eintragen, dann:
   ```bash
   npm run db:setup     # Tabellen + "Saison 1" anlegen
   ```
4. In Vercel unter **Settings → Environment Variables** setzen: `ADMIN_PASSWORD`, `INGEST_TOKEN`, `CRON_SECRET` und für den Xero-Sync `XERO_COOKIE`. Danach neu deployen.

## Nur eure Crew

1. In Vercel `ADMIN_PASSWORD` setzen und neu deployen
2. `https://<deine-domain>/admin` öffnen und einloggen
3. Namen eintragen, mehrere durch Komma oder je eine Zeile. Spieler, die schon in Matches vorkamen, kannst du direkt antippen.

Ab dann gilt:
- Es zählen nur Matches, in denen **alle** Spieler zur Crew gehören.
- Falls ihr auch mit Gästen spielt: `CREW_MIN_SHARE=0.75` setzen (dann reichen z. B. 6 von 8). Gäste zählen dann fürs Rating mit, tauchen aber nirgends als Spieler auf.
- Der Xero-Sync fragt automatisch die Matchverläufe aller Crew-Mitglieder ab.
- Solange die Crew-Liste leer ist, werden alle Spieler gewertet.

## Woher kommen die Matches?

Es gibt drei Wege, die du beliebig kombinieren kannst. Gleiche Match-IDs werden überschrieben, doppelte Matches sind also kein Problem.

### A) Automatisch von xero.gg (`/api/cron/sync`)
Der Matchverlauf auf xero.gg ist nur eingeloggt sichtbar. Der Sync nutzt dafür den Cookie eines eingeloggten Accounts.

**Einmalig einrichten** (das Format der Xero-Daten ist nicht öffentlich, deshalb musst du es einmal anschauen):
1. Am PC auf xero.gg einloggen und `xero.gg/player/<DeinName>/matches` öffnen
2. F12 → **Network** → **Fetch/XHR** → Seite neu laden
3. Findest du eine Anfrage, die die Matches als JSON liefert: deren URL als `XERO_MATCHES_URL` eintragen (Spielername durch `{player}` ersetzen) und in `lib/sources/xero.ts` die Funktion `mapRawMatch` an die Feldnamen anpassen
4. `XERO_COOKIE` = der Wert von `cookie` unter **Request Headers** einer xero.gg-Anfrage

> Frag vorher beim Xero-Team nach, ob das in Ordnung ist, und nimm am besten einen Zweitaccount. Ein abgelaufener Cookie wird im Sync-Ergebnis gemeldet.

**Wie oft?** Vercel Hobby (gratis) erlaubt Crons nur 1× täglich (`vercel.json`). Für häufigere Syncs kannst du einen kostenlosen Dienst wie cron-job.org alle 15 Minuten aufrufen lassen:
```
GET https://<deine-domain>/api/cron/sync
Authorization: Bearer <CRON_SECRET>
```

### B) Per API (`POST /api/ingest`)
Für einen Discord-Bot, ein eigenes Skript oder die Datenquelle deines Kollegen:
```bash
curl -X POST https://<deine-domain>/api/ingest \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d @examples/matches.example.json
```

### C) Aus einer Datei
```bash
npm run import -- examples/matches.example.json
```

## Verwaltung (direkt in der Datenbank, z. B. Neon-Konsole)
- **Neue Saison:** `UPDATE seasons SET ends_at = now() WHERE ends_at IS NULL; INSERT INTO seasons (name, starts_at) VALUES ('Saison 2', now());`
- **Match aus der Wertung nehmen:** `UPDATE matches SET ignored = true WHERE id = '...';`
- **Umbenannte Spieler / Zweitaccounts zusammenführen:** `INSERT INTO player_aliases VALUES ('AlterName', 'NeuerName');`

## Projektstruktur
```
app/            Seiten (Rangliste, player/[name], matches, match/[id], h2h, balancer, seasons, about) + API
components/     UI, ELO-Chart (reines SVG, keine Chart-Library)
lib/elo.ts      Rating-Engine + alle Statistiken
lib/config.ts   Stellschrauben der Formel
lib/tiers.ts    Ränge
lib/balancer.ts Team-Balancer
lib/sources/    Xero-Sync
db/schema.sql   Datenbankschema
```
