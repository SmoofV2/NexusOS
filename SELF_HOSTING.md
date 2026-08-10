# NEXUS OS V3 — Self-Hosting

Diese Anleitung beschreibt den self-hosted Betrieb (Docker Compose + PostgreSQL
+ Caddy) — unabhängig von der ChatGPT-gehosteten Cloud-Version, die parallel
weiterläuft. Beide Varianten teilen sich denselben Code; welche gerade aktiv
ist, entscheidet nur `AUTH_MODE` und welche Build-Config verwendet wird (siehe
[Architektur](#architektur) unten).

## Voraussetzungen

- Docker + Docker Compose (Docker Desktop reicht für lokales Testen; auf
  einem Linux-VPS `docker` + das `docker compose`-Plugin)
- Ein Server (lokal zum Testen, später ein Linux-VPS oder ein Home-Server)

## 1. Lokal testen (kein Server nötig)

```bash
cp .env.example .env
```

Trage in `.env` mindestens ein:
- `POSTGRES_PASSWORD` — frei wählbar, z.B. `openssl rand -hex 16`
- `NEXUS_AUTH_SECRET` — `openssl rand -hex 32`

`NEXUS_DOMAIN` auf `localhost` lassen (Standardwert). Dann:

```bash
docker compose up -d --build
```

Das startet fünf Container: `db` (Postgres), `migrate` (führt das Schema
einmalig ein und beendet sich), `app` (der eigentliche Server),
`caddy` (HTTPS-Reverse-Proxy) und `backup` (tägliches automatisches Backup).

Öffne **https://localhost** — der Browser warnt wegen des lokal
selbst-signierten Zertifikats (normal, Caddy stellt für `localhost`
automatisch ein lokal vertrauenswürdiges statt ein echtes Zertifikat aus).
Einmal die Warnung akzeptieren.

### Ersten Zugang anlegen

```bash
docker compose exec app node scripts/create-user.mjs
```

Fragt E-Mail und Passwort ab (mind. 8 Zeichen, wird sichtbar eingegeben — das
Terminal maskiert hier nichts, das Skript läuft nur lokal). Danach unter
`https://localhost/login` anmelden.

Nochmal ausführen mit derselben E-Mail-Adresse ändert nur das Passwort.

## 2. Eigene Daten übernehmen

### Aus einem NEXUS-Backup (JSON-Export)

Nach der Anmeldung unter **Datenimport** die Backup-JSON-Datei hochladen —
zeigt zuerst eine Vorschau (welche Bereiche sich ändern), bevor irgendetwas
überschrieben wird. Vor jeder Wiederherstellung erstellt NEXUS automatisch
ein Sicherheitsbackup des bisherigen Stands (`backups`-Tabelle) — nichts geht
beim Import verloren, auch bei einem Fehlversuch nicht.

### Pfand-Zähler / Data Jar

`NEXUS_NOTION_TOKEN` in `.env` setzen, um den automatischen Abgleich mit dem
Notion-„Pfand Log" zu aktivieren (Data Jar bleibt die führende Quelle). Ohne
Token funktioniert alles andere normal, nur der automatische Abgleich bleibt
aus (Status „Prüfen" im Counter Center).

## 3. Automatische Backups

Der `backup`-Container erstellt standardmäßig täglich (`BACKUP_SCHEDULE` in
`.env`) einen komprimierten `pg_dump` unter `./backups/postgres/` auf dem
Host — täglich/wöchentlich/monatlich rotierend
(`BACKUP_KEEP_DAYS`/`_WEEKS`/`_MONTHS`). Diese Dateien liegen als
gewöhnliche `.sql.gz`-Dateien direkt auf der Festplatte des Servers — am
besten regelmäßig extern sichern (z.B. per `rsync` auf einen anderen
Rechner), damit ein Server-Totalausfall nicht auch die Backups mitreißt.

Manuellen Backup-Lauf auslösen:

```bash
docker compose exec backup /backup.sh
```

### Wiederherstellung aus einem Postgres-Backup (Server-Totalausfall)

```bash
# Neuestes Backup einspielen (Server muss stehen, App gestoppt):
docker compose stop app
gunzip -c backups/postgres/last/nexus-latest.sql.gz | \
  docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
docker compose start app
```

Das ist die "harte" Wiederherstellung der kompletten Datenbank (z.B. neuer
Server). Für die Wiederherstellung einzelner Daten (z.B. "gestriger Stand vor
einem Fehler") eignet sich stattdessen der App-eigene Import/Restore-Weg aus
Abschnitt 2 besser — der legt selbst nochmal ein Sicherheitsbackup an und
zeigt eine Vorschau, bevor etwas überschrieben wird.

## 4. Auf einen VPS umziehen

1. VPS mit Docker anmieten (z.B. Hetzner, DigitalOcean — jede Distribution
   mit Docker-Unterstützung reicht).
2. Domain besorgen und einen `A`-Record (und ggf. `AAAA` für IPv6) auf die
   VPS-IP zeigen lassen.
3. Repo auf den Server kopieren (z.B. `git clone`), `.env` dort neu anlegen
   (nicht die lokale `.env` kopieren — neues `POSTGRES_PASSWORD` und
   `NEXUS_AUTH_SECRET` erzeugen).
4. `NEXUS_DOMAIN` in `.env` auf die echte Domain setzen — Caddy stellt beim
   ersten Start automatisch ein echtes Let's-Encrypt-Zertifikat aus, dafür
   müssen Port 80 und 443 vom Internet erreichbar sein (DNS muss vorher
   bereits auf den Server zeigen).
5. `docker compose up -d --build`, dann wie in Abschnitt 1 den ersten Zugang
   anlegen.

Sag mir Bescheid, sobald Server und Domain feststehen — dann helfe ich beim
konkreten Deployment.

### Update auf eine neue Version

```bash
git pull
docker compose build app migrate
docker compose up -d
```

Die `migrate`-Stufe läuft automatisch vor dem `app`-Neustart und wendet neue
Migrationen an (falls welche dazukommen) — bestehende Daten bleiben
unangetastet.

## 5. Später: Umzug auf einen Home-Server

Funktioniert identisch zu Schritt 4 (Docker Compose ist überall gleich) — nur
`NEXUS_DOMAIN` und Port-Weiterleitung ändern sich:
- Mit **Tailscale** (empfohlen): kein offener Port nach außen nötig, der
  Home-Server bekommt eine feste private Adresse, `NEXUS_DOMAIN` kann dann
  z.B. auf den Tailscale-Hostnamen zeigen.
- Ohne Tailscale: Portweiterleitung 80/443 im Router auf den Server, Domain
  per DDNS oder festem DNS-Eintrag auf die (ggf. wechselnde) öffentliche
  IP — unhandlicher als Tailscale, aber möglich.

## 6. Mobile / Desktop (PWA)

`public/manifest.webmanifest` + Icons sind bereits Teil der App — nichts
zusätzlich zu bauen. Installation:

- **iPhone/iPad (Safari)**: Seite öffnen → Teilen-Symbol → „Zum
  Home-Bildschirm"
- **Android (Chrome)**: Seite öffnen → Menü (⋮) → „App installieren" bzw.
  „Zum Startbildschirm hinzufügen"
- **macOS/Windows (Chrome, Edge, Brave)**: Seite öffnen → Install-Symbol in
  der Adressleiste, oder Menü → „App installieren"

Läuft dann wie eine native App im eigenen Fenster, inkl. Offline-Icon/Splash.

## Architektur

Ein Codebase, zwei Build-Ziele:

| | Cloudflare (Live/Cloud) | Self-Hosted (dieses Dokument) |
|---|---|---|
| Config | `vite.config.ts` / `next.config.ts` | `vite.config.selfhost.ts` / `next.config.selfhost.ts` (nur im Docker-Build eingesetzt, siehe `Dockerfile`) |
| Datenbank | Cloudflare D1 | PostgreSQL |
| Treiber | `db/driver/cloudflare.ts` | `db/driver/postgres.ts` |
| Auth | `AUTH_MODE=chatgpt` (Standard, kein eigenes Login — OpenAIs Hosting übernimmt das) | `AUTH_MODE=password` (eigenes Login, siehe oben) |
| Start | `.openai`-Hosting-Kontrollebene | `docker compose up` |

`db/*-store.ts` importiert die DB-Zugriffsschicht über den Spezifizierer
`nexus:db-driver` (aufgelöst per Vite-Alias, je nach aktivem Build-Ziel) —
derselbe Store-Code läuft unverändert gegen beide Datenbanken.

**Ein Branch ändert das andere nie**: die self-hosted Migration passiert
komplett auf `selfhost/postgres-migration`; `vite.config.ts`/`next.config.ts`
(der Cloudflare-Build) bekommen dabei nur eine einzige zusätzliche
Alias-Zeile, sonst nichts.

## Fehlersuche

- **`docker compose logs app`** / **`docker compose logs migrate`** /
  **`docker compose logs caddy`** — die üblichen ersten Anlaufstellen.
- **Migration schlägt fehl**: `docker compose logs migrate` zeigt die exakte
  SQL-Fehlermeldung; `migrate` läuft in einer Transaktion, bei einem Fehler
  wird nichts halb angewendet.
- **Zertifikatswarnung bleibt bei echter Domain bestehen**: DNS zeigt noch
  nicht (vollständig) auf den Server, oder Port 80/443 ist von außen nicht
  erreichbar — `docker compose logs caddy` zeigt den genauen ACME-Fehler.
- **Siri-Kurzbefehl bekommt 401**: `NEXUS_API_KEY` in `.env` gesetzt und im
  Kurzbefehl als `x-api-key`-Kopfzeile mitgeschickt? (Browser-Login und
  Automationen sind zwei getrennte Zugangswege, siehe Abschnitt „Architektur"
  weiter oben und `middleware.ts`.)
