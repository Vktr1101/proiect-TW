# Plan M3: interfață, verificări și livrare

Urmează după [plan-M2.md](plan-M2.md). Back-end-ul este gata, cu 218 teste trecute. La M3 facem interfața, demonstrăm cele două pachete (**RTM** și **STA**) cu măsurători și pregătim predarea.

**Termen M3:** de completat.

| Rol | Cine | Partea lui |
|---|---|---|
| Student A (STA) | PaulO-ltean | panoul, sarcina, stările, conflictul, testul end-to-end |
| Student B (RTM) | Vktr1101 | baza interfeței, proiecte, membri, timp real, încărcare, producție |

Rolurile sunt deduse din commit-urile de până acum. Dacă v-ați împărțit altfel, schimbați numele aici; restul planului rămâne valabil.

## 1. Ce trebuie să existe la final

- aplicația completă în browser, folosibilă și pe telefon, cu mesaje de încărcare și de eroare;
- un test end-to-end automat;
- RTM: 20 de clienți, propagare și reconectare măsurate;
- STA: fluxul stărilor demonstrat din interfață;
- raportul de coverage, cu ce a rămas netestat;
- testul de încărcare pe trei niveluri și capacitatea estimată;
- ADR-urile, documentația și pașii de instalare actualizați;
- demonstrația, cu contribuția fiecăruia vizibilă în Git.

## 2. Cum lucrăm pe ramuri

**Înainte de orice:** tot codul de la M2 trebuie să fie în `main`, pe GitHub. Altfel, ramurile pornesc fără el.

Pentru fiecare ramură din secțiunea 4:

```bash
git switch main
git pull
git switch -c m3-panou        # numele ramurii

# lucrezi și faci commit-uri mici
git add <fișierele tale>
git commit -m "Panou: coloanele si cartonasele sarcinilor"
git push -u origin m3-panou
```

Apoi deschizi un pull request pe GitHub, iar celălalt îl verifică și îl aprobă.

**Reguli**
- Nimeni nu face push direct în `main`.
- O ramură înseamnă o singură parte a aplicației. După merge se șterge, iar următoarea pornește din `main`-ul nou.
- În pull request scrii ce ai făcut, cum se verifică și, la interfață, pui o captură de ecran. Fără token-uri sau alte secrete în capturi.
- Cine verifică pornește ramura și încearcă funcționalitatea, nu doar citește codul.
- Documentația și testele legate de o schimbare intră în aceeași ramură cu ea.
- Dacă `main` s-a schimbat cât lucrai, rulezi `git fetch` și `git merge origin/main` pe ramura ta și rezolvi conflictele acolo.

**Fișiere pe care le atingem amândoi:** `App.jsx`, `index.css`, `package.json`, `package-lock.json`. Ca să evităm conflictele, toate rutele se pun de la început, în ramura `m3-baza`. Când adaugi un pachet, anunță-l pe celălalt.

**Înainte de fiecare pull request**

```bash
cd front-end && npm run lint && npm run build
cd ../back-end && npx vitest run      # doar dacă ai modificat back-end-ul
```

## 3. Structura interfeței

| Adresă | Pagină | Cine |
|---|---|---|
| `/login` | login cu Google | există; B o leagă de restul |
| `/profile` | prima pagină după login: numele, emailul, butonul spre proiecte | B |
| `/projects` | proiectele mele, creare | B |
| `/projects/:projectId` | detalii, panouri, membri | B |
| `/projects/:projectId/tasks` | lista de sarcini, cu filtre | B |
| `/projects/:projectId/boards/:boardId` | panoul cu 5 coloane | A |
| pe panou, cu `?task=:taskId` | fereastra unei sarcini | A |

```
front-end/
├── e2e/                      # testul Playwright (A)
└── src/
    ├── components/           # Layout, ProtectedRoute, UserProvider, Loading, ErrorMessage
    ├── hooks/
    │   ├── useUser.js        # utilizatorul logat (B)
    │   ├── useAction.js      # o cerere în curs și eroarea ei (B)
    │   └── useProjectEvents.js   # conexiunea live (B)
    ├── lib/
    │   ├── api.js            # toate cererile către server (B)
    │   ├── boardState.js     # aplică evenimentele pe panou (B)
    │   └── transitions.js    # ce butoane de stare arătăm (A)
    ├── pages/
    │   ├── Login/
    │   ├── Profile/
    │   ├── Projects/
    │   ├── Project/
    │   ├── TaskList/
    │   └── Board/
    ├── App.jsx               # rutele
    └── index.css             # culori și stiluri comune
```

Rămâne regula din [initial-plan.md](initial-plan.md): o componentă cu CSS propriu primește folderul ei, cu `.jsx` și `.css`; una fără CSS propriu este un singur `.jsx`.

### Decizii comune

- **Serverul decide, interfața doar ajută.** Ascundem butoanele nepermise, dar arătăm și eroarea serverului dacă o cerere este respinsă.
- **Starea se schimbă din butoane**, nu prin tragerea cartonașului. Butoanele merg pe telefon și cu tastatura, permit cererea motivului și sunt ușor de testat.
- **`lib/transitions.js` repetă tabelul din back-end** doar pentru afișarea butoanelor. Dacă tabelul se schimbă, se modifică în ambele locuri.
- **Panoul face o cerere pentru fiecare coloană**: `tasks/all?boardId=..&status=..&limit=100`. Limita serverului este de 100 de sarcini pe cerere, iar un panou demo are 300. Dacă o coloană are mai multe de 100, apare „Încarcă mai multe”.
- **Fiecare pagină are patru situații:** se încarcă, eroare, gol și cu date.

## 4. Ramurile, în ordine

Etapele merg una după alta. În aceeași etapă, A și B lucrează în paralel.

| Etapă | Student A | Student B |
|---|---|---|
| 0. Pregătire | `m3-e2e-pregatire` | `m3-baza` |
| 1. Pagini | `m3-panou` | `m3-proiecte-membri` |
| 2. Colaborare | `m3-sarcina`, apoi `m3-conflict-sarbatori` | `m3-timp-real`, apoi `m3-lista-sarcini` |
| 3. Verificări | `m3-e2e` | `m3-productie`, apoi `m3-incarcare` |
| 4. Predare | `m3-documente-sta` | `m3-documente-rtm` |

**Cine așteaptă după cine**
- Etapa 1 începe după merge la `m3-baza`.
- `m3-timp-real` are nevoie de `m3-panou`.
- `m3-e2e` are nevoie de `m3-sarcina` și `m3-timp-real`.
- Până când sunt gata paginile lui B, A deschide panoul direct după adresă, cu id-urile din datele demo.

### Etapa 0: pregătire

**`m3-baza` (B)** — **făcut**
- [x] `lib/api.js`: o singură funcție pentru cereri, care trimite cookie-ul și transformă `{ error: { code, message, details } }` într-o eroare ușor de afișat
- [x] utilizatorul curent, citit o dată din `/auth/me`; paginile protejate trimit la `/login`, iar un 401 apărut mai târziu face același lucru
- [x] bara de sus: numele, legătura spre proiecte, deconectare
- [x] toate rutele din secțiunea 3, cu pagini goale
- [x] culorile, butoanele, câmpurile și mesajele de eroare comune

*Gata când:* după login ajungi la `/profile`, de unde un buton duce la `/projects`, iar fără login orice pagină te trimite la `/login`.

**`m3-e2e-pregatire` (A)** — **făcut**
- [x] instalare `@playwright/test` în `front-end` și configurarea lui
- [x] pornirea back-end-ului pe baza `tw_db_test`, cu date proprii, fără să atingă `tw_db`
- [x] login în test printr-un cookie semnat cu un secret de test, ca în `back-end/tests/helpers.js`; nu adăugăm o rută ascunsă de login
- [x] un prim test: pagina de login apare și are butonul Google

*Gata când:* `npx playwright test` trece pe ambele calculatoare. Nu se rulează în același timp cu Vitest, pentru că folosesc aceeași bază.

### Etapa 1: pagini

**`m3-panou` (A)** — **făcut**
- [x] cele 5 coloane, în ordinea și cu titlurile din baza de date
- [x] cartonașul sarcinii: titlu, prioritate, responsabil, termen
- [x] crearea unei sarcini
- [x] pe telefon, coloanele se derulează orizontal

*Gata când:* un panou demo cu 300 de sarcini se deschide corect, iar o sarcină nouă apare în `TODO`.

**`m3-proiecte-membri` (B)** — **făcut**
- [x] lista, crearea, modificarea și ștergerea proiectelor
- [x] adăugarea unui membru după email, schimbarea rolului, scoaterea
- [x] crearea, redenumirea și ștergerea panourilor; redenumirea și ordinea coloanelor
- [x] confirmare înainte de orice ștergere
- [x] mesaje clare pentru: persoană fără cont, ultimul manager, membru cu sarcini neterminate

*Gata când:* fluxul **U1** din [requirements.md](../docs/requirements.md) merge din browser, iar un `MEMBER` nu vede butoanele de manager.

### Etapa 2: colaborare

**`m3-sarcina` (A), pachetul STA** — **făcut (de verificat în browser înainte de PR)**
- [x] fereastra sarcinii: detalii, editare, asignare, ștergere
- [x] butoane doar pentru stările permise rolului
- [x] motiv obligatoriu la blocare, respingere și redeschidere
- [x] tasta Tab rămâne în fereastra „Sarcină nouă”; elementul `<dialog>` din `ConfirmDialog` rezolvă deja asta
- [x] comentarii și istoric, cu autor și oră

*Gata când:* fluxul **U2** (creare → respingere → aprobare) merge cu două conturi.

**`m3-timp-real` (B), pachetul RTM**
- [ ] `useProjectEvents.js`: deschide fluxul cu `EventSource` și îl închide la ieșirea din pagină
- [ ] la conectare și reconectare: păstrează evenimentele primite, recitește panoul, apoi le aplică
- [ ] `boardState.js`: funcții simple, fără React, care ignoră o versiune mai veche sau egală și nu readuc o sarcină deja ștearsă
- [ ] teste Vitest pentru `boardState.js`: eveniment vechi, dublat, în ordine greșită, după ștergere
- [ ] un semn vizibil: conectat sau se reconectează
- [ ] „Încarcă mai multe” nu sare peste sarcini când altcineva a șters sau a mutat unele
- [ ] la trecerea rapidă între panouri, răspunsul întârziat al celui vechi este ignorat
- [ ] membru scos sau proiect șters: mesaj și întoarcere la `/projects`

*De știut:* când fluxul se închide, browserul încearcă singur să se reconecteze. La un răspuns 404 sau 429 renunță definitiv, fără să ne spună motivul. Verificăm atunci cu `GET /projects/:projectId/details`: la 404 accesul s-a pierdut, altfel mai încercăm după câteva secunde.

*Gata când:* o modificare apare în a doua fereastră fără refresh, iar după oprirea și repornirea serverului panoul ajunge singur la zi. Fluxul **U4** merge.

**`m3-conflict-sarbatori` (A)** — **făcut (de verificat în browser înainte de PR)**
- [x] la 409: versiunea nouă și textul scris de utilizator apar alăturat, iar el alege ce păstrează
- [x] dacă sarcina se schimbă live cât timp o editezi, textul tău nu este înlocuit
- [x] avertisment când termenul cade într-o sărbătoare; dacă Nager.Date nu răspunde, sarcina se salvează normal

*Gata când:* fluxul **U3** merge în două ferestre și nu se pierde niciun text.

**`m3-lista-sarcini` (B)**
- [ ] filtre: stare, responsabil, text, termen; sortare și paginare
- [ ] filtrele stau în adresa paginii, ca să rămână după refresh
- [ ] un click pe sarcină o deschide pe panoul ei

*Gata când:* filtrele se pot combina, iar numărul de rezultate și paginile sunt corecte.

### Etapa 3: verificări

**`m3-e2e` (A)**
- [ ] două browsere, două conturi: o sarcină mutată în primul apare în al doilea fără refresh
- [ ] drumul complet al unei sarcini, cu o respingere
- [ ] conflictul 409

*Gata când:* testele trec de trei ori la rând, fără așteptări cu timp fix.

**`m3-productie` (B)**
- [ ] `npm run build` cu `VITE_API_URL=/api`, iar Express servește `front-end/dist`
- [ ] o adresă deschisă direct, de exemplu `/projects/1`, încarcă aplicația; rutele `/api` greșite răspund tot cu 404 în format JSON
- [ ] ruta `/reset` comentată
- [ ] pașii în README, verificați de A pe o clonă nouă

*Atenție la login:* cu `NODE_ENV=production`, cookie-ul de sesiune cere HTTPS. Pe `http://localhost`, `express-session` nu îl mai trimite și login-ul cu Google eșuează. Trebuie hotărâtă o soluție, de exemplu o setare separată în `.env` pentru rularea locală. De verificat și că politica `helmet` nu blochează interfața.

*Gata când:* aplicația merge de la o singură adresă, inclusiv login-ul cu Google.

**`m3-incarcare` (B)**
- [ ] o bază separată cu datele demo, de exemplu `tw_db_load`, ca să nu stricăm `tw_db`
- [ ] un script care creează token-uri pentru utilizatorii demo; fișierul cu token-uri se trece în `.gitignore`
- [ ] `back-end/load/api.js` (k6): 10, 20 și 40 de utilizatori, cu operațiile din [capacity.md](../docs/capacity.md)
- [ ] `back-end/load/rtm-clients.js`: 20 de clienți SSE; timpul se măsoară de la trimiterea modificării până la primire
- [ ] deconectare forțată, modificări făcute între timp, reconectare, apoi compararea stării finale cu baza de date
- [ ] procesorul și memoria, notate pentru Node și MySQL

*De știut:* limita de cereri este de 300 pe minut pentru fiecare utilizator, deci scriptul trebuie să folosească mai multe conturi. La o cerere la 3 secunde nu o atingem.

| Ce măsurăm, la 20 de utilizatori | Țintă |
|---|---|
| citire, p95 | sub 300 ms |
| scriere, p95 | sub 500 ms |
| erori neașteptate | sub 1% |
| propagarea unui eveniment, p95 | sub 1 s |
| starea finală după reconectare | aceeași la toți cei 20 |

*Gata când:* rezultatele reale sunt în `capacity.md`, chiar dacă o țintă nu este atinsă. Atunci scriem cauza probabilă.

### Etapa 4: predare

| Student A, `m3-documente-sta` | Student B, `m3-documente-rtm` |
|---|---|
| [STA.md](../docs/packages/STA.md): cifre noi și demonstrația din interfață | [RTM.md](../docs/packages/RTM.md): măsurătorile și demonstrația |
| [ADR 003](../docs/adr/003-sta-stari.md): rezultatele finale | [ADR 002](../docs/adr/002-rtm-sse.md): rezultatele, textul trecut de la „va funcționa” la „funcționează” |
| [testing.md](../docs/testing.md): coverage final, testul end-to-end, ce lipsește | [capacity.md](../docs/capacity.md): mediul, rezultatele, capacitatea, blocajul |
| [requirements.md](../docs/requirements.md): starea cerințelor F1–F11 | [README.md](../README.md) și [architecture.md](../docs/architecture.md): stadiu, pași, producție |
| cazul propriu din [ai-usage.md](../docs/ai-usage.md) | cazul propriu din [ai-usage.md](../docs/ai-usage.md) |

Împreună:
- [ ] instalare de la zero, urmând doar README-ul
- [ ] repetiția demonstrației, cu două conturi
- [ ] fiecare explică și partea celuilalt, nu doar pe a lui

## 5. Demonstrația

1. **U1 (B):** proiect nou, membru adăugat, panou creat.
2. **U2 (A):** sarcina merge până la `DONE`, cu o respingere; istoricul arată fiecare pas.
3. **STA (A):** o trecere nepermisă, trimisă din Yaak, primește 422.
4. **RTM (B):** o modificare apare imediat în a doua fereastră.
5. **U3 (A):** două editări simultane și fereastra de conflict.
6. **U4 (B):** membrul scos pierde accesul pe loc.
7. **Măsurători (B):** 20 de clienți și testul de încărcare.

## 6. Dacă nu ajunge timpul

**Nu se taie:** panoul, stările, timpul real, conflictul, un test end-to-end, măsurătorile, rularea în producție. Sunt cerute explicit sau țin de cele două pachete, care valorează împreună 40 de puncte.

**Se poate simplifica, în ordinea aceasta:**
1. ordinea coloanelor din interfață, cu păstrarea redenumirii;
2. testele end-to-end pentru conflict și respingere, dacă testul cu două browsere merge;
3. aspectul: simplu și curat este suficient.

Notificările sunt extensie opțională și se fac doar dacă restul este gata.

## 7. M3 este gata când

- [ ] fluxurile U1–U4 merg din browser, pe calculator și pe telefon
- [ ] Vitest și Playwright trec, cu minimum 70% statement și 60% branch
- [ ] rezultatele RTM și k6 sunt în documente, împreună cu mediul de test
- [ ] aplicația pornește în mod producție pe o clonă nouă, urmând README-ul
- [ ] `/reset` este comentată și nu există secrete în Git
- [ ] fiecare are commit-uri, pull request-uri și un caz în `ai-usage.md`
