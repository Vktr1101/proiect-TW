# Plan: Spațiu colaborativ de proiect (Tema 2, RTM + STA)

## 1. Pe scurt

Aplicație în care echipele gestionează proiecte, panouri, sarcini și comentarii. Pachete obligatorii, a câte 20 de puncte:
- **RTM**: modificările apar live la ceilalți utilizatori;
- **STA**: sarcinile trec prin stări, cu tranziții controlate.

| Decizie | Alegere |
|---|---|
| Echipă | 2 studenți |
| Bază de date | MySQL + Sequelize, configurarea actuală neschimbată |
| Autentificare | doar Google OAuth2, fără parole |
| API-uri externe | Google OAuth2 și Nager.Date |
| Timp real | SSE (Server-Sent Events) |

**Făcut deja:** Express, conexiunea la MySQL, ruta `/reset`, modelele, schema SQL, React + Vite + React Router instalate.

**Lipsește:** rute, controllere, autentificare, interfață, teste, seed, documentație.

**De confirmat cu profesorul:**
- MySQL în loc de SQLite (specificația cere „justificat/aprobat”);
- datele-limită pentru M1, M2 și M3.

### Reguli pentru codul existent

- `config/db.js` rămâne neschimbat, cu `utf8`. Diacriticele merg, emoji-urile nu. Fără o verificare, un emoji într-un comentariu ar produce o eroare 500, deci serverul le respinge cu 400. Din numele venit de la Google le eliminăm.
- `/reset` rămâne în `server.js` și se comentează după folosire. Trebuie comentată înainte de predare și de testele de încărcare, pentru că șterge toată baza fără autentificare.
- `package.json` rămâne fără scripturi noi. Comenzile se scriu în README (secțiunea 9).
- `cors()` se scoate: Vite trimite `/api` prin proxy, iar în producție Express servește interfața construită. Totul are aceeași origine.

## 2. Roluri și reguli

Rolul este per proiect: `MANAGER` sau `MEMBER`. Cine creează proiectul devine manager.

| Acțiune | MEMBER | MANAGER |
|---|:-:|:-:|
| Vede proiectul, creează sarcini, comentează | da | da |
| Editează o sarcină | dacă e autor sau responsabil | da |
| Își asignează o sarcină liberă | da | da |
| Asignează altora, șterge sarcini | nu | da |
| Aprobă, respinge, redeschide | nu | da |
| Gestionează membri, panouri, coloane, proiect | nu | da |

### Stările unei sarcini (STA)

| Din | În | Cine | Condiție |
|---|---|---|---|
| TODO | IN_PROGRESS | responsabil / manager | are responsabil |
| IN_PROGRESS | TODO | responsabil / manager | – |
| IN_PROGRESS | BLOCKED | responsabil / manager | motiv obligatoriu |
| BLOCKED | IN_PROGRESS | responsabil / manager | – |
| IN_PROGRESS | IN_REVIEW | responsabil / manager | – |
| IN_REVIEW | IN_PROGRESS | manager | motiv obligatoriu |
| IN_REVIEW | DONE | manager | – |
| DONE | IN_PROGRESS | manager | motiv obligatoriu |

Orice altă tranziție primește `422 INVALID_TRANSITION`.

### Reguli protejate în backend

1. Starea se schimbă doar prin tabelul de mai sus.
2. Orice editare trimite `version`. Se execută `UPDATE ... WHERE id = ? AND version = ?`. Dacă altcineva a modificat între timp, răspunsul este `409` cu sarcina actuală.
3. Responsabilul este membru al proiectului. O sarcină pornită are mereu responsabil.
4. Un membru cu sarcini neterminate nu poate fi scos până nu sunt reasignate. Proiectul are mereu cel puțin un manager.
5. Modificarea și evenimentul din istoric se scriu în aceeași tranzacție.
6. Evenimentele live ajung doar la membrii actuali.

## 3. Schema bazei de date

```mermaid
erDiagram
  users ||--o{ project_members : are
  projects ||--o{ project_members : are
  projects ||--o{ boards : contine
  boards ||--o{ board_columns : contine
  boards ||--o{ tasks : contine
  users |o--o{ tasks : "responsabil"
  tasks ||--o{ comments : are
  users ||--o{ comments : scrie
  projects ||--o{ activity_events : jurnal
```

Toate tabelele au `id` (cheie primară, auto-increment), `createdAt` și `updatedAt`. Excepție: `activity_events` nu are `updatedAt`, pentru că rândurile nu se modifică. Codul SQL complet este în `docs/db-schema.sql`.

| Tabel | Coloane | Constrângeri și indexuri |
|---|---|---|
| **users** | `googleSub` V(191), `email` V(191), `name` V(100) | UNIQUE `googleSub`; UNIQUE `email`; toate NOT NULL |
| **projects** | `name` V(120), `description` TEXT, `createdById` | FK users RESTRICT |
| **project_members** | `projectId`, `userId`, `role` ENUM(MANAGER, MEMBER) | UNIQUE (`projectId`,`userId`); FK proiect CASCADE; index `userId` |
| **boards** | `projectId`, `name` V(120) | UNIQUE (`projectId`,`name`); FK CASCADE |
| **board_columns** | `boardId`, `status` ENUM(cele 5 stări), `title` V(60), `position` INT | UNIQUE (`boardId`,`status`); FK CASCADE |
| **tasks** | `boardId`, `title` V(200), `description` TEXT, `status` ENUM, `priority` ENUM(LOW, MEDIUM, HIGH), `dueDate` DATEONLY NULL, `assigneeId` NULL, `createdById`, `statusReason` V(500) NULL, `version` INT DEFAULT 1 | FK panou CASCADE; FK users RESTRICT; index (`boardId`,`status`), (`boardId`,`dueDate`), (`assigneeId`) |
| **comments** | `taskId`, `authorId`, `body` TEXT | FK sarcină CASCADE; index (`taskId`,`createdAt`) |
| **activity_events** | `projectId`, `taskId` NULL, `actorId`, `type` V(50), `payload` JSON | index (`projectId`,`id`), (`taskId`,`id`); fără rută de modificare sau ștergere |

- Nu există nicio coloană pentru parolă. Contul se creează la primul login cu Google.
- O coloană a panoului reprezintă o stare. Cele 5 se creează odată cu panoul; managerul le poate redenumi și reordona, nu șterge.
- `activity_events.taskId` nu are FK, ca istoricul să rămână după ștergerea sarcinii.
- Sărbătorile de la Nager.Date nu se salvează în bază, ci în memoria serverului.

## 4. API-uri externe

### Google OAuth2: autentificarea

1. Utilizatorul apasă „Continuă cu Google” și ajunge la `/api/auth/google`.
2. Serverul îl trimite la Google, cu `state` și PKCE (protecție împotriva cererilor falsificate).
3. Google îl întoarce la `/api/auth/google/callback`.
4. Serverul verifică token-ul, caută utilizatorul după `googleSub` și îl creează dacă nu există.
5. Serverul pune un cookie propriu (JWT, 8 ore, `httpOnly`, `SameSite=Lax`, `Secure` în producție). Token-urile Google nu se păstrează.

- **De făcut de voi:** un client OAuth în Google Cloud Console, cu adresa de callback locală, voi și profesorul adăugați ca utilizatori de test. Client ID și secretul stau doar în `.env`.
- **Limită:** dacă Google nu răspunde în 5 s, nimeni nu se poate autentifica. Se afișează un mesaj clar, iar sesiunile deschise merg mai departe.
- **În teste:** nu apelăm Google. Testele își semnează singure cookie-ul cu `JWT_SECRET`, iar callback-ul se testează cu un client Google simulat. Nu există nicio rută de login ascunsă.

### Nager.Date: sărbători legale

- Serverul apelează `https://date.nager.at/api/v3/PublicHolidays/{an}/RO`, fără cont sau cheie.
- Când termenul-limită cade într-o sărbătoare, interfața afișează un avertisment. Salvarea nu este blocată.
- Răspunsul se păstrează în memorie, per an. Timeout de 3 s; la eroare, sarcina se salvează normal, fără avertisment.

## 5. API-ul nostru (`/api`)

| Zonă | Endpointuri |
|---|---|
| Autentificare | `GET /auth/google`, `/auth/google/callback`, `/auth/me`; `POST /auth/logout` |
| Proiecte (făcut) | `GET /projects/all`; `POST /projects/create`; `GET /projects/:id/details`; `PATCH /projects/:id/update`; `DELETE /projects/:id/delete` |
| Membri (făcut) | `GET /projects/:id/members/all`; `POST .../members/add`; `PATCH .../members/:userId/change-role`; `DELETE .../members/:userId/remove` |
| Panouri | `GET, POST /projects/:id/boards`; `GET, PATCH, DELETE /boards/:id`; `PATCH /boards/:id/columns` |
| Sarcini | `GET /projects/:id/tasks`; `POST /boards/:id/tasks`; `GET, PATCH, DELETE /tasks/:id` |
| Tranziții | `POST /tasks/:id/transitions` cu `{to, version, reason?}` |
| Comentarii, istoric | `GET, POST /tasks/:id/comments`; `GET /tasks/:id/history` |
| Timp real | `GET /projects/:id/events` |
| Sărbători | `GET /holidays/:year` |

- **Regulă pentru rute:** fiecare rută are propriul nume, care spune ce face, chiar dacă metoda diferă. Rutele încă nefăcute din tabel primesc astfel de nume când le scriem.
- Un membru se adaugă după email, după ce s-a autentificat cel puțin o dată.
- `PATCH /tasks/:id` nu acceptă `status`.
- Lista de sarcini are filtre (`status`, `assigneeId`, `q`, `dueBefore`), sortare (`sort`, `order`) și paginare (`page`, `limit`, maximum 100).
- Erorile au forma `{ "error": { "code", "message", "details" } }`: 400 validare, 401 neautentificat, 403 rol insuficient, 404 inexistent sau proiect străin, 409 conflict, 422 regulă încălcată.

## 6. Structura proiectului

```
proiect-TW/
├── README.md
├── specs/
├── docs/                     # acum doar db-schema.sql; vezi secțiunea 8
├── back-end/
│   ├── config/
│   │   ├── auth.js           # client Google, JWT, verificarea sesiunii
│   │   ├── db.js             # neschimbat
│   │   ├── errors.js         # formatul comun al erorilor
│   │   ├── events.js         # conexiunile SSE
│   │   ├── transitions.js    # tabelul de stări
│   │   └── validation.js     # reguli comune de validare
│   ├── controllers/
│   │   ├── activity.js
│   │   ├── board.js
│   │   ├── comment.js
│   │   ├── holiday.js        # Nager.Date
│   │   ├── index.js
│   │   ├── member.js         # și verificarea rolului
│   │   ├── project.js
│   │   ├── task.js
│   │   └── user.js
│   ├── models/
│   │   ├── activityEvent.js
│   │   ├── board.js
│   │   ├── boardColumn.js
│   │   ├── comment.js
│   │   ├── index.js          # relațiile dintre modele
│   │   ├── project.js
│   │   ├── projectMember.js
│   │   ├── task.js
│   │   └── user.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── board.js
│   │   ├── event.js
│   │   ├── holiday.js
│   │   ├── index.js
│   │   ├── member.js
│   │   ├── project.js
│   │   └── task.js           # și comentarii, istoric, tranziții
│   ├── tests/                # teste de unitate și integrare
│   ├── load/                 # k6 și scriptul cu 20 de clienți SSE
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── seed.js               # date de test
│   ├── server.js
│   └── vitest.config.js      # setările testelor
└── front-end/                # restul structurii din src/ se stabilește la M3
    ├── e2e/                  # test Playwright
    ├── public/               # iconul paginii
    └── src/
        ├── assets/           # imagini
        ├── pages/
        │   └── Login/        # Login.jsx + Login.css
        ├── App.jsx           # rutele
        └── main.jsx
```

### Regulă pentru componentele din front-end

Se aplică oricărei componente noi: pagină, cartonaș, dialog etc.

- **Are nevoie de CSS propriu:** primește un folder cu numele ei, în care stau ambele fișiere, de exemplu `pages/Login/Login.jsx` și `pages/Login/Login.css`.
- **Nu are nevoie de CSS propriu** (poate folosi stilurile altora): rămâne un singur fișier `.jsx`, fără folder.

Față de modelul dat apar în plus doar `tests/`, `load/`, `seed.js` și `.env.example`, toate necesare pentru livrabilele cerute.

Cum circulă o cerere: `routes` → verificarea sesiunii → verificarea rolului → `controllers` → `models`. După salvare, `config/events.js` anunță membrii.

**Biblioteci noi**
- back-end: `passport`, `passport-google-oauth20`, `express-session`, `jsonwebtoken`, `cookie-parser`, `zod`, `helmet`, `express-rate-limit`
- teste: `vitest`, `@vitest/coverage-v8`, `supertest`, `@playwright/test`; k6 se instalează separat

**Secrete:** fișiere precum `cred-spring.json` din modelul dat nu se pun în git. Aici toate cheile stau în `.env`.

## 7. Cum funcționează timpul real (RTM)

- Clientul ține deschisă o conexiune SSE per proiect. Modificările se trimit prin API-ul obișnuit.
- La (re)conectare deschide fluxul, păstrează evenimentele primite, recitește panoul, apoi le aplică. Astfel nu pierde modificări.
- Ignoră o sarcină cu `version` mai mică sau egală cu cea pe care o are.
- Când un membru este scos sau se deconectează, serverul îi închide conexiunile.
- Limite de menționat în ADR: conexiunile stau în memoria unui singur proces, iar pe HTTP/1.1 browserul permite circa 6 conexiuni per origine.

## 8. Teste și documentație: ce sunt și de ce le facem

| Ce | Explicație | Unde este cerut |
|---|---|---|
| Teste de unitate | verifică o regulă izolată, de exemplu tabelul de stări | `00`, secțiunea 4 |
| Teste de integrare | trimit cereri reale către API și verifică baza | `00`, secțiunea 4 |
| **E2E** | un browser automat folosește aplicația ca un om | `00`, secțiunea 4; M3 |
| **Load** | simulează mulți utilizatori și măsoară viteza și erorile | `00`, secțiunea 5 |
| Test RTM | 20 de clienți conectați, propagare și reconectare | `01`, RTM; tema 2, secțiunile 4 și 5 |
| Coverage | cât din codul backend este executat de teste: ≥70% statement, ≥60% branch | `00`, secțiunea 4 |

### Ce va conține `docs/`

Acum conține doar `db-schema.sql`. Restul se completează la finalizarea proiectului; lista este minimul din `00`, secțiunea 9. Specificația cere totuși la M1 cerințele, schema, API-ul, schița de arhitectură, planul de teste și alternativele pentru pachete. Până atunci, planul de față le acoperă în formă inițială.

| Fișier | Conținut |
|---|---|
| `db-schema.sql` | codul SQL pentru crearea bazei de date (există deja) |
| `requirements.md` | roluri, reguli, fluxuri cu criterii de acceptare |
| `architecture.md` | schema bazei, API-ul, componentele |
| `adr/001-mysql.md` | de ce MySQL și nu SQLite |
| `adr/002-rtm-sse.md` | SSE față de polling și WebSocket |
| `adr/003-sta-stari.md` | tabel de stări față de condiții împrăștiate prin cod |
| `testing.md` | cum se testează, coverage, ce a rămas netestat |
| `capacity.md` | rezultatele testului de încărcare, capacitatea estimată, blocajul probabil |
| `ai-usage.md` | instrumentele AI și un caz tehnic per student |
| `packages/RTM.md`, `packages/STA.md` | dovezile și pașii de demonstrație |

Un ADR are o pagină: problemă, alternative, alegere, test, limite.

## 9. Comenzi (fără scripturi în `package.json`)

| Scop | Comandă |
|---|---|
| Pornire back-end | `npx nodemon server.js` |
| Pornire front-end | `npm run dev` (există deja) |
| Date de test | `node seed.js` |
| Teste și coverage | `npx vitest run --coverage` |
| E2E | `npx playwright test` |
| Încărcare | `k6 run load/api.js`, `node load/rtm-clients.js` |

- **Date de test:** `/reset`, apoi vă autentificați o dată cu Google, apoi `node seed.js`. Seed-ul adaugă conturile reale existente ca manageri în proiectul demo.
- **Teste:** `server.js` exportă `app`. `vitest.config.js` setează singur un port liber și baza separată `tw_db_test`, creată automat, ca testele să nu șteargă datele de lucru.

## 10. Etape

### M1: Analiză și schelet
1. Modelele și relațiile; verificarea tabelelor cu `/reset`. **(făcut)**
2. `seed.js` și `.env.example`.
3. Pentru predarea M1: cerințele, schema, API-ul, planul de teste, modelul de sarcină și alternativele pentru RTM și STA, pornind de la acest plan.
4. O pagină React care apelează back-end-ul.

Fluxurile de descris:
- managerul creează proiectul, adaugă membri și un panou;
- o sarcină merge din TODO în DONE, cu o respingere pe parcurs;
- doi utilizatori editează aceeași sarcină, iar al doilea rezolvă conflictul;
- un membru scos din proiect pierde accesul imediat.

### M2: Backend și teste
5. Login cu Google, sesiune, verificarea rolurilor, tratarea erorilor.
6. Proiecte și membri **(făcut)**; panouri, coloane.
7. Sarcini cu versiune, filtre, paginare, tranziții, comentarii, istoric.
8. SSE.
9. Nager.Date.
10. Teste de unitate și integrare, primul raport de coverage.

### M3: Interfață și livrare
11. Structura și paginile din front-end, cu stări de încărcare și eroare, responsive.
12. Actualizări live, dialogul de conflict, avertismentul de sărbătoare.
13. E2E, măsurători RTM, test de încărcare.
14. README, documentația finală, build de producție, repetiția demonstrației. `/reset` comentată.

### Împărțire

| | Student A: STA | Student B: RTM |
|---|---|---|
| Backend | sarcini, tranziții, versiuni, comentarii, istoric, Nager.Date | Google, membri, proiecte, panouri, SSE |
| Frontend | panou, sarcină, conflict | login, proiecte, membri, conexiune live |
| Teste | tranziții, conflict, E2E | permisiuni, SSE, încărcare |
| Documente | ADR 001 și 003, `STA.md`, `testing.md` | ADR 002, `RTM.md`, `capacity.md` |

Modelele se fac împreună, pentru că tot restul depinde de ele. Lucrați pe ramuri scurte cu pull request, revizuit de celălalt.

## 11. Când este gata

| Ce | Cum verificăm | Acceptat când |
|---|---|---|
| STA | toate cele 25 de perechi de stări × rol; aceeași tranziție trimisă de două ori | trec doar cele 8 tranziții; a doua cerere primește 409 |
| Editare concurentă | două `PATCH` simultane cu aceeași `version` | un 200, un 409, un singur eveniment în istoric |
| Permisiuni | cereri de la un nemembru și de la un MEMBER | 404, respectiv 403; baza nemodificată |
| RTM | 20 de clienți, deconectare și reconectare forțată | propagare p95 sub 1 s; aceeași stare finală la toți |
| Evenimente | nemembru; membru scos în timpul conexiunii | nu primesc niciun eveniment |
| API-uri externe | răspuns bun, timeout, răspuns invalid, `state` greșit | mesaj clar; sarcina se salvează și fără Nager.Date |
| Emoji | comentariu cu emoji | 400, nu 500 |
| Încărcare | k6 cu 10, 20 și 40 de utilizatori, 80% citiri / 20% scrieri | la 20 de utilizatori: p95 sub 300 ms la citire și 500 ms la scriere, erori sub 1% |
| Instalare | clonă nouă, urmând doar README | aplicația pornește în mod producție |

Pragurile de latență și nivelurile 10/20/40 sunt propuneri; specificația fixează cei 20 de clienți, propagarea sub 1 s și minimum trei niveluri. Seed propus: 25 de utilizatori, 3 proiecte, 1.000 de sarcini, 3.000 de comentarii.
