# Merge-urile din M3

Ce a adus fiecare ramură în `main` și de ce am unit-o. Ramurile și ordinea lor sunt planificate în [plan-M3.md](../specs/plan-M3.md).

**Ce înseamnă un merge:** fiecare parte se lucrează pe o ramură separată, ca `main` să rămână mereu funcțional. Când partea este gata și verificată, merge-ul aduce commit-urile ei în `main`, iar ramurile următoare pornesc de acolo.

## Pe scurt

| # | Data | Ramura | Merge | Ce aduce |
|---|---|---|---|---|
| 1 | 29.12.2026 | `m3-baza` | `fcabb96` | baza interfeței: login, rute, bara de sus, stiluri |
| 2 | 29.12.2026 | `m3-e2e-pregatire` | `3389800` | testele end-to-end cu Playwright |
| 3 | 31.12.2026 | `m3-panou` | `ad23fa8` | panoul cu 5 coloane și crearea sarcinilor |
| 4 | 31.12.2026 | `m3-proiecte-membri` | `e5bcc6c` | paginile pentru proiecte, membri și panouri |
| 5 | 01.01.2027 | `m3-sarcina` | `54bc235` | fereastra sarcinii, tranziții STA, comentarii, istoric și `Tab` în „Sarcină nouă” |

## Etapa 0: pregătire

Ambele merge-uri au mesajul „Merge etapa 0”. Ordinea a contat: `m3-e2e-pregatire` a pornit din `m3-baza`, pentru că testele verifică paginile făcute acolo. Nu au fost conflicte, iar back-end-ul nu s-a schimbat.

### 1. `m3-baza`

**Commit-uri:** `7479a45` Baza interfetei pentru M3, `f35f40f` Prototip pagina de profil

**Ce făcea ramura**
- `lib/api.js`: un singur loc prin care trec toate cererile către server, cu erori în același format;
- utilizatorul logat, citit o singură dată, și paginile protejate, care trimit la `/login`;
- bara de sus, cu proiectele, profilul și deconectarea;
- pagina de profil, prima după login;
- toate rutele din plan, cu pagini goale pentru proiecte, sarcini și panou;
- culorile, butoanele, câmpurile și mesajele de eroare comune.

**De ce i-am dat merge**
- Toate paginile următoare se bazează pe ea. Fără ea în `main`, nu puteam lucra în paralel la panou și la proiecte.
- Rutele există deja toate, deci nu mai modificăm amândoi `App.jsx`.
- Condiția din plan era îndeplinită: după login ajungi la profil, iar fără login orice pagină trimite la `/login`.

**Cum am verificat:** `npm run lint`, `npm run build` și încercarea paginilor în browser, pe calculator și pe ecran de telefon, cu un cookie semnat în locul login-ului real cu Google.

### 2. `m3-e2e-pregatire`

**Commit-uri:** `3c2c845` Testare end-to-end pregatita

**Ce făcea ramura**
- a instalat și configurat Playwright, care folosește aplicația într-un browser, ca un om;
- pornește singură back-end-ul pe `tw_db_test` și interfața, pe porturi separate de cele obișnuite;
- face login în teste cu un cookie semnat, fără Google și fără o rută ascunsă;
- are primele 4 teste: butonul Google, paginile protejate, două conturi în două browsere, deconectarea.

**De ce i-am dat merge**
- De acum, oricare dintre noi poate verifica aplicația întreagă cu o singură comandă.
- Testele prind din timp o pagină nouă care ar strica login-ul sau accesul.
- La final avem nevoie de un test cu două browsere, pentru pachetul RTM. Pregătirea lui este gata.

**Cum am verificat:** pe `main`, după ambele merge-uri, `npm run lint` nu dă erori și `npx playwright test` trece, 4 din 4 teste. Mai rămâne rularea pe al doilea calculator.

## Etapa 1: pagini

Ambele merge-uri au mesajul „Merge etapa 1”. Ramurile au pornit din același `main` și s-au lucrat în paralel. Ordinea dintre ele nu a contat. Nu au fost conflicte, iar back-end-ul nu s-a schimbat.

### 3. `m3-panou`

**Commit-uri:** `7e95eee` m3-panou implementare full

**Ce făcea ramura**
- cele 5 coloane, cu ordinea și titlurile din baza de date;
- cartonașul sarcinii: titlu, prioritate, termen, responsabil;
- fereastra pentru crearea unei sarcini; un `MEMBER` se poate alege doar pe sine ca responsabil;
- câte 100 de sarcini pe coloană, cu „Încarcă mai multe”;
- pe telefon, coloanele se derulează orizontal.

**De ce i-am dat merge**
- Condiția din plan era îndeplinită: un panou mare se deschide corect, iar o sarcină nouă apare în prima coloană, `TODO`.
- `m3-sarcina` și `m3-timp-real` au nevoie de panou.

**Cum am verificat:** în browser, pe calculator și pe ecran de telefon, cu 480 de sarcini pe panou, ca manager și ca membru. Lint-ul și build-ul trec.

**Reparat după merge, direct pe `main`:** fereastra „Sarcină nouă” se închidea, cu tot cu textul scris, dacă selectai text și dădeai drumul mouse-ului în afara ei. Testul este în `front-end/e2e/board.spec.js`.

**Rămas de reparat**
- „Încarcă mai multe” poate sări peste sarcini, dacă altcineva a șters sau a mutat unele între timp (la `m3-timp-real`);
- la trecerea foarte rapidă între două panouri poate rămâne afișat cel greșit (la `m3-timp-real`);
- tasta Tab iese din fereastra „Sarcină nouă”, în pagina din spate (la `m3-sarcina`).

### 4. `m3-proiecte-membri`

**Commit-uri:** `65ee32e` Rute backend legate de noile pagini din front pentru membrii si proiecte

**Ce făcea ramura**
- lista, crearea, modificarea și ștergerea proiectelor;
- adăugarea membrilor după email, schimbarea rolului și scoaterea lor;
- crearea, redenumirea și ștergerea panourilor; titlurile și ordinea coloanelor;
- confirmare înainte de ștergere și mesaje clare când serverul refuză.

**De ce i-am dat merge**
- Condiția din plan era îndeplinită: fluxul U1 merge din browser, iar un `MEMBER` nu vede butoanele de manager.
- Împreună cu panoul, leagă aplicația de la login până la sarcini, fără adrese scrise de mână.

**Cum am verificat:** pe `main`, după ambele merge-uri, `npm run lint` nu dă erori și `npx playwright test` trece pe MySQL, 7 din 7 teste.

## Etapa 2: colaborare

### 5. `m3-sarcina`

**Commit-uri:** `db71dc3` Implementare panou sarcini (PR #1, merge `54bc235`)

**Ce făcea ramura**
- `lib/transitions.js`: oglinda tabelului de tranziții STA din back-end, folosită doar pentru butoanele din interfață;
- fereastra sarcinii (`TaskDialog`, deschisă cu `?task=:taskId`): detalii, editare, asignare, preluare sarcină liberă și ștergere cu `ConfirmDialog`;
- butoane doar pentru tranzițiile permise rolului, dezactivarea pornirii fără responsabil și motiv obligatoriu la blocare, respingere și redeschidere;
- comentarii și istoric cu actor, acțiune/motiv și oră;
- actualizarea imediată a coloanelor și contoarelor de pe panou;
- `CreateTaskDialog` trecut pe `<dialog>` nativ cu `showModal()`, ca tasta `Tab` să rămână în fereastră.

**De ce i-am dat merge**
- Îndeplinește cerințele din plan pentru `m3-sarcina` (pachetul STA în interfață, fluxul **U2**).
- Rezolvă problema cu tasta `Tab` rămasă de la `m3-panou`.
- `m3-conflict-sarbatori` și `m3-e2e` se bazează pe fereastra sarcinii.

**Cum am verificat:** `npm run lint` (0 erori, 0 avertismente) și `npm run build` au trecut.

## Cum adăugăm un merge nou

Adaugă un rând în tabelul de sus și o secțiune în etapa potrivită:

```md
### <număr>. `<ramura>`

**Commit-uri:** `<hash>` <mesaj>

**Ce făcea ramura**
- ...

**De ce i-am dat merge**
- ce condiție „gata când” din plan este îndeplinită
- ce parte a proiectului avea nevoie de ea

**Cum am verificat:** comenzile rulate și rezultatul lor.
```

Hash-urile se văd cu `git log --oneline --graph`.
