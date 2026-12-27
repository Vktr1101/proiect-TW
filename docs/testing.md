# Testarea back-end-ului

Cum rulezi testele, ce se întâmplă când le rulezi și cum adaugi unele noi.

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

Alte variante utile:

| Comandă | Ce face |
|---|---|
| `npx vitest run` | doar testele, fără coverage |
| `npx vitest run tests/member.test.js` | un singur fișier |
| `npx vitest run -t "ultimul manager"` | doar testele cu acest text în nume |

## Cum este structurat

| Fișier | Rol |
|---|---|
| `vitest.config.js` | setările: baza de test, portul, ce intră în coverage |
| `tests/globalSetup.js` | creează baza `tw_db_test`, dacă nu există |
| `tests/helpers.js` | funcții folosite de toate testele |
| `tests/project.test.js` | 19 teste pentru proiecte |
| `tests/member.test.js` | 13 teste pentru membri |
| `tests/board.test.js` | 25 teste pentru panouri și coloane |
| `tests/task.test.js` | 21 teste pentru sarcini, filtre, paginare, concurență `version`, STA și istoric |
| `tests/transitions.test.js` | 80 teste de unitate pentru tabelul de tranziții STA (25 perechi × rol și condiții) |
| `tests/event.test.js` | 4 teste de integrare SSE: autorizare, izolare, scoatere membru, ștergere proiect și logout |
| `tests/comment.test.js` | 8 teste de integrare pentru comentarii, emoji și evenimentul SSE `COMMENT_ADDED` |
| `tests/holiday.test.js` | 3 teste pentru Nager.Date simulat: succes, cache, eroare HTTP, răspuns invalid și timeout |
| `coverage/` | raportul generat automat; vezi [mai jos](#folderul-coverage) |

Vitest rulează singur orice fișier care se termină în `.test.js`.

Pachetele folosite: `vitest` rulează testele, `supertest` trimite cereri către API, iar `@vitest/coverage-v8` măsoară coverage-ul.

## Ce se întâmplă când rulezi comanda

1. Vitest citește `vitest.config.js`, care înlocuiește două valori din `.env`: `DB_NAME` devine `tw_db_test`, iar `PORT` devine `0`, adică orice port liber. De aceea apare `http://localhost:0` și nu se bate cu serverul tău de pe 3000.
2. `globalSetup.js` se conectează la MySQL și creează baza de test, dacă lipsește.
3. Fișierele de test rulează pe rând, nu în paralel, pentru că folosesc aceeași bază.
4. Înaintea fiecărui test, `beforeEach` recreează tabelele goale și adaugă datele de pornire: utilizatorii Ana, Dan și Ion și un proiect în care Ana este `MANAGER`, Dan este `MEMBER`, iar Ion nu este membru. Astfel niciun test nu depinde de altul.
5. Testul trimite cereri reale către API și verifică răspunsul. Multe verifică și ce a rămas în baza de date.
6. La final apar rezultatul și tabelul de coverage.

Un test durează cam o secundă, aproape tot timpul pentru recrearea tabelelor.

### Funcțiile din `helpers.js`

| Funcție | Ce face |
|---|---|
| `resetDb()` | șterge și recreează tabelele; refuză să pornească dacă numele bazei nu se termină în `_test` |
| `createUser('Ana')` | creează un utilizator direct în baza de test |
| `as(ana).get('/projects/all')` | trimite cererea ca Ana; există și `post`, `patch`, `delete` |
| `anonymous()` | trimite cereri fără autentificare |

Testele nu trec prin Google. `as(...)` semnează un token cu `JWT_SECRET` și îl pune în cookie, exact ca serverul după login. Nu există nicio rută ascunsă de login.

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

## Cum citești coverage-ul

| Coloană | Ce măsoară |
|---|---|
| `% Stmts` | instrucțiuni executate; prag propus în specificație: minimum 70% |
| `% Branch` | ramuri încercate, de exemplu ambele variante ale unui `if`; prag propus: minimum 60% |
| `% Funcs` | funcții apelate |
| `% Lines` | linii executate |
| `Uncovered Line #s` | liniile neatinse de niciun test |

Rezultatul din 27 decembrie 2026: 90,33% statement și 81,97% branch (162/162 teste trecute).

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
│   ├── config/              # auth, errors, validation
│   ├── controllers/         # activity, index, member, project
│   ├── models/              # cele 8 modele și index
│   └── routes/              # auth, index, member, project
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
| `controllers` | 99,06% | 96,15% | regulile pentru proiecte și membri sunt testate aproape complet |
| `models` | 100% | fără ramuri | procentul spune puțin: modelele sunt doar definiții, executate la pornire |
| `config` | 74,64% | 56,41% | lipsește partea de Google din `auth.js` |
| `server.js` | 72,22% | 50% | lipsește ruta `/reset` |
| `routes` | 52,17% | 0% | toate ramurile sunt în `auth.js`, la login-ul cu Google |

Cel mai mult ar ajuta testele pentru login-ul cu Google: acolo sunt cele mai multe ramuri neîncercate.

### De știut

- Folderul nu se pune în git; este trecut în `back-end/.gitignore`. Fiecare și-l generează local.
- Se poate șterge oricând și nu se modifică de mână, pentru că se rescrie la următoarea rulare.
- `coverage-final.json` și `clover.xml` conțin căile complete de pe calculatorul nostru. Dacă trimitem raportul cuiva, ajung paginile HTML, fără aceste două fișiere.
- Ce fișiere intră în raport se alege în `vitest.config.js`, la `coverage`. `seed.js` și testele nu sunt incluse.

## Ce nu este testat încă

| Ce lipsește | Risc |
|---|---|
| Login-ul cu Google și logout-ul (`routes/auth.js`, `config/auth.js`) | o greșeală acolo s-ar vedea abia la un login manual |
| Token-ul expirat sau falsificat | verificarea lui s-ar putea strica fără să observăm |
| Răspunsul 500 la o eroare neașteptată | clientul ar putea primi alt format |
| Ruta `/reset` | mic; se comentează înainte de predare |

Testele pentru panouri, sarcini și timp real, testul end-to-end și testul de încărcare se adaugă odată cu funcțiile respective.

## Planul de teste

| Tip | Ce verifică | Unelte | Etapă |
|---|---|---|---|
| Unitate | tabelul de tranziții: cele 25 de perechi de stări, pe roluri | Vitest | M2 |
| Integrare | rutele, permisiunile, validarea și ce rămâne în bază | Vitest, supertest | proiecte și membri făcute; restul M2 |
| Concurență | două editări cu aceeași versiune: una reușește, una primește 409 | Vitest | M2 |
| Servicii externe | Google și Nager.Date simulate: răspuns bun, eroare, timeout | Vitest | M2 |
| Timp real | acces, propagare și reconectare cu 20 de clienți | script Node | M2 acces, M3 măsurători |
| End-to-end | o sarcină mutată într-un browser apare în celălalt | Playwright | M3 |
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
