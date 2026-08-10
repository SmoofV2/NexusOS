# NEXUS OS V3

Die erste unabhängige Version von Marcos persönlichem System. Der aktuelle
Foundation-Build enthält das responsive Dashboard, drei Farbschemata und den
dauerhaft gespeicherten Pfand-Counter mit Ereignisverlauf.

## Aktueller Umfang

- Dashboard für Desktop, Tablet und Smartphone
- eigene Arbeitsseiten für Projekte, Aufgaben, Counter, Wissen, Finanzen,
  Review, Systeme und Einstellungen
- Notion-ähnliche Ansichten wie Board, Liste, Roadmap, Bibliothek und Review-Ablauf
- Farbschemata Violett, Blau und Grün
- Bereiche für Projekte, Aufgaben, Review, Wissen, Finanzen und Systeme
- eigener Counter-Bereich mit Startstand 17 Flaschen und 0,50 PLN je Flasche
- idempotente Counter-API als Grundlage für den Siri-Kurzbefehl „Pfand dazu“
- Cloudflare D1 für den dauerhaften Counter-Stand und Verlauf

Self-hosted per Docker Compose (PostgreSQL statt Cloudflare D1, eigenes
Login) betreiben: siehe [SELF_HOSTING.md](./SELF_HOSTING.md).

## Lokaler Start

```bash
pnpm install
pnpm run dev
```

Qualitätsprüfung:

```bash
pnpm run lint
pnpm run build
node --test tests/rendered-html.test.mjs
```

Zusätzliche Postgres-Integrationstests (self-hosted Pfad, braucht Docker,
dauert länger — nicht Teil des normalen `pnpm test`):

```bash
pnpm run test:postgres
```
