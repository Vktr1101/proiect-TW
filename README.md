# Spațiu colaborativ de proiect

Aplicație web în care echipele gestionează proiecte, sarcini și comentarii într-un panou comun, cu actualizări în timp real. Proiect pentru Tehnologii Web 2026–2027, Tema 2 (pachetele RTM și STA).

**Echipa:** [Vktr1101](https://github.com/Vktr1101), [PaulO-ltean](https://github.com/PaulO-ltean)

**Stadiu:** API-ul este complet. În interfață funcționează login-ul cu Google, proiectele, membrii, panourile și crearea sarcinilor. Urmează fereastra sarcinii, cu stări și comentarii, lista cu filtre și actualizările live.

## Tehnologii

React, Vite, Node.js, Express, Sequelize, MySQL, Google OAuth2, Nager.Date. Lista completă a pachetelor: [dependencies.md](docs/dependencies.md).

## Instalare

Ai nevoie de Node.js LTS, un server MySQL 8 sau mai nou și un client OAuth în Google Cloud Console.

1. Instalează pachetele:
   ```bash
   cd back-end && npm i
   cd ../front-end && npm i
   ```
2. Copiază `back-end/.env.example` ca `back-end/.env` și completează valorile.
3. În Google Cloud Console, adaugă la clientul OAuth adresa de redirect `http://localhost:3000/api/auth/google/callback`.
4. Creează baza de date și tabelele rulând [docs/db-schema.sql](docs/db-schema.sql) în MySQL sau cu ruta `GET /reset` din `server.js`.

## Rulare

În două terminale:

```bash
cd back-end && npx nodemon server.js
cd front-end && npm run dev
```

Deschide `http://localhost:5173`. Folosește `localhost`, nu `127.0.0.1`.

## Date de test

Autentifică-te o dată în aplicație, apoi rulează în `back-end/`:

```bash
node seed.js
```

Scriptul creează 3 proiecte demo și te adaugă ca manager în ele. Nu șterge nimic, iar dacă datele există deja, se oprește.

## Teste

În `back-end/`, cu MySQL pornit:

```bash
npx vitest run --coverage
```

Testele folosesc baza separată `tw_db_test`, creată automat.

Testele end-to-end folosesc aplicația într-un browser. În `front-end/`, prima dată descarci browserul, apoi le rulezi:

```bash
npx playwright install chromium
npx playwright test
```

Nu le rula în același timp cu Vitest: folosesc aceeași bază de test.

Testul de încărcare și rularea în mod producție se adaugă la M3.

## Documentație

| Fișier | Conținut |
|---|---|
| [requirements.md](docs/requirements.md) | roluri, reguli, fluxuri și criterii de acceptare |
| [architecture.md](docs/architecture.md) | componente, schema bazei, API, securitate |
| [adr/](docs/adr/) | deciziile importante și alternativele |
| [packages/](docs/packages/) | dovezile și demonstrația pentru pachetele RTM și STA |
| [projects-members.md](docs/projects-members.md) | API-ul și paginile pentru proiecte și membri, testare în Yaak |
| [testing.md](docs/testing.md) | testele, coverage și planul de teste |
| [capacity.md](docs/capacity.md) | modelul de sarcină și testul de încărcare |
| [merges.md](docs/merges.md) | ce a adus fiecare ramură din M3 și de ce |
| [dependencies.md](docs/dependencies.md) | ce face fiecare pachet folosit |
| [ai-usage.md](docs/ai-usage.md) | cum am folosit instrumentele AI |
| [db-schema.sql](docs/db-schema.sql) | crearea bazei de date |
