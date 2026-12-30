# Arhitectura

## Componente

```mermaid
flowchart LR
    B[Browser: React + Vite] -->|cereri JSON| A[API: Express]
    A -->|evenimente SSE| B
    A -->|Sequelize| D[(MySQL)]
    A -->|login| G[Google OAuth2]
    A -->|sărbători legale| N[Nager.Date]
```

| Parte | Tehnologie | Stare |
|---|---|---|
| Interfață | React, Vite, React Router | login, profil, proiecte, membri, panou și crearea sarcinilor; restul în lucru |
| API | Node.js, Express | toate rutele implementate |
| Bază de date | MySQL, Sequelize | toate cele 8 tabele |
| Timp real | Server-Sent Events | back-end făcut (emitere după commit + închidere la revocare) |
| Servicii externe | Google OAuth2, Nager.Date | ambele făcute în back-end |

## Drumul unei cereri

`routes` → `requireAuth` (cine ești) → `requireMember` (faci parte din proiect) → `requireManager` (dacă e cazul) → `controllers` (validare și reguli) → `models` → MySQL

- `routes/` conține doar adresele și cine are acces.
- `controllers/` conține logica. Modificările și evenimentul din istoric se scriu în aceeași tranzacție.
- `models/` descrie tabelele și relațiile.
- `config/` conține autentificarea, conexiunea la bază, erorile și validarea.
- După salvare, serverul trimite evenimentul live membrilor conectați ai proiectului.

## Interfața

O pagină cere datele prin `lib/api.js` → API → pagina le afișează. După o modificare, pagina proiectului recitește datele, iar panoul adaugă sarcina primită de la server.

| Adresă | Pagină |
|---|---|
| `/login` | login cu Google |
| `/profile` | prima pagină după login |
| `/projects` | proiectele mele |
| `/projects/:projectId` | detalii, panouri, membri |
| `/projects/:projectId/tasks` | lista de sarcini (de făcut) |
| `/projects/:projectId/boards/:boardId` | panoul cu 5 coloane |

| Folder din `front-end/src/` | Conține |
|---|---|
| `pages/` | câte un folder pentru fiecare pagină |
| `components/` | componente folosite în mai multe locuri: bara de sus, ferestre, mesaje, cartonașul sarcinii |
| `hooks/` | `useUser` (cine este logat) și `useAction` (o cerere în curs și eroarea ei) |
| `lib/` | `api.js` (toate cererile către server) și `roles.js` (numele rolurilor pe ecran) |

- `ProtectedRoute` trimite la `/login` pe cine nu este logat. Un 401 primit mai târziu are același efect.
- Butoanele nepermise rolului sunt ascunse, dar regula este verificată mereu de server.

## Schema bazei de date

Codul SQL complet este în [db-schema.sql](db-schema.sql).

```mermaid
erDiagram
    users ||--o{ project_members : "este in"
    projects ||--|{ project_members : are
    projects ||--o{ boards : contine
    boards ||--|{ board_columns : contine
    boards ||--o{ tasks : contine
    users |o--o{ tasks : "responsabil"
    tasks ||--o{ comments : are
    users ||--o{ comments : scrie
    projects ||--o{ activity_events : "istoric"
```

| Constrângere | Ce previne |
|---|---|
| UNIQUE (`projectId`, `userId`) | același membru de două ori în proiect |
| UNIQUE (`boardId`, `status`) | două coloane pentru aceeași stare |
| ENUM pentru stare, rol și prioritate | valori necunoscute |
| `tasks.version` | suprascrierea unei modificări mai noi |
| ON DELETE CASCADE de la proiect | date rămase fără proiect |
| ON DELETE RESTRICT către utilizatori | autori sau responsabili inexistenți |

`activity_events.taskId` nu are cheie externă, ca istoricul să rămână după ștergerea sarcinii.

## API

Adresa de bază este `/api`. Fiecare rută are propriul nume, ca să fie ușor de găsit și de testat, deși stilul REST clasic ar folosi aceeași adresă cu metode diferite.

### Rutele

| Metodă | Rută | Cine |
|---|---|---|
| GET | `/auth/google`, `/auth/google/callback` | oricine |
| GET | `/auth/me` | logat |
| POST | `/auth/logout` | oricine |
| GET | `/projects/all` | logat |
| POST | `/projects/create` | logat |
| GET | `/projects/:projectId/details` | membru |
| PATCH | `/projects/:projectId/update` | manager |
| DELETE | `/projects/:projectId/delete` | manager |
| GET | `/projects/:projectId/members/all` | membru |
| POST | `/projects/:projectId/members/add` | manager |
| PATCH | `/projects/:projectId/members/:userId/change-role` | manager |
| DELETE | `/projects/:projectId/members/:userId/remove` | manager |
| GET | `/projects/:projectId/boards/all` | membru |
| POST | `/projects/:projectId/boards/create` | manager |
| GET | `/boards/:boardId/details` | membru |
| PATCH | `/boards/:boardId/update` | manager |
| PATCH | `/boards/:boardId/columns/update` | manager |
| DELETE | `/boards/:boardId/delete` | manager |
| GET | `/projects/:projectId/tasks/all` | membru |
| POST | `/boards/:boardId/tasks/create` | membru |
| GET | `/tasks/:taskId/details` | membru |
| PATCH | `/tasks/:taskId/update` | autor, responsabil sau manager |
| POST | `/tasks/:taskId/change-status` | după tabelul de tranziții |
| GET | `/tasks/:taskId/history` | membru |
| GET | `/tasks/:taskId/comments/all` | membru |
| POST | `/tasks/:taskId/comments/add` | membru |
| DELETE | `/tasks/:taskId/delete` | manager |
| GET | `/projects/:projectId/events` | membru (flux SSE) |
| GET | `/holidays/:year` | logat |

Detalii pentru proiecte și membri în [projects-members.md](projects-members.md).

### Filtre și versiuni

- `tasks/all` acceptă filtrele `boardId`, `status`, `priority`, `assigneeId`, `q`, `dueBefore`, sortarea `sort` și `order` și paginarea `page` și `limit` (maximum 100).
- `update` și `change-status` cer `version`. `update` nu acceptă `status`.

### Erori

Toate au forma `{ "error": { "code", "message", "details" } }`.

| Status | Când |
|---|---|
| 400 | date greșite |
| 401 | neautentificat |
| 403 | membru fără rolul necesar |
| 404 | nu există sau aparține unui proiect străin |
| 409 | conflict: versiune veche, ultimul manager, membru cu sarcini |
| 422 | regulă încălcată: tranziție nepermisă, sarcină pornită fără responsabil, responsabil din afara proiectului |
| 429 | prea multe cereri |
| 500 | eroare de server; detaliile rămân în terminal |

## Securitate

| Subiect | Cum este tratat |
|---|---|
| Parole | nu există; login-ul se face doar cu Google |
| Login Google | `state` și PKCE; contul este căutat după id-ul Google; emailul trebuie să fie verificat |
| Token | JWT semnat, în cookie `httpOnly` și `SameSite=Lax`, `Secure` în producție, valabil 24 de ore |
| Roluri | se citesc din bază la fiecare cerere, nu din token |
| CORS | este acceptată doar adresa din `ORIGIN_SITE`, cu cookie-uri |
| SQL | interogări parametrizate, prin Sequelize |
| Headere HTTP | `helmet` pe toate răspunsurile: blochează, de exemplu, afișarea site-ului în alt site |
| Limitarea cererilor | 300 pe minut pentru un utilizator logat (pe IP, dacă nu este logat); 60 în 15 minute pe IP la login; peste limită, 429 `TOO_MANY_REQUESTS` |
| Secrete | doar în `.env`, care nu este în git |

Limite cunoscute:
- un token copiat rămâne valabil până expiră, chiar și după logout;
- ruta `/reset` șterge baza fără autentificare și trebuie comentată înainte de predare și de testele de încărcare;
- contoarele de cereri și sesiunile de login stau în memoria unui singur proces și se pierd la repornire (`MemoryStore`, potrivit doar pentru o singură instanță);
- în spatele unui proxy, IP-ul văzut de server ar fi al proxy-ului, deci ar trebui setat `trust proxy`.

## Decizii

- [ADR 001: MySQL](adr/001-mysql.md)
- [ADR 002: SSE pentru timp real (RTM)](adr/002-rtm-sse.md)
- [ADR 003: tabel de tranziții (STA)](adr/003-sta-stari.md)
