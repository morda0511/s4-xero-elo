# Projekt-Übergabe: S4 Xero ELO

Dieses Projekt wurde in einem Claude-Chat gebaut. Hier steht alles, was ein Agent wissen muss, um nahtlos weiterzumachen.
**Sprache mit dem Nutzer: Deutsch, locker, kurz.** Er ist kein Profi-Entwickler (wusste z. B. nicht, was Vercel ist), also Schritte einfach erklären.

## Ziel
Ein ELO-Dashboard für die eigene Crew auf dem **S4 League Xero Server** (xero.gg), Modus **Touchdown**.
Vorbild: https://s4-league-elo-dashboard-ovsx.vercel.app/ von einem Kollegen ("S4 League Stats – ELO, Winrates und Statistiken unserer S4-League-Touchdown-Matches"). Der Nutzer will es "deutlich besser".
Das Dashboard des Kollegen lädt seine Daten per JavaScript. Seine Datenquelle konnte bisher nicht eingesehen werden. Laut Nutzer muss der Kollege **nichts manuell eintragen**, die Daten kommen automatisch.

## Wünsche des Nutzers (alle umgesetzt)
- Lieferform: **Code-Projekt für Vercel** (Next.js)
- Spielerprofile + ELO-Verlauf
- Rang-Tiers & Saisons
- Team-Balancer
- Head-to-Head & Match-Historie
- **Nur die eigene Crew** in der Wertung → Admin-Seite `/admin` (Passwort) zum Eintragen der Crew

## Stand
- Vollständiges Next.js-15-Projekt (App Router, TypeScript, kein Tailwind, Charts als eigenes SVG). Details: `README.md`.
- Ohne `DATABASE_URL` läuft ein **Demo-Modus** mit Beispieldaten.
- Die Rechenlogik (`lib/elo.ts`, `lib/balancer.ts`, `lib/tiers.ts`, Crew-Filter) wurde mit Demodaten getestet.
- **Noch nie mit `next build` gebaut** (im Chat gab es keine Paketinstallation). → Als Erstes `npm install && npm run build` ausführen und Fehler beheben.
- Noch nicht auf GitHub/Vercel deployt.

## Offene Aufgaben (Reihenfolge)
1. `npm install`, `npm run build`, `npm run dev` → alle Seiten im Demo-Modus prüfen (/, /player/Kuro, /matches, /match/demo-1, /h2h?a=Kuro&b=Mira, /balancer, /seasons, /about, /admin).
2. **Datenquelle herausfinden:** Die Seite des Kollegen im Browser öffnen, DevTools → Network → Fetch/XHR, nachsehen, woher die Matchdaten kommen (Supabase? JSON-Datei? eigene API? xero.gg?).
3. Wahrscheinlich ist es xero.gg: Der Matchverlauf liegt unter `https://xero.gg/player/<Name>/matches` und ist **nur eingeloggt sichtbar**, eine öffentliche API ist nicht bekannt. Mit eingeloggtem Browser das echte Format ansehen und dann `lib/sources/xero.ts` → `mapRawMatch` (Feldnamen sind aktuell Vermutungen) bzw. den HTML-Parser fertigstellen.
4. Den Nutzer beim Deployen begleiten: GitHub-Repo → Vercel Import → Storage: Neon Postgres → `npm run db:setup` → Env-Variablen (`ADMIN_PASSWORD`, `INGEST_TOKEN`, `CRON_SECRET`, `XERO_COOKIE`) → `/admin` Crew eintragen.
5. Sync-Frequenz: Auf Vercel Hobby laufen Crons nur 1× täglich (`vercel.json`). Für häufigere Syncs einen externen Cron-Dienst (z. B. cron-job.org) auf `GET /api/cron/sync` mit `Authorization: Bearer <CRON_SECRET>` einrichten.

## Hinweise
- Automatisches Auslesen hinter dem xero.gg-Login kann gegen die Regeln von Xero verstoßen. Den Nutzer darauf hingewiesen: am besten beim Xero-Team fragen und einen Zweitaccount nutzen. Er sagte "passt schon".
- Rating-Formel in `lib/config.ts`: Team-Durchschnitts-ELO, Margin-of-Victory (bis 1,5×), Performance-Gewicht 20 % (Score vs. Team-Schnitt), Placement-K 48 für die ersten 10 Matches, sonst K 32, Rang ab 5 Matches. Ränge in `lib/tiers.ts`: Bronze <900, Silber 900, Gold 1000, Platin 1100, Diamant 1200, Master 1350, Legende 1500.
- ELO wird **immer komplett aus den Rohdaten neu berechnet** (kein gespeicherter ELO-Stand). Saisons filtern nach Datum, jede Saison startet bei 1000.
- Crew-Filter (`lib/data.ts`): `CREW_MIN_SHARE` (Standard 1 = nur reine Crew-Matches). Spieler außerhalb der Crew werden aus allen Listen entfernt.
- Datenwege: Xero-Sync (`/api/cron/sync`), `POST /api/ingest` (Bearer `INGEST_TOKEN`), `npm run import -- datei.json`. Upsert über die Match-ID.
- Nutzer arbeitet unter Windows.
