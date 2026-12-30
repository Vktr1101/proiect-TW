# Plan M2: back-end și teste

Situația la 27 decembrie 2026. Urmează după [finished-M1.md](finished-M1.md) și detaliază etapele din [initial-plan.md](initial-plan.md).

**Pe scurt:** mediul local funcționează (Node 24, `node_modules` instalate, `.env` creat, MySQL în Docker Desktop cu `tw_db` populată prin `seed.js`). Mai rămân de întărit câteva detalii locale și de implementat cele 8 module de back-end + testele lor.

## 1. Starea locală verificată

| Componentă | Stare | Observații |
|---|---|---|
| Node.js / npm / Git | gata | `v24.20.0`, `11.19.0`, `2.54.0` |
| `back-end/node_modules` și `front-end/node_modules` | gata | instalate; **nu rula `npm audit fix --force`** în `back-end/` |
| `back-end/.env` | creat | toate cheile sunt completate; **de înlocuit `JWT_SECRET` (7 caractere) și `SESSION_SECRET` (13 caractere)** cu valori hex lungi |
| MySQL în Docker Desktop (`tw-mysql`) | pornit | `mysql` (`26.10.0`), port `3306` mapat; extensia VS Code `cweijan.vscode-mysql-client2` este instalată |
| Baza `tw_db` | populată | 8 tabele: 26 utilizatori (25 demo + 1 cont real), 3 proiecte, 48 membri, 6 panouri, 30 coloane, 1.000 sarcini, 3.000 comentarii, 1.000 evenimente |
| Teste existente (`npx vitest run --coverage`) | trec | 162/162 trecute pe `tw_db_test` (109,72 s); **90,33% statement**, **81,97% branch** |
| Pachete noi necesare la M2 | lipsesc | `helmet`, `express-rate-limit` (se instalează la pasul 7) |
| `nodemon` | neinstalat | se poate folosi direct `node --watch server.js` sau `npx nodemon server.js` |

### Lucruri rapide de verificat înainte de primul commit M2

- [ ] Regenerează `JWT_SECRET` și `SESSION_SECRET` cu:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- [x] Adaugă (opțional) `GOOGLE_CALLBACK_URL` în `back-end/.env.example`, dacă rămâne citită în [config/auth.js](../back-end/config/auth.js).
- [x] Aliniază nota despre durata cookie-ului din [initial-plan.md](initial-plan.md) (scrie 8 ore, codul și `.env.example` folosesc 24 de ore).
- [ ] Confirmați cu profesorul: termenele M1/M2/M3, acceptul pentru MySQL și acceptul pentru Google OAuth + Nager.Date.
- [ ] Adăugați și celălalt cont Google ca utilizator de test și testați setup-ul pe calculatorul colegului.

## 2. Ce cere M2

Din [00-general-specifications.md](00-general-specifications.md) (secțiunea 10) și [tema2-collaborative-workspace.md](tema2-collaborative-workspace.md) (secțiunea 7):

- API și persistență funcționale pentru toate entitățile;
- securitate de bază (validare, autorizare pe obiect, CORS, cookie, `helmet`, rate limiting);
- reguli și invariante protejate pe server/bază (**I1–I7**);
- teste de unitate și integrare + teste negative;
- raport de coverage: minimum **70% statement** și **60% branch** (acum: 82,89% / 62,33%, aproape de limita la branch);
- primul scenariu de pachet demonstrabil (**STA** este cel mai ușor de demonstrat primul).

## 3. Reguli care rămân neschimbate

- `back-end/config/db.js` rămâne neschimbat (`utf8`, fără emoji-uri; serverul le respinge cu `400`).
- Nu adăugăm scripturi noi în `package.json`; comenzile stau în [README.md](../README.md).
- Toate erorile respectă `{ "error": { "code", "message", "details" } }`.
- Un nemembru primește `404 PROJECT_NOT_FOUND` (nu `403`), ca să nu afle că proiectul există.
- Modificarea și evenimentul din `activity_events` se scriu în aceeași tranzacție (**I6**).
- Fiecare pas se face pe ramură separată, cu pull request verificat de celălalt student, și **include testele lui**.
- Documentația se actualizează odată cu codul (mai ales tabelul de rute din [architecture.md](../docs/architecture.md)).

## 4. Pașii de implementare (în ordine)

Ordinea contează: sarcinile au nevoie de panouri, STA are nevoie de sarcini, RTM emite evenimente din modulele anterioare.

### Pasul 1 — Panouri și coloane (Student B) — **făcut**

| Fișiere | Rute | Cine |
|---|---|---|
| `controllers/board.js`, `routes/board.js`, `routes/index.js` | `GET /projects/:projectId/boards/all` | membru |
| | `POST /projects/:projectId/boards/create` | manager |
| | `GET /boards/:boardId/details` | membru |
| | `PATCH /boards/:boardId/update` | manager |
| | `PATCH /boards/:boardId/columns/update` | manager |
| | `DELETE /boards/:boardId/delete` | manager |

- La creare se generează automat cele 5 coloane (`TODO`, `IN_PROGRESS`, `BLOCKED`, `IN_REVIEW`, `DONE`) în aceeași tranzacție cu panoul și evenimentul din istoric.
- Numele panoului este unic în proiect (`409` la duplicat).
- Coloanele se pot redenumi și reordona, nu șterge.
- Helper `requireBoardMember` / rezolvare `projectId` din `:boardId` (returnează `404` dacă panoul nu există sau userul nu e membru).
- **Gata când:** panoul nou are 5 coloane; doar managerul modifică/șterge; testele acoperă 400, 403, 404, 409 și verifică baza.

### Pasul 2 — Sarcini, filtre, sortare, paginare și `version` (Student A) — **făcut**

| Fișiere | Rute | Cine |
|---|---|---|
| `controllers/task.js`, `routes/task.js`, `routes/index.js` | `GET /projects/:projectId/tasks/all` | membru |
| | `POST /boards/:boardId/tasks/create` | membru |
| | `GET /tasks/:taskId/details` | membru |
| | `PATCH /tasks/:taskId/update` | autor, responsabil sau manager |
| | `DELETE /tasks/:taskId/delete` | manager |

- Filtre pe `tasks/all`: `status`, `assigneeId`, `q`, `dueBefore`; sortare `sort` și `order`; paginare `page` și `limit` (maximum 100), returnând și totalul pentru UI.
- `assigneeId`, dacă este dat, trebuie să fie membru al proiectului (**I3**).
- Un `MEMBER` își poate asigna doar sieși o sarcină liberă; nu poate asigna altora; nu poate șterge sarcini.
- O sarcină pornită (altă stare decât `TODO`) nu poate rămâne fără responsabil (**I3**).
- `PATCH .../update` **nu acceptă câmpul `status`** (`z.strictObject` îl respinge cu `400`).
- Locking optimist (**I2**): cere `version`; rulează `UPDATE ... WHERE id = ? AND version = ?`, crește `version` cu 1. Dacă 0 rânduri afectate, răspunde `409` cu sarcina curentă.
- Modificările și evenimentul din `activity_events` se scriu tranzacțional (**I6**).
- **Gata când:** două `PATCH` simultane cu aceeași `version` dau un `200` și un `409`, iar în istoric apare un singur eveniment.

### Pasul 3 — Stări și istoric: pachetul **STA** (Student A) — **făcut**

| Fișiere | Rute | Cine |
|---|---|---|
| `config/transitions.js`, `controllers/task.js`, `controllers/activity.js`, `routes/task.js` | `POST /tasks/:taskId/change-status` | după tabelul de tranziții |
| | `GET /tasks/:taskId/history` | membru |

- Detaliile regulilor sunt în [docs/packages/STA.md](../docs/packages/STA.md) și [ADR 003](../docs/adr/003-sta-stari.md).
- Toate cele 8 tranziții stau într-un singur tabel în `config/transitions.js`; ce nu este în tabel primește `422 INVALID_TRANSITION`.
- Cere `version`, verifică rolul (`403`) și condițiile (responsabil la pornire, motiv la blocare/respingere/redeschidere; fără emoji).
- Aceeași cerere trimisă de două ori: prima reușește (`200`), a doua primește `409`.
- **Gata când:** testul de unitate acoperă toate cele 25 de perechi × rol, iar fluxul **U2** (TODO → IN_PROGRESS → IN_REVIEW → respins → DONE) trece complet și apare în `history`. Acesta este primul scenariu demonstrabil pentru M2.

### Pasul 4 — Timp real: pachetul **RTM** (Student B) — **făcut**

| Fișiere | Rute | Cine |
|---|---|---|
| `config/events.js`, `routes/event.js`, `routes/index.js` | `GET /projects/:projectId/events` | membru (flux SSE) |

- Detaliile sunt în [docs/packages/RTM.md](../docs/packages/RTM.md) și [ADR 002](../docs/adr/002-rtm-sse.md).
- Evenimentele se trimit **doar după commit** din: panouri, sarcini, `change-status`, comentarii, membri.
- **Important la integrare:** închide conexiunile SSE active în trei locuri existente:
  - `controllers/member.js` → `remove` (membru scos, **I7** / **U4**);
  - `controllers/project.js` → `remove` (proiect șters);
  - `routes/auth.js` → `POST /auth/logout` (utilizator delogat).
- **Gata când:** un membru primește evenimentul după modificări, iar un nemembru (`404`) și un membru scos nu primesc nimic.

### Pasul 5 — Comentarii (Student A) — **făcut**

| Fișiere | Rute | Cine |
|---|---|---|
| `controllers/comment.js`, `routes/task.js` | `GET /tasks/:taskId/comments/all` | membru |
| | `POST /tasks/:taskId/comments/add` | membru |

- Respinge text gol, prea lung și emoji-uri (`400`, nu `500`).
- Scrie eveniment în `activity_events` în aceeași tranzacție și emite eveniment SSE după commit.
- **Gata când:** doar membrii văd și adaugă comentarii; un nemembru primește `404`.

### Pasul 6 — Sărbători legale: Nager.Date (Student A) — **făcut**

| Fișiere | Rute | Cine |
|---|---|---|
| `controllers/holiday.js`, `routes/holiday.js`, `routes/index.js` | `GET /holidays/:year` | logat |

- Apelează `https://date.nager.at/api/v3/PublicHolidays/{year}/RO`, cu cache în memorie per an și timeout de 3 s.
- Validează parametrul `year` (interval rezonabil).
- La eroare sau timeout, răspunde grațios (fără `500` care să blocheze salvarea sarcinii).
- **Gata când:** testele cu `fetch` simulat acoperă răspuns bun, cache, eroare HTTP, răspuns invalid și timeout.

### Pasul 7 — Securitate de bază (Student B) — **făcut**

- Instalează `helmet` și `express-rate-limit` în `back-end/`.
- Configurează `helmet` și rate limiting (răspuns `429` în formatul comun `{ error: { code, message } }`; atenție să nu blocheze testele sau fluxul SSE/load test în mod greșit).
- Verifică `express-session` (opțiunea `secure` în producție; notează limita `MemoryStore` în [architecture.md](../docs/architecture.md)).
- **Gata când:** prea multe cereri primesc `429` și headerele `helmet` apar pe răspunsuri.

### Pasul 8 — Teste pentru autentificare și lacunele de coverage (Student B) — **făcut**

- Teste în `tests/auth.test.js` cu Google simulat: `GOOGLE_NOT_CONFIGURED` (`503`), succes, email neverificat, eroare, timeout, `state` invalid, eliminarea emoji-urilor din nume, `logout`.
- Teste pentru token JWT expirat, falsificat și utilizator șters după emiterea token-ului (`401`).
- Test pentru handlerul `500` (formatul comun, fără detalii interne în răspuns).
- Test dedicat pentru invarianta **I6** (dacă scrierea în `activity_events` eșuează, modificarea se face rollback).
- **Gata când:** `routes/auth.js` nu mai este punctul slab și coverage-ul este confortabil peste 70% statement / 60% branch.

## 5. Împărțirea propusă

| Etapa | Student A (STA) | Student B (RTM) |
|---|---|---|
| Întâi | pregătire validări / `config/transitions.js` | **Pasul 1:** panouri și coloane |
| Apoi | **Pasul 2:** sarcini + `version` + filtre | **Pasul 4:** SSE (`config/events.js`) |
| Apoi | **Pasul 3:** STA (`change-status`, `history`) | **Pasul 7:** `helmet` și rate limit |
| La final | **Pașii 5 și 6:** comentarii și Nager.Date | **Pasul 8:** teste auth + I6 + `500` |

Pasul 2 depinde de panouri, deci Student B începe primul cu pasul 1.

## 6. Criterii de ieșire din M2

- [x] Toate cele 17 rute noi din [architecture.md](../docs/architecture.md) sunt implementate și mutate din „Proiectate” în „Făcute”.
- [x] `npx vitest run --coverage` trece integral, cu ≥70% statement și ≥60% branch.
- [x] Invariantele **I1–I7** au fiecare cel puțin un test dedicat.
- [x] Rezultatele reale sunt trecute în [testing.md](../docs/testing.md), [docs/packages/STA.md](../docs/packages/STA.md) și parțial în [docs/packages/RTM.md](../docs/packages/RTM.md).
- [x] Scenariul **STA** este demonstrabil cap-coadă.
- [ ] Cazurile tehnice apărute pe parcurs au fost notate în [docs/ai-usage.md](../docs/ai-usage.md) (lipsește cazul Studentului A).
