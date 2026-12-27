# Utilizarea AI și responsabilitatea individuală

Rezumatul instrumentelor AI folosite în proiect și cazurile tehnice semnificative, câte unul pentru fiecare student, conform [00-general-specifications.md](../specs/00-general-specifications.md) (secțiunea 8). Nu păstrăm transcrieri complete de conversații.

**Pe scurt:** structura este pregătită; cazurile finale se completează pe măsură ce apar în M2 și M3, nu la final.

## 1. Instrumente utilizate

| Instrument | La ce îl folosim | Cum verificăm rezultatul |
|---|---|---|
| Agent AI de codare (de completat de echipă, ex. Codex / Antigravity / altul) | propuneri de schelet, rute, teste, verificări de consistență și redactarea documentației | citim fiecare diferență (`git diff`), rulăm testele pe MySQL local și testăm manual fluxurile critice |

## 2. Reguli de lucru în echipă

- Nu acceptăm cod pe care nu îl putem explica la susținere.
- Orice modificare propusă de AI este verificată pe baza noastră MySQL din Docker Desktop (`tw-mysql`), nu doar presupusă corectă.
- Secretele din `.env`, cheile Google și cookie-urile reale nu se trimit în conversații cu AI și nu se pun în git.
- Fiecare student notează cazul lui tehnic imediat ce apare: cerință, ce a propus agentul, ce am verificat, ce problemă sau limitare am găsit, cum am corectat și rezultatul.

## 3. Cazul tehnic — Student A (STA)

*De completat de Student A în timpul M2/M3. Recomandat: un caz legat de tabelul de tranziții, locking optimist (`version`) sau conflictul 409.*

| Câmp | Conținut |
|---|---|
| Cerință | de completat |
| Intervenția agentului | de completat |
| Inspecție | de completat |
| Defect / limitare / verificare | de completat |
| Remediere | de completat |
| Rezultat | de completat (comanda rulată, teste trecute / dovadă) |

## 4. Cazul tehnic — Student B (RTM)

*De completat de Student B în timpul M2/M3. Mai jos este un punct de pornire deja observat la M1 (menționat în [finished-M1.md](../specs/finished-M1.md)); echipa decide dacă îl păstrează ca caz final sau îl înlocuiește cu unul din M2/M3 (ex. SSE / autorizare la scoaterea unui membru).*

| Câmp | Conținut |
|---|---|
| Cerință | Rularea testelor automate și a conectării backend-ului la serverul MySQL 8+ local |
| Intervenția agentului | Configurarea conexiunii și rularea suitei de teste pe o bază temporară în mediul agentului |
| Inspecție | Compararea comportamentului din mediul agentului cu rularea locală pe MySQL-ul echipei |
| Defect / limitare / verificare | Testele treceau pe baza temporară a agentului, dar pe MySQL-ul local picau cu `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` (autentificare MySQL 8+ fără TLS) |
| Remediere | Adăugarea `allowPublicKeyRetrieval: true` în `dialectOptions` din [config/db.js](../back-end/config/db.js) și în [tests/globalSetup.js](../back-end/tests/globalSetup.js); limitarea a fost documentată în [ADR 001](adr/001-mysql.md) |
| Rezultat | Conexiunea și testele rulează pe MySQL-ul local; documentat și în secțiunea de depanare din [testing.md](testing.md) |

## 5. Unde găsești dovezile

- Istoricul contribuțiilor individuale: ramuri și pull request-uri în GitHub.
- Verificări automate: [testing.md](testing.md).
- Dovezi pentru pachetele arhitecturale: [packages/RTM.md](packages/RTM.md) și [packages/STA.md](packages/STA.md).
