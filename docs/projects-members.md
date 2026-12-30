# Proiecte și membri

Rutele și paginile pentru proiecte și membri, unde este codul și cum se testează în Yaak.

## Rutele

Adresa de bază este `http://localhost:3000/api`. Toate rutele cer autentificare.

### Proiecte: `routes/project.js`

| Metodă | Rută | Ce face | Cine | Răspuns |
|---|---|---|---|---|
| GET | `/projects/all` | proiectele în care ești membru | oricine e logat | 200 |
| POST | `/projects/create` | creează un proiect; devii manager | oricine e logat | 201 |
| GET | `/projects/:projectId/details` | detaliile unui proiect | membru | 200 |
| PATCH | `/projects/:projectId/update` | schimbă numele sau descrierea | manager | 200 |
| DELETE | `/projects/:projectId/delete` | șterge proiectul și tot ce conține | manager | 204 |

### Membri: `routes/member.js`

| Metodă | Rută | Ce face | Cine | Răspuns |
|---|---|---|---|---|
| GET | `/projects/:projectId/members/all` | lista membrilor | membru | 200 |
| POST | `/projects/:projectId/members/add` | adaugă o persoană după email | manager | 201 |
| PATCH | `/projects/:projectId/members/:userId/change-role` | schimbă rolul | manager | 200 |
| DELETE | `/projects/:projectId/members/:userId/remove` | scoate un membru | manager | 204 |

Răspunsul 204 nu are conținut.

### Ce se trimite (JSON)

| Rută | Exemplu | Reguli |
|---|---|---|
| `create` | `{ "name": "Licență", "description": "Lucrare" }` | `name` obligatoriu, maximum 120 de caractere; `description` opțional, maximum 5000 |
| `update` | `{ "name": "Alt nume" }` | cel puțin unul dintre câmpurile de mai sus |
| `add` | `{ "email": "coleg@gmail.com", "role": "MEMBER" }` | `role` este `MANAGER` sau `MEMBER`; dacă lipsește, `MEMBER` |
| `change-role` | `{ "role": "MANAGER" }` | `role` obligatoriu |

Câmpurile necunoscute și emoji-urile sunt respinse cu 400.

## Paginile din interfață

| Adresă | Ce poți face |
|---|---|
| `/projects` | vezi proiectele tale și creezi unul nou |
| `/projects/:projectId` | vezi panourile și membrii; ca manager, le și gestionezi |

- Un `MEMBER` vede aceleași informații, dar fără butoanele de manager.
- Ștergerea, scoaterea unui membru și renunțarea la propriul rol de manager cer confirmare.
- Dacă serverul refuză, motivul apare lângă formular sau în fereastra de confirmare.
- După fiecare modificare, pagina recitește datele de pe server.

## Regulile protejate pe server

- Un nemembru primește 404, la fel ca pentru un proiect inexistent, ca să nu afle că proiectul există.
- Proiectul are mereu cel puțin un manager. Ultimul nu poate fi scos sau retrogradat, nici dacă doi manageri se scot reciproc în același timp.
- Un membru cu sarcini neterminate nu poate fi scos până nu sunt reasignate.
- O persoană poate fi adăugată doar după ce s-a logat cel puțin o dată.
- Modificarea și evenimentul din istoric (`activity_events`) se salvează împreună sau deloc. La ștergerea proiectului se șterge și istoricul lui.

## Erorile

Toate au aceeași formă; `details` apare doar când există:

```json
{ "error": { "code": "LAST_MANAGER", "message": "Proiectul trebuie sa aiba cel putin un manager!" } }
```

| Status | Cod | Când apare |
|---|---|---|
| 400 | `VALIDATION_ERROR` | date greșite; `details` spune care câmp |
| 400 | `BAD_REQUEST` | JSON scris greșit |
| 401 | `UNAUTHENTICATED` | lipsește cookie-ul sau a expirat |
| 403 | `FORBIDDEN` | ești membru, dar nu manager |
| 404 | `PROJECT_NOT_FOUND` | proiectul nu există sau nu ești membru |
| 404 | `MEMBER_NOT_FOUND` | persoana nu este în proiect |
| 404 | `USER_NOT_FOUND` | nu există cont cu acel email |
| 404 | `ROUTE_NOT_FOUND` | adresa sau metoda este greșită |
| 409 | `ALREADY_MEMBER` | persoana este deja în proiect |
| 409 | `LAST_MANAGER` | proiectul ar rămâne fără manager |
| 409 | `MEMBER_HAS_TASKS` | membrul are sarcini neterminate |
| 500 | `INTERNAL_ERROR` | eroare pe server; cauza apare în terminal |

## Cum testezi în Yaak

Login-ul cu Google se face în browser, deci token-ul trebuie copiat de acolo.

1. Pornește back-end-ul și loghează-te la `http://localhost:3000/api/auth/google`.
2. După login ajungi pe `http://localhost:5173`. Deschide DevTools (F12): cookie-urile sunt la **Application** în Chrome sau **Storage** în Firefox. Alege `http://localhost:5173` și copiază valoarea cookie-ului `token`. Portul 3000 nu apare în listă, pentru că DevTools arată adresa paginii deschise; cookie-ul este același, fiindcă ține de `localhost`, nu de port.
3. Yaak nu vede cookie-urile din browser. Adaugă la cerere header-ul `Cookie` cu valoarea `token=<valoarea copiată>`.
4. Verifică întâi cu `GET /auth/me`: trebuie să vezi numele și emailul tău.
5. La `POST` și `PATCH`, alege body de tip JSON.

O ordine bună de încercat: `create` → `all` → `details` → `members/add` → `members/all` → `change-role` → `remove`.

Token-ul expiră după durata din `COOKIE_AGE`; la 401, loghează-te din nou și copiază-l pe cel nou. Cine are token-ul poate intra în contul tău, deci nu îl trimite nimănui și nu îl pune în git.

Ca să testezi rolurile, ai nevoie de două conturi Google, fiecare cu token-ul lui.

## Unde este codul

| Fișier | Rol |
|---|---|
| `routes/index.js` | leagă toate rutele sub `/api` |
| `routes/project.js`, `routes/member.js` | adresele și cine are acces la ele |
| `controllers/project.js` | logica proiectelor |
| `controllers/member.js` | logica membrilor, plus `requireMember` și `requireManager` |
| `controllers/activity.js` | scrie în istoric |
| `config/auth.js` | `requireAuth`: verifică token-ul din cookie |
| `config/errors.js` | forma comună a erorilor |
| `config/validation.js` | regulile comune de validare |

În `front-end/src/`:

| Fișier | Rol |
|---|---|
| `pages/Projects/Projects.jsx` | lista și crearea proiectelor |
| `pages/Project/Project.jsx` | pagina unui proiect; citește datele |
| `pages/Project/ProjectBoards.jsx`, `ColumnsForm.jsx` | panourile și coloanele lor |
| `pages/Project/ProjectMembers.jsx` | membrii și rolurile |
| `components/ConfirmDialog/`, `components/NameForm.jsx` | fereastra de confirmare și formularul de nume |

O cerere trece prin: `requireAuth` → `requireMember` → `requireManager` (unde e cazul) → controller → baza de date.

## Teste automate

- API-ul: în `back-end/`, `npx vitest run --coverage`.
- Paginile: în `front-end/`, `npx playwright test project`.

Ambele au nevoie de MySQL pornit și nu se rulează în același timp.

Ce fac comenzile, cum sunt structurate testele și ce verifică fiecare: [testing.md](testing.md).
