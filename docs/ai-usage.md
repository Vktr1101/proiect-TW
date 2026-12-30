# Utilizarea AI și responsabilitatea individuală

Ce instrumente AI am folosit, cum am verificat rezultatele și câte un caz tehnic pentru fiecare student, conform [00-general-specifications.md](../specs/00-general-specifications.md) (secțiunea 8). Nu păstrăm transcrieri complete de conversații.

| Student | Rol | Caz tehnic | Stare |
|---|---|---|---|
| A: PaulO-ltean | STA | [secțiunea 4](#4-cazul-tehnic-student-a-sta) | de completat |
| B: Vktr1101 | RTM | [secțiunea 5](#5-cazul-tehnic-student-b-rtm) | completat |

## 1. Instrumente utilizate

| Student | Instrument | La ce l-a folosit |
|---|---|---|
| A | *de completat: numele instrumentului* | *de completat* |
| B | Claude Code, în VS Code | planificare, cod de back-end, interfață (login, profil, proiecte, membri), teste, căutarea erorilor, documentație |

## 2. Cum lucrăm cu AI-ul

1. **Cerem un lucru limitat**, de exemplu „rutele pentru membri”, nu „fă tot proiectul”.
2. **Dăm regulile proiectului:** specificațiile, structura folderelor, deciziile luate deja.
3. **Verificăm rezultatul**, cu metodele din tabelul de mai jos.
4. **Cerem corectarea** a ceea ce nu merge sau nu se potrivește cu proiectul.
5. **Facem noi commit-ul**, după verificare.

| Metodă de verificare | Ce descoperă |
|---|---|
| citirea diferențelor cu `git diff` | cod inutil, schimbări necerute, abateri de la structură |
| testele, rulate pe MySQL-ul nostru | funcționalități stricate și diferențe față de mediul agentului |
| cereri trimise de mână din Yaak | răspunsuri greșite sau neclare |
| un test nou pentru fiecare eroare reparată | revenirea aceleiași erori |

### Reguli

- Nu acceptăm cod pe care nu îl putem explica la susținere.
- „Merge la agent” nu este o dovadă. Contează rezultatul de pe calculatoarele noastre.
- Secretele din `.env`, cheile Google și cookie-urile reale nu se trimit în conversații și nu se pun în git.
- Fiecare își notează cazul când apare, nu la final.

## 3. Decizii luate de echipă

AI-ul a propus variante, dar acestea au fost alegerile noastre:

| Decizie | Motiv |
|---|---|
| login doar cu Google | nu mai păstrăm și nu mai protejăm parole |
| MySQL în loc de SQLite | scrieri simultane și blocare la nivel de rând; vezi [ADR 001](adr/001-mysql.md) |
| fiecare rută are numele ei, de exemplu `/projects/create` | se găsește și se testează mai ușor în Yaak |
| back-end împărțit doar în `config`, `controllers`, `models`, `routes` | o structură pe care o cunoaștem și o putem explica |
| fără emoji în baza de date | am păstrat configurarea `utf8`; serverul le respinge cu 400 |

## 4. Cazul tehnic: Student A (STA)

> **Pentru Paul:** alege o singură situație reală, prin care ai trecut chiar tu. Înlocuiește textele *înclinate* cu răspunsurile tale, apoi șterge această notă, lista de idei și lista de verificare de la final. Cazul din secțiunea 5 îți arată cât de detaliat trebuie să fie.

**Idei de unde poți porni** (doar dacă ai lucrat la ele):
- tabelul de tranziții: a permis agentul vreo trecere sau vreun rol greșit?
- câmpul `version` și răspunsul 409 la două editări simultane;
- motivul obligatoriu la blocare, respingere și redeschidere;
- diferențe între calculatorul tău și mediul agentului.

Nu trebuie neapărat să fi găsit o eroare. Specificația acceptă și o limitare sau o verificare importantă.

**Titlu:** *de completat, într-o propoziție*

| Detaliu | Răspuns |
|---|---|
| Data sau perioada | *de completat* |
| Instrumentul folosit | *de completat* |
| Fișierele implicate | *de completat, de exemplu `config/transitions.js`* |
| Commit sau pull request | *de completat* |

### Cerința
- *Ce trebuia să facă funcționalitatea?*
- *Ce regulă din proiect trebuia respectată? De exemplu I1 sau I2 din [requirements.md](requirements.md).*

### Intervenția agentului
- *Ce i-ai cerut, pe scurt?*
- *Ce a propus sau ce a scris?*
- *Ce ai acceptat și ce ai schimbat sau refuzat?*

### Inspecția
- *Ce ai verificat: codul, un test, o cerere din Yaak?*
- *Ce rezultat te așteptai să vezi?*
- *Ce ai văzut de fapt?*

### Defectul, limitarea sau verificarea
- *Care a fost problema, concret? Dacă ai un mesaj de eroare sau un status HTTP, trece-l aici.*
- *De ce apărea?*
- *Ce s-ar fi întâmplat dacă rămânea așa?*

### Remedierea
- *Ce s-a schimbat și în ce fișier?*
- *De ce ai ales soluția aceasta? A existat o alternativă?*
- *Cine a făcut corectura: tu, agentul sau împreună?*

### Rezultatul
- *Comanda rulată și rezultatul ei.*
- *Testul care verifică acum situația: fișierul și numele testului.*
- *Ce limită a rămas, dacă există?*

### Ce am învățat
- *Una sau două propoziții.*

**Verifică înainte de predare:**
- [ ] nu a rămas niciun text înclinat;
- [ ] cifrele și mesajele sunt cele reale;
- [ ] comanda de la „Rezultatul” merge și acum;
- [ ] pot explica totul fără să citesc.

## 5. Cazul tehnic: Student B (RTM)

**Titlu:** testele treceau în mediul agentului, dar nu pe MySQL-ul nostru

| Detaliu | Răspuns |
|---|---|
| Perioada | M1, decembrie 2026 |
| Instrumentul folosit | Claude Code |
| Fișierele implicate | [config/db.js](../back-end/config/db.js), [tests/globalSetup.js](../back-end/tests/globalSetup.js) |
| Commit | `b67785c` |

### Cerința
API-ul pentru proiecte și membri trebuia să aibă teste automate care verifică și ce se salvează în baza de date. Testele trebuiau să meargă pe MySQL-ul echipei, într-o bază separată de datele de lucru.

### Intervenția agentului
Agentul a scris testele și fișierul care creează baza `tw_db_test`. Le-a rulat pe o bază temporară din mediul lui, unde au trecut.

### Inspecția
Am rulat aceeași comandă pe calculatorul meu, unde MySQL rulează în Docker. Mă așteptam la același rezultat, dar testele nu au pornit.

### Defectul
Conexiunea la baza de date eșua cu `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`.

MySQL 8 și versiunile mai noi protejează parola la conectare. Fără o conexiune criptată (TLS), clientul are nevoie de cheia publică a serverului, iar biblioteca noastră nu o cere fără permisiune explicită. Baza temporară a agentului nu avea această cerință, deci problema nu se putea vedea acolo.

Fără rularea locală, am fi crezut că testele sunt bune, deși la noi nu porneau deloc.

### Remedierea
Am adăugat `allowPublicKeyRetrieval: true` în ambele locuri în care ne conectăm: aplicația și pregătirea testelor. Alternativa era configurarea TLS pentru MySQL, prea mult pentru o bază locală.

### Rezultatul
- `npx vitest run --coverage` trece pe MySQL-ul local; la 28 decembrie 2026, 218 din 218 teste.
- Mesajul și cauza lui sunt în secțiunea de depanare din [testing.md](testing.md).
- **Limită:** opțiunea este potrivită doar pentru o bază locală. Pe un server public, un atacator aflat pe rețea ar putea trimite propria cheie și afla parola, deci acolo trebuie TLS. Limita este trecută și în [ADR 001](adr/001-mysql.md).

### Ce am învățat
Un test trecut spune ceva doar despre mediul în care a rulat. De atunci, rezultatele agentului se confirmă pe MySQL-ul nostru.

## 6. Alte probleme găsite cu ajutorul AI-ului

Nu sunt cazurile principale, dar arată că verificarea a continuat. Fiecare are acum un test care pică dacă reparația este scoasă.

| Problemă | Reparație | Test |
|---|---|---|
| un membru scos din proiect chiar când primea o sarcină rămânea responsabilul ei | rândul proiectului se blochează cât timp se asignează | `task.test.js` |
| o sarcină terminată se putea redeschide cu un responsabil care nu mai era în proiect | răspuns 422 `INVALID_ASSIGNEE` | `task.test.js` |
| adresa de callback Google, deschisă fără `code`, oprea serverul după 5 secunde | nu se mai trimite un al doilea răspuns | `auth.test.js` |
| fereastra „Sarcină nouă” se închidea și pierdea textul, dacă selecția cu mouse-ul ieșea din ea | se închide doar dacă apăsarea începe în afara ei | `e2e/board.spec.js` |

## 7. Unde găsești dovezile

- Contribuțiile individuale: commit-urile din GitHub, iar de la M3 și ramurile cu pull request-uri.
- Testele și coverage-ul: [testing.md](testing.md).
- Pachetele arhitecturale: [RTM.md](packages/RTM.md) și [STA.md](packages/STA.md).
