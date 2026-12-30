# Testarea back-end-ului

Cum rulezi testele, ce se întâmplă când le rulezi, cum testezi de mână în Yaak și cum adaugi teste noi.

## Ce este Vitest

Vitest este un program care rulează teste automate pentru JavaScript. Un test este o bucată de cod care folosește aplicația și verifică dacă rezultatul este cel așteptat. Vitest găsește testele, le rulează și spune care au trecut și care nu.

**La ce îl folosim noi:**
- verificăm API-ul: trimitem cereri și ne uităm la răspuns și la ce s-a salvat în baza de date;
- verificăm regulile importante: rolurile, tranzițiile între stări, editările simultane, cine primește evenimentele live;
- aflăm imediat dacă o modificare nouă a stricat ceva care mergea;
- măsurăm coverage-ul, cerut la predare.

Vitest este folosit doar în dezvoltare. Aplicația nu are nevoie de el ca să ruleze.

**Vitest sau Yaak?** Vitest repetă singur toate verificările, de fiecare dată la fel. Yaak este pentru încercat de mână o rută și văzut răspunsul. Le folosim pe amândouă.

## Pe scurt

În `back-end/`, cu MySQL pornit și `.env` completat:

```bash
npx vitest run --coverage
```

E bine dacă la final apare `Tests ... passed` și niciun `failed`. Serverul nu trebuie pornit separat, iar datele tale din `tw_db` nu sunt atinse.

| Parte din comandă | Ce înseamnă |
|---|---|
| `npx` | rulează un pachet instalat în proiect |
| `vitest` | programul care găsește și rulează testele |
| `run` | le rulează o dată și se oprește; fără el, rămâne pornit și le reia la fiecare salvare |
| `--coverage` | măsoară și cât din cod a fost executat |

### Ce poți rula

| Comandă | Ce verifică |
|---|---|
| `npx vitest run --coverage` | tot, plus coverage; durează cam două minute |
| `npx vitest run` | tot, fără coverage |
| `npx vitest run tests/project.test.js` | proiectele |
| `npx vitest run tests/member.test.js` | membrii și rolurile |
| `npx vitest run tests/board.test.js` | panourile și coloanele |
| `npx vitest run tests/task.test.js` | sarcinile, editările simultane, stările prin API |
| `npx vitest run tests/transitions.test.js` | tabelul de tranziții (STA); nu folosește tabelele din bază, deci e cel mai rapid |
| `npx vitest run tests/event.test.js` | timpul real (RTM) |
| `npx vitest run tests/comment.test.js` | comentariile |
| `npx vitest run tests/holiday.test.js` | sărbătorile de la Nager.Date |
| `npx vitest run tests/security.test.js` | limitarea cererilor și headerele de securitate |
| `npx vitest run tests/auth.test.js` | login-ul cu Google (simulat), token-ul și logout-ul |
| `npx vitest run tests/errors.test.js` | răspunsul 500 și anularea modificării când istoricul nu se poate salva |

Cu `-t` rulezi doar testele care au un anumit text în nume:

| Comandă | Ce verifică |
|---|---|
| `npx vitest run tests/task.test.js -t "un membru scos in timp"` | un membru scos din proiect chiar când primește o sarcină nu rămâne responsabil |
| `npx vitest run tests/task.test.js -t "nu se redeschide"` | o sarcină terminată nu se redeschide cu un responsabil care nu mai e în proiect |
| `npx vitest run tests/task.test.js -t "simultane"` | două editări și două schimbări de stare pe aceeași versiune |
| `npx vitest run tests/member.test.js -t "ultimul manager"` | proiectul nu rămâne fără manager |

Rulează comenzile pe rând, nu în terminale diferite în același timp: toate folosesc aceeași bază și și-ar șterge datele una alteia.

## Diferența dintre fișierele `.js` și `.test.js`

Ambele conțin JavaScript obișnuit. Diferă cine le rulează și de ce.

| | `.js` | `.test.js` |
|---|---|---|
| Ce conține | codul aplicației sau funcții ajutătoare | teste: `describe`, `it`, `expect` |
| Cine îl rulează | Node, când pornește serverul, sau alt fișier care îl importă | Vitest, când rulezi comanda de mai sus |
| Exemplu | `controllers/task.js` creează o sarcină | `tests/task.test.js` verifică dacă a fost creată corect |
| Face parte din aplicație | da | nu |

Terminația `.test.js` este semnul după care Vitest recunoaște testele. De aceea `tests/helpers.js` și `tests/globalSetup.js` nu o au: stau în folderul `tests`, dar doar ajută testele, nu conțin teste.

## Cum este structurat

| Fișier | Rol |
|---|---|
| `vitest.config.js` | setările: baza de test, portul, ce intră în coverage |
| `tests/globalSetup.js` | creează baza `tw_db_test`, dacă nu există |
| `tests/helpers.js` | funcții folosite de toate testele |
| `tests/project.test.js` | 19 teste pentru proiecte |
| `tests/member.test.js` | 13 teste pentru membri |
| `tests/board.test.js` | 25 teste pentru panouri și coloane |
| `tests/task.test.js` | 24 teste pentru sarcini, filtre, paginare, concurență `version`, responsabili scoși din proiect, STA și istoric |
| `tests/transitions.test.js` | 80 teste de unitate pentru tabelul de tranziții STA (25 perechi × rol și condiții) |
| `tests/event.test.js` | 4 teste de integrare SSE: autorizare, izolare, scoatere membru, ștergere proiect și logout |
| `tests/comment.test.js` | 8 teste de integrare pentru comentarii, emoji și evenimentul SSE `COMMENT_ADDED` |
| `tests/holiday.test.js` | 3 teste pentru Nager.Date simulat: succes, cache, eroare HTTP, răspuns invalid și timeout |
| `tests/security.test.js` | 4 teste pentru limitarea cererilor și headerele `helmet` |
| `tests/auth.test.js` | 23 teste pentru login-ul cu Google simulat, token, logout și lipsa cheilor Google |
| `tests/errors.test.js` | 15 teste: formatul erorii 500 și invarianta I6, pentru 14 operații |
| `coverage/` | raportul generat automat; vezi [mai jos](#folderul-coverage) |

Pachetele folosite: `vitest` rulează testele, `supertest` trimite cereri către API, iar `@vitest/coverage-v8` măsoară coverage-ul.

## Ce se întâmplă când rulezi comanda

1. Vitest citește `vitest.config.js`, care înlocuiește câteva valori din `.env`. Limitele de cereri devin foarte mari, ca testele să nu se blocheze singure. `DB_NAME` devine `tw_db_test`, iar `PORT` devine `0`, adică orice port liber. De aceea apare `http://localhost:0` și nu se bate cu serverul tău de pe 3000.
2. `globalSetup.js` se conectează la MySQL și creează baza de test, dacă lipsește.
3. Fișierele de test rulează pe rând, nu în paralel, pentru că folosesc aceeași bază.
4. Înaintea fiecărui test care folosește baza, `beforeEach` recreează tabelele goale și adaugă datele de pornire. De obicei sunt utilizatorii Ana, Dan și Ion și un proiect în care Ana este `MANAGER`, Dan este `MEMBER`, iar Ion nu este membru. Astfel niciun test nu depinde de altul.
5. Testul trimite cereri reale către API și verifică răspunsul. Multe verifică și ce a rămas în baza de date.
6. La final apar rezultatul și tabelul de coverage.

Un test cu bază de date durează cel mult câteva secunde, aproape tot timpul pentru recrearea tabelelor.

### Funcțiile din `helpers.js`

| Funcție | Ce face |
|---|---|
| `resetDb()` | șterge și recreează tabelele; refuză să pornească dacă numele bazei nu se termină în `_test` |
| `createUser('Ana')` | creează un utilizator direct în baza de test |
| `as(ana).get('/projects/all')` | trimite cererea ca Ana; există și `post`, `patch`, `delete` |
| `anonymous()` | trimite cereri fără autentificare |

Testele nu apelează niciodată serverele Google. `as(...)` semnează un token cu `JWT_SECRET` și îl pune în cookie, exact ca serverul după login. Nu există nicio rută ascunsă de login.

Login-ul propriu-zis este verificat în `auth.test.js`. Testul pornește pe calculatorul tău un mic server care răspunde în locul lui Google și poate da un răspuns bun, o eroare sau niciun răspuns. Codul nostru și `passport` rulează neschimbate; doar adresele către care trimit cererile sunt altele. Cheile Google din `.env` nu sunt folosite.

## Cum arată un test

```js
it('un nemembru nu vede si nu modifica membrii', async () => {
    expect((await as(ion).get(`${members}/all`)).status).toBe(404);
    expect((await as(ion).post(`${members}/add`, { email: ion.email })).status).toBe(404);
    expect(await ProjectMember.count()).toBe(2);
});
```

- `it` descrie un singur comportament.
- `expect(...).toBe(...)` compară ce s-a întâmplat cu ce trebuia. Dacă diferă, testul pică și vezi ambele valori.
- Ultima linie verifică baza: nu ajunge ca răspunsul să fie 404, trebuie să nu se fi salvat nimic.
- `it.each([...])` rulează același test cu mai multe valori. De aceea vezi mai multe teste cu nume asemănătoare.

## Ce este testat

### Proiecte

- Fără autentificare primești 401.
- Cine creează proiectul devine manager, iar crearea apare în istoric.
- Fiecare vede doar proiectele lui, cu rolul lui.
- La creare sunt respinse: numele lipsă, gol sau prea lung, emoji-urile și câmpurile necunoscute.
- Sunt respinse o modificare goală și un JSON scris greșit.
- Managerul poate modifica și șterge proiectul; la ștergere dispar și membrii.
- Un `MEMBER` primește 403 la modificare și ștergere, iar proiectul rămâne neschimbat.
- Un nemembru primește 404 la citire, modificare și ștergere.
- Id-urile greșite (`abc`, `0`, `-1`, `1.5`, prea mare, inexistent) primesc 404.
- O rută inexistentă primește 404 în formatul comun al erorilor.

### Membri

- Orice membru vede lista, fără id-ul de Google al celorlalți.
- Managerul adaugă un membru, iar acesta primește acces.
- La adăugare sunt respinse: emailul invalid, rolul invalid, persoana fără cont și cea aflată deja în proiect.
- Un `MEMBER` nu poate adăuga, scoate sau schimba roluri.
- Un nemembru nu vede lista și nu poate adăuga membri.
- Schimbarea rolului apare în istoric; dacă rolul era deja acela, nu se scrie nimic.
- Ultimul manager nu poate fi scos sau retrogradat.
- Doi manageri care se scot reciproc în același moment: reușește doar unul.
- Un membru scos pierde accesul imediat.
- Un membru cu sarcini neterminate nu poate fi scos; după ce sunt gata, da.

### Panouri

- Un panou nou primește automat cele 5 coloane.
- Numele este unic în proiect, chiar și la două creări simultane.
- Managerul redenumește și reordonează coloanele; cele 5 rămân mereu.
- Un `MEMBER` primește 403 la modificări, iar un nemembru 404 la orice.

### Sarcini

- La creare sunt respinse datele greșite și responsabilii din afara proiectului.
- Filtrele, sortarea și paginarea merg și nu arată sarcini din alte proiecte.
- Fiecare editează doar ce are voie; doar managerul șterge.
- Două editări simultane pe aceeași versiune: una reușește, una primește 409.
- O sarcină pornită nu poate rămâne fără responsabil.
- Un membru scos din proiect chiar când primește o sarcină nu rămâne responsabil.

### Stări (STA)

- Toate cele 25 de perechi de stări, pentru manager, responsabil și membru neasignat.
- Responsabilul și motivul sunt cerute acolo unde trebuie.
- Fluxul complet, cu o respingere pe parcurs, apare în istoric.
- Aceeași schimbare trimisă de două ori sau simultan se aplică o singură dată.
- O sarcină terminată nu se redeschide dacă responsabilul nu mai este în proiect.

### Timp real (RTM)

- Evenimentele ajung doar la membrii proiectului, după salvare.
- Un membru scos și un utilizator delogat pierd conexiunea.
- Ștergerea proiectului închide toate conexiunile lui.

### Comentarii și sărbători

- Doar membrii văd și adaugă comentarii; textul gol, prea lung sau cu emoji este respins.
- Sărbătorile sunt ținute minte după prima cerere.
- Dacă Nager.Date dă eroare sau nu răspunde, primim o listă goală, nu o eroare.

### Securitate

- Prea multe cereri primesc 429, fără să fie blocați ceilalți utilizatori.
- Un token falsificat nu ocolește limita.
- Login-ul are propria limită.
- Răspunsurile au headerele `helmet`.

### Login cu Google și sesiune

- Login-ul reușit creează contul și pune un cookie `HttpOnly`; al doilea login folosește același cont, chiar dacă emailul s-a schimbat.
- Emoji-urile dispar din nume, diacriticele rămân; un nume gol este înlocuit cu emailul.
- Un email neverificat sau lipsă nu creează cont.
- Un `state` greșit sau venit din alt browser este respins, fără să întrebăm Google.
- Dacă Google dă eroare sau nu răspunde în 5 secunde, utilizatorul ajunge la `/login?error=google`.
- Adresa de callback deschisă fără `code` nu oprește serverul.
- Fără chei Google, login-ul răspunde cu 503, iar restul serverului merge.
- Un token expirat, falsificat, nesemnat sau al unui utilizator șters primește 401.
- După logout, browserul nu mai este logat.

### Erori și istoric (I6)

- O eroare neașteptată primește 500 în formatul comun; detaliile rămân doar în consola serverului.
- Dacă istoricul nu se poate salva, nu se salvează nici modificarea. Verificat pentru 14 operații, comparând toate tabelele înainte și după.

## Ce testezi în Yaak

Pașii pentru token sunt în [projects-members.md](projects-members.md#cum-testezi-în-yaak). La fiecare cerere:
- adresa de bază este `http://localhost:3000/api`;
- header-ul este `Cookie` cu valoarea `token=...`;
- `id`-urile se iau din răspunsurile primite, iar id-ul tău din `GET /auth/me`;
- la `version` se pune ultima valoare primită pentru sarcina respectivă.

Yaak lucrează cu serverul pornit de tine, deci datele se salvează în `tw_db`, nu în baza de test.

### Drumul unei sarcini

Cererile se trimit în ordine.

| # | Cerere | Body | Aștepți |
|---|---|---|---|
| 1 | `POST /projects/create` | `{"name":"Test"}` | 201 |
| 2 | `POST /projects/:projectId/boards/create` | `{"name":"Panou"}` | 201, cu 5 coloane |
| 3 | `POST /boards/:boardId/tasks/create` | `{"title":"Prima"}` | 201, `version: 1` |
| 4 | `POST /tasks/:taskId/change-status` | `{"status":"DONE","version":1}` | 422 `INVALID_TRANSITION` |
| 5 | `POST /tasks/:taskId/change-status` | `{"status":"IN_PROGRESS","version":1}` | 422 `ASSIGNEE_REQUIRED` |
| 6 | `PATCH /tasks/:taskId/update` | `{"version":1,"assigneeId":<id-ul tău>}` | 200, `version: 2` |
| 7 | aceeași cerere ca la 6 | la fel | 409 `VERSION_CONFLICT` |
| 8 | `POST /tasks/:taskId/change-status` | `{"status":"IN_PROGRESS","version":2}` | 200, `version: 3` |
| 9 | `POST /tasks/:taskId/change-status` | `{"status":"BLOCKED","version":3}` | 400 `REASON_REQUIRED` |
| 10 | `POST /tasks/:taskId/comments/add` | `{"body":"Salut"}` | 201 |
| 11 | `GET /tasks/:taskId/history` | – | 200, cu 4 evenimente |
| 12 | `GET /projects/:projectId/tasks/all?status=IN_PROGRESS&limit=5` | – | 200, lista filtrată |
| 13 | `GET /holidays/2027` | – | 200, `available: true` |

### Roluri

Ai nevoie de un al doilea cont Google, cu token-ul lui, logat cel puțin o dată.

| # | Cine | Cerere | Aștepți |
|---|---|---|---|
| 1 | al doilea cont, înainte să fie adăugat | `GET /projects/:projectId/details` | 404 |
| 2 | tu | `POST /projects/:projectId/members/add` cu `{"email":"<al doilea email>"}` | 201 |
| 3 | al doilea cont | `GET /projects/:projectId/details` | 200, `role: MEMBER` |
| 4 | al doilea cont | `DELETE /tasks/:taskId/delete` | 403 |
| 5 | al doilea cont | `PATCH /boards/:boardId/update` cu `{"name":"X"}` | 403 |

### Redeschiderea unei sarcini

Continuă după „Roluri”, cu al doilea cont încă în proiect. Toate cererile le trimiți tu, ca manager.

| # | Cerere | Body | Aștepți |
|---|---|---|---|
| 1 | `POST /boards/:boardId/tasks/create` | `{"title":"A doua","assigneeId":<id-ul lui>}` | 201 |
| 2 | `change-status`, de trei ori | `IN_PROGRESS`, `IN_REVIEW`, `DONE`, cu `version` 1, 2, 3 | 200 de fiecare dată |
| 3 | `DELETE /projects/:projectId/members/:userId/remove` | – | 204 |
| 4 | `change-status` | `{"status":"IN_PROGRESS","version":4,"reason":"Mai e de lucru"}` | 422 `INVALID_ASSIGNEE` |
| 5 | `PATCH /tasks/:taskId/update` | `{"version":4,"assigneeId":<id-ul tău>}` | 200, `version: 5` |
| 6 | `change-status` | `{"status":"IN_PROGRESS","version":5,"reason":"Mai e de lucru"}` | 200 |

### Timpul real

Se vede cel mai ușor din terminal:

```bash
curl -N -H "Cookie: token=<token>" http://localhost:3000/api/projects/<projectId>/events
```

Lasă comanda pornită și modifică o sarcină din Yaak: evenimentul trebuie să apară imediat. Oprești cu Ctrl+C.

## Cum citești coverage-ul

| Coloană | Ce măsoară |
|---|---|
| `% Stmts` | instrucțiuni executate; prag propus în specificație: minimum 70% |
| `% Branch` | ramuri încercate, de exemplu ambele variante ale unui `if`; prag propus: minimum 60% |
| `% Funcs` | funcții apelate |
| `% Lines` | linii executate |
| `Uncovered Line #s` | liniile neatinse de niciun test |

Rezultatul din 31 decembrie 2026: 95,64% statement și 90,74% branch (218/218 teste trecute, pe MySQL).

Varianta detaliată, cu liniile colorate, este în [folderul `coverage`](#folderul-coverage).

`config/db.js` este exclus, pentru că este doar configurare. Coverage-ul arată că o linie a fost executată, nu că face ce trebuie.

## Folderul `coverage`

`back-end/coverage/` este raportul creat de Vitest la fiecare rulare cu `--coverage`. Arată, linie cu linie, ce cod din back-end a fost executat de teste. Nu conține cod scris de noi, iar aplicația nu are nevoie de el.

### Structura

```
coverage/
├── index.html               # pagina principală; de aici se începe
├── back-end/                # câte o pagină pentru fiecare fișier din cod
│   ├── index.html           # sumarul pentru server.js
│   ├── server.js.html
│   ├── config/              # auth, errors, events, rateLimit, transitions, validation
│   ├── controllers/         # activity, board, comment, holiday, index, member, project, task
│   ├── models/              # cele 8 modele și index
│   └── routes/              # auth, board, event, holiday, index, member, project, task
├── coverage-final.json      # datele brute, din care se face raportul
├── clover.xml               # aceleași rezultate, pentru unelte automate
└── fișiere .css, .js, .png, .woff2   # aspectul și butoanele paginilor
```

Structura din `coverage/back-end/` o copiază pe cea a codului: `routes/auth.js` are pagina `routes/auth.js.html`. Fiecare folder are și un `index.html` cu sumarul lui.

| Fișiere ajutătoare | Rol |
|---|---|
| `base.css`, `prettify.css`, `theme.js` | aspectul și tema (deschisă sau închisă) |
| `prettify.js` | colorează codul |
| `sorter.js` | sortarea și filtrarea tabelului |
| `block-navigation.js` | saltul între zonele netestate |
| `tooltip.js`, `init.js` | explicațiile la click și pornirea scripturilor |
| `favicon.png`, `sort-arrow-sprite.png` | imagini |
| `readex-pro.woff2`, `readex-pro-license.txt` | fontul și licența lui |

### Cum îl citești

1. Deschide `back-end/coverage/index.html` în browser.
2. Alege un folder, apoi un fișier.
3. Apasă `n` pentru următoarea zonă netestată și `p` pentru cea dinainte.

| Ce vezi lângă sau în cod | Ce înseamnă |
|---|---|
| `34x` | linia a fost executată de 34 de ori |
| roșu | instrucțiune sau funcție neexecutată de niciun test |
| galben | o ramură neîncercată |
| `I` | condiția `if` nu a fost niciodată adevărată |
| `E` | condiția `if` a fost mereu adevărată, deci varianta `else` nu a fost încercată |

### Ce arată raportul acum

| Folder | Statement | Branch | Observație |
|---|---:|---:|---|
| `controllers` | 96,68% | 90,78% | regulile aplicației sunt testate aproape complet |
| `models` | 100% | fără ramuri | procentul spune puțin: modelele sunt doar definiții, executate la pornire |
| `config` | 92,78% | 90,19% | neatinse mai ales câteva ramuri din `events.js` |
| `server.js` | 73,68% | 50% | lipsește ruta `/reset` |
| `routes` | 100% | 100% | include login-ul cu Google, simulat |

### De știut

- Folderul nu se pune în git; este trecut în `back-end/.gitignore`. Fiecare și-l generează local.
- Se poate șterge oricând și nu se modifică de mână, pentru că se rescrie la următoarea rulare.
- `coverage-final.json` și `clover.xml` conțin căile complete de pe calculatorul nostru. Dacă trimitem raportul cuiva, ajung paginile HTML, fără aceste două fișiere.
- Ce fișiere intră în raport se alege în `vitest.config.js`, la `coverage`. `seed.js` și testele nu sunt incluse.

## Ce nu este testat încă

| Ce lipsește | Risc |
|---|---|
| Login-ul cu serverele Google adevărate | cheile sau adresa de callback greșite se văd doar la un login manual |
| Ruta `/reset` | mic; se comentează înainte de predare |

Testele end-to-end acoperă deocamdată login-ul, proiectele, membrii și crearea unei sarcini. Drumul unei sarcini, conflictul, testul de încărcare și măsurătorile cu 20 de clienți se fac tot la M3.

## Testele end-to-end (Playwright)

Vitest verifică API-ul. Playwright deschide un browser adevărat și verifică aplicația întreagă: interfață, server și bază de date.

În `front-end/`, cu MySQL pornit, `back-end/.env` completat și pachetele instalate în ambele foldere:

```bash
npx playwright install chromium   # o singură dată
npx playwright test
```

| Comandă | Ce face |
|---|---|
| `npx playwright test --headed` | arată browserul în timpul testelor |
| `npx playwright test --ui` | rulează testele pas cu pas, într-o fereastră |
| `npx playwright test -g "pagina de login"` | doar testele cu acest text în nume |

### Ce se întâmplă când le rulezi

1. `e2e/startBackend.js` golește `tw_db_test`, creează utilizatorii Ana și Dan și pornește back-end-ul pe portul 3001.
2. Interfața este construită și pornită pe portul 5174. Porturile sunt diferite de cele obișnuite, deci aplicația ta poate rămâne pornită.
3. Testele rulează pe rând, apoi ambele servere se opresc singure.

Baza `tw_db` nu este atinsă. **Nu rula Playwright și Vitest în același timp**, pentru că ambele golesc `tw_db_test`.

| Fișier din `front-end/` | Rol |
|---|---|
| `playwright.config.js` | pornește serverele și alege browserul |
| `e2e/config.js` | porturile, utilizatorii și secretul de test |
| `e2e/helpers.js` | `loginAs(context, USERS.ana)` pentru login; `callApi(...)` pentru pregătirea datelor prin API |
| `e2e/login.spec.js` | 4 teste: butonul Google, paginile protejate, două conturi în două browsere, deconectarea |
| `e2e/project.spec.js` | 3 teste: fluxul U1, ce vede un `MEMBER`, ultimul manager |
| `e2e/board.spec.js` | 1 test: crearea unei sarcini, fără ca fereastra să piardă textul scris |

Testele nu trec prin Google: `loginAs` pune în browser un cookie semnat cu un secret folosit doar la teste. Serverul nu are nicio rută specială de login.

## Planul de teste

| Tip | Ce verifică | Unelte | Etapă |
|---|---|---|---|
| Unitate | tabelul de tranziții: cele 25 de perechi de stări, pe roluri | Vitest | făcut |
| Integrare | rutele, permisiunile, validarea și ce rămâne în bază | Vitest, supertest | făcut |
| Concurență | două editări cu aceeași versiune: una reușește, una primește 409 | Vitest | făcut |
| Servicii externe | Google și Nager.Date simulate: răspuns bun, eroare, timeout | Vitest | făcut |
| Timp real | acces, propagare și reconectare cu 20 de clienți | script Node | acces făcut; măsurători M3 |
| End-to-end | o sarcină mutată într-un browser apare în celălalt | Playwright | login, proiecte și crearea sarcinii făcute; restul M3 |
| Încărcare | 10, 20 și 40 de utilizatori; vezi [capacity.md](capacity.md) | k6 | M3 |

Fiecare invariantă din [requirements.md](requirements.md) trebuie să aibă cel puțin un test.

## Dacă ceva nu merge

| Mesaj | Cauză probabilă |
|---|---|
| `ECONNREFUSED` | MySQL este oprit sau `DB_PORT` din `.env` este greșit |
| `Access denied` | `DB_USER` sau `DB_PASS` greșite, ori utilizatorul nu are drept să creeze baze |
| `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` | lipsește `allowPublicKeyRetrieval` din `config/db.js` sau `tests/globalSetup.js` |
| `no tests` și 0% peste tot | pornirea a eșuat; cauza este eroarea de deasupra |
| `secretOrPrivateKey must have a value` | lipsește `JWT_SECRET` din `.env` |

## Cum adaugi un test

1. Creează `tests/<nume>.test.js` sau folosește un fișier existent.
2. Apelează `resetDb()` în `beforeEach` și creează datele necesare.
3. Testează varianta corectă, datele greșite, rolul insuficient și nemembrul.
4. La cererile respinse, verifică și că baza a rămas neschimbată.
