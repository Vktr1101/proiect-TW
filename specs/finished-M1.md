# M1: ce este gata și ce urmează

Situația la 27 decembrie 2026. Planul complet este în [initial-plan.md](initial-plan.md).

**Pe scurt:** documentele și scheletul cerute la M1 sunt gata. Rămân câteva lucruri pe care le puteți face doar voi (secțiunea 3). O parte din M2 este deja făcută: login-ul, proiectele și membrii.

## 1. Ce cere M1 și unde se găsește

Lista vine din `00-general-specifications.md` (secțiunea 10) și din fișa temei (secțiunea 7).

| Cerință M1 | Unde este | Stare |
|---|---|---|
| Repozitoriu și echipă | GitHub, [README.md](../README.md) | gata |
| Cerințe, actori, roluri | [requirements.md](../docs/requirements.md) | gata |
| Fluxuri / cazuri de utilizare | [requirements.md](../docs/requirements.md), U1–U4, cu criterii de acceptare | gata |
| Invariante și reguli | [requirements.md](../docs/requirements.md), I1–I7 | gata |
| Schema bazei de date | [architecture.md](../docs/architecture.md), [db-schema.sql](../docs/db-schema.sql) | gata |
| API | [architecture.md](../docs/architecture.md), rute făcute și proiectate | gata |
| Schița arhitecturii | [architecture.md](../docs/architecture.md) | gata |
| Alternative pentru RTM | [ADR 002](../docs/adr/002-rtm-sse.md) | gata |
| Alternative pentru STA | [ADR 003](../docs/adr/003-sta-stari.md) | gata |
| Modelul de sarcină | [capacity.md](../docs/capacity.md) | gata |
| Planul de teste | [testing.md](../docs/testing.md) | gata |
| Schelet executabil | back-end și front-end, login cu Google | gata |

## 2. Ce am făcut până acum

### Baza de date
- 8 tabele, câte un model pentru fiecare în `back-end/models/`, cu relațiile dintre ele.
- `db-schema.sql` creează aceleași tabele direct în MySQL.
- `seed.js` adaugă date de test: 25 de utilizatori, 3 proiecte, 1.000 de sarcini, 3.000 de comentarii. Aceleași sarcini și comentarii la fiecare rulare; doar termenele-limită depind de ziua curentă.

### Autentificarea
- Login doar cu Google, fără parole.
- După login, un JWT ținut în cookie te păstrează logat 24 de ore.
- În front-end există pagina de login, cu numele, emailul și butonul de deconectare.

### Proiecte și membri (back-end)
- 9 rute, descrise în [projects-members.md](../docs/projects-members.md), împreună cu pașii de testare în Yaak.
- Două roluri, `MANAGER` și `MEMBER`, verificate pe server la fiecare cerere.
- Reguli protejate: proiectul are mereu un manager; un membru cu sarcini neterminate nu poate fi scos; un nemembru primește 404.
- Fiecare modificare se salvează împreună cu evenimentul din istoric.
- Toate erorile au aceeași formă.

### Testele
- 32 de teste, toate trec pe MySQL, într-o bază separată.
- Coverage: 82,89% statement (minimum propus 70%) și 62,33% branch (minimum propus 60%).

### Decizii luate

| Decizie | Motiv |
|---|---|
| MySQL, nu SQLite | scrieri simultane și blocare la nivel de rând |
| SSE pentru timp real | avem nevoie doar de sensul server → client |
| Tabel de tranziții pentru stări | toate regulile într-un singur loc, ușor de testat |
| Login doar cu Google | nu păstrăm parole; contează și ca integrare externă |
| Fiecare rută are propriul nume | mai ușor de găsit și de testat |
| Fără emoji-uri | baza folosește `utf8`; serverul le respinge cu 400 |

## 3. Ce mai avem noi de făcut pentru M1

- [x] **Commit și push** pentru documentele, `seed.js` și `.env.example` (commit `fb38698`).
- [ ] **Citit toate documentele, amândoi.** La susținere trebuie să le putem explica.
- [ ] **Verificat cifrele alese de noi**, nu impuse de temă: o cerere la 3 secunde, ponderea operațiilor, nivelurile 10/20/40, țintele de 300 și 500 ms ([capacity.md](../docs/capacity.md)).
- [ ] **Întrebat profesorul:**
  - care sunt termenele pentru M1, M2 și M3;
  - dacă acceptă MySQL (specificația cere SQLite sau alt SGBD „justificat/aprobat”);
  - dacă login-ul cu Google și Nager.Date sunt în regulă ca integrări externe.
- [ ] **Instalare de la zero** pe calculatorul celuilalt, urmând doar README-ul. Ce nu merge se corectează în README.
- [ ] **Login testat cu ambele conturi Google.** Fiecare cont trebuie adăugat ca utilizator de test în Google Cloud Console.
- [ ] **Secrete lungi** pentru `JWT_SECRET` și `SESSION_SECRET`, în `.env`-ul fiecăruia.
- [ ] **Împărțit munca pentru M2.** Contribuția individuală se notează, deci fiecare are nevoie de commit-urile lui.
- [ ] **Hotărât dacă rămân pozele** (`hero.jpeg` și iconul) în versiunea predată.

## 4. Ce urmează la M2: back-end și teste

M2 cere: API și persistență funcționale, securitate de bază, regulile esențiale, teste de unitate și integrare, primul raport de coverage și un prim scenariu de pachet care poate fi demonstrat.

Ordinea contează, fiecare pas se bazează pe cel dinainte. Testele se scriu odată cu pasul, nu la final.

| Pas | Ce facem | Gata când |
|---|---|---|
| 1. Panouri | creare, modificare, ștergere; cele 5 coloane apar automat | un panou nou are 5 coloane; doar managerul îl modifică |
| 2. Sarcini | creare, editare, asignare, ștergere, filtre, sortare, paginare | două editări pe aceeași versiune: una reușește, una primește 409 |
| 3. Stări (**STA**) | `change-status` și afișarea istoricului | trec doar cele 8 tranziții permise, pentru rolurile potrivite |
| 4. Timp real (**RTM**) | fluxul SSE și trimiterea evenimentelor | un membru primește modificarea; un nemembru sau un membru scos, nu |
| 5. Comentarii | adăugare și listare | doar membrii le văd și le scriu |
| 6. Nager.Date | sărbătorile legale | sarcina se salvează și dacă serviciul nu răspunde |
| 7. Securitate | `helmet`, limitarea numărului de cereri | prea multe cereri primesc 429 |
| 8. Teste pentru login | Google simulat: succes, eroare, timeout, token expirat | `routes/auth.js` nu mai este punctul slab din coverage |

STA și RTM valorează câte 20 de puncte din 100, deci pașii 3 și 4 sunt cei mai importanți. STA este cel mai simplu de demonstrat ca prim scenariu.

### Împărțire propusă

| | Student A | Student B |
|---|---|---|
| Întâi | sarcini (2) | panouri (1) |
| Apoi | stări și istoric (3) | timp real (4) |
| La final | comentarii și Nager.Date (5, 6) | securitate și teste pentru login (7, 8) |

Pasul 2 are nevoie de panouri, deci B începe primul. Lucrați pe ramuri separate, cu pull request verificat de celălalt.

## 5. Ce urmează la M3: interfață și livrare

M3 cere: aplicația integrală, test end-to-end, ambele pachete validate, rapoarte de coverage și încărcare, ADR-uri, documentație și demonstrație.

**Interfața**
- pagini pentru proiecte, membri, panou, sarcină și lista filtrabilă;
- mesaje de încărcare și de eroare, aspect bun și pe telefon;
- actualizări live, fără refresh;
- fereastra de conflict, când altcineva a modificat aceeași sarcină;
- avertismentul pentru sărbători legale.

**Verificări**
- test end-to-end cu Playwright: o sarcină mutată într-un browser apare în celălalt;
- timp real: 20 de clienți, propagare sub 1 secundă, reconectare;
- încărcare cu k6: 10, 20 și 40 de utilizatori.

**Documente**
- rezultatele în `capacity.md` și procentele noi în `testing.md`;
- `docs/packages/RTM.md` și `docs/packages/STA.md`: dovezi și pași de demonstrație;
- ADR 002 și 003, completate cu rezultatele experimentelor;
- `docs/ai-usage.md`: instrumentele AI folosite și un caz tehnic pentru fiecare student.

**Livrare**
- rulare în mod producție, cu pașii în README;
- `/reset` comentată: șterge toată baza fără autentificare;
- repetiția demonstrației, în care fiecare își explică partea.

## 6. De ținut minte pe parcurs

- **Cazul pentru `ai-usage.md`** se notează când apare, nu la final: ce am cerut, ce a făcut AI-ul, ce nu a mers, cum am verificat și corectat. Exemplu: testele treceau pe baza temporară a agentului, dar pe MySQL-ul nostru picau cu `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`.
- **Coverage-ul la branch este aproape de limită** (62% față de 60%). Codul nou fără teste îl poate coborî sub prag.
- **Nu rulați `npm audit fix --force`** în back-end: propune Sequelize 3, o versiune foarte veche, care ar strica modelele.
- **Documentele se actualizează odată cu codul**, mai ales tabelul de rute din `architecture.md`.
