# Betrieb: Wie die Daten laufen

## Wo liegt was?
| Was | Wo | Wer ändert es |
|---|---|---|
| Alle Matches (Rohdaten) | `data/site-matches.json` | Job „Matches synchronisieren" (anhängen), sonst niemand |
| Level + Ausrüstung | `data/loadouts.json` | Job „Ausrüstung aktualisieren" (täglich) |
| ELO, Ränge, Statistiken | nirgends gespeichert | Die Seite rechnet sie bei jedem Aufruf neu aus den Rohdaten |

Gespeichert wird in **Git** (GitHub-Repo `morda0511/s4-xero-elo`, privat). Jeder Stand ist wiederherstellbar.

## Ablauf bei einem neuen Match
1. Ein Auslöser startet den Job „Matches synchronisieren" (alle 15 Minuten).
2. Der Job fragt für jeden Crew-Spieler die letzten 25 Matches bei Xero ab (`/api/match/player/<Name>?players=1`).
3. Nur Touchdown-Matches, in denen **ausschließlich Crew-Spieler** spielen, werden übernommen.
4. `scripts/verify-data.mjs` prüft die Datei. Bei Fehlern wird **nichts** gespeichert (der Job wird rot, GitHub schickt eine Mail).
5. Neues Match wird angehängt und committet, Vercel baut die Seite neu (1–2 Minuten).

## Auslöser: cron-job.org (zuverlässig)
Der GitHub-Zeitplan allein ist unzuverlässig (er startet oft stundenlang nicht). Darum zusätzlich:

1. GitHub → Profilbild → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
   Repository access: nur `s4-xero-elo`. Permissions → **Actions: Read and write**. Token kopieren.
2. Auf cron-job.org (kostenlos) ein Konto anlegen → **Create cronjob**:
   - URL: `https://api.github.com/repos/morda0511/s4-xero-elo/actions/workflows/sync-matches.yml/dispatches`
   - Schedule: alle 15 Minuten
   - Advanced → Request method: **POST**
   - Headers: `Authorization: Bearer <DEIN_TOKEN>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`
   - Request body: `{"ref":"main"}`
3. Ein erfolgreicher Aufruf antwortet mit Status **204**.

## Grenzen
- Die API liefert pro Spieler nur die letzten 25 Matches. Läuft der Auslöser länger als einen Spieleabend nicht, können Matches fehlen.
- Die API nennt keine Uhrzeit. Neue Matches bekommen den Tag, an dem sie gefunden wurden.
- Die API-Zugangsdaten (`XERO_API_KEY`, `XERO_API_SECRET`) liegen als GitHub-Secrets, lokal in `.env.local` (nicht im Repo).

## Befehle
```bash
node --env-file=.env.local scripts/sync-matches-api.mjs      # Matches holen (DRY=1 = nur anzeigen)
node scripts/verify-data.mjs                                  # Daten prüfen
node --env-file=.env.local scripts/fetch-loadouts.mjs         # Level + Ausrüstung holen
```
