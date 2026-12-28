# Pachetul STA: fluxuri cu stări

Dovezile, scenariile de verificare și pașii de demonstrație pentru pachetul **STA** (tranzițiile controlate ale sarcinilor). Decizia și alternativele sunt în [ADR 003](../adr/003-sta-stari.md).

**Stare:** back-end și teste gata (M2, pasul 3); integrarea în interfață se face la M3.

## 1. Ce cere pachetul

Din [01-architectural-challenges.md](../../specs/01-architectural-challenges.md) și [tema2-collaborative-workspace.md](../../specs/tema2-collaborative-workspace.md):

- flux cu minimum 4 stări (proiectul are 5), tranziții permise, condiții și actori autorizați;
- o tranziție invalidă este respinsă (invarianta **I1**);
- o cerere bazată pe o versiune veche sau repetată nu suprascrie în tăcere o modificare mai nouă (invarianta **I2**);
- teste pentru tranziții valide, invalide, cereri repetate și operații neautorizate.

## 2. Modelul stărilor și al tranzițiilor

Cele 5 stări sunt definite în `models/task.js` (`TASK_STATUSES`): `TODO`, `IN_PROGRESS`, `BLOCKED`, `IN_REVIEW`, `DONE`.

```mermaid
stateDiagram-v2
    [*] --> TODO
    TODO --> IN_PROGRESS
    IN_PROGRESS --> TODO
    IN_PROGRESS --> BLOCKED
    BLOCKED --> IN_PROGRESS
    IN_PROGRESS --> IN_REVIEW
    IN_REVIEW --> IN_PROGRESS
    IN_REVIEW --> DONE
    DONE --> IN_PROGRESS
```

| Din | În | Cine are voie | Condiție |
|---|---|---|---|
| `TODO` | `IN_PROGRESS` | responsabil sau manager | sarcina are responsabil (`assigneeId`) |
| `IN_PROGRESS` | `TODO` | responsabil sau manager | – |
| `IN_PROGRESS` | `BLOCKED` | responsabil sau manager | motiv obligatoriu (`statusReason`) |
| `BLOCKED` | `IN_PROGRESS` | responsabil sau manager | – |
| `IN_PROGRESS` | `IN_REVIEW` | responsabil sau manager | – |
| `IN_REVIEW` | `IN_PROGRESS` | doar manager | motiv obligatoriu (`statusReason`) |
| `IN_REVIEW` | `DONE` | doar manager | – |
| `DONE` | `IN_PROGRESS` | doar manager | motiv obligatoriu (`statusReason`); responsabilul este încă membru al proiectului |

Orice altă pereche dintre cele 25 posibile (5 × 5) este respinsă cu `422 INVALID_TRANSITION`.

### Mecanismul de protecție

| Componentă | Rol | Stare |
|---|---|---|
| `back-end/config/transitions.js` | tabel unic cu regulile de tranziție, roluri și condiții | făcut |
| `POST /api/tasks/:taskId/change-status` | singura rută care schimbă starea; cere `status`, `version` și `reason` (unde e obligatoriu) | făcut |
| `PATCH /api/tasks/:taskId/update` | respinge câmpul `status`, ca regula să nu poată fi ocolită | făcut |
| Locking optimist | `UPDATE ... WHERE id = ? AND version = ?`, cu `version = version + 1` | făcut |
| Istoric tranzacțional | evenimentul din `activity_events` se scrie în aceeași tranzacție cu schimbarea stării (**I6**) | făcut |
| `GET /api/tasks/:taskId/history` | returnează istoricul schimbărilor pentru o sarcină | făcut |

### Răspunsuri de eroare

| Status | Când apare |
|---|---|
| `400` | lipsesc câmpuri obligatorii, motiv gol/lipsă unde este cerut sau emoji în motiv |
| `401` | utilizator neautentificat |
| `403` | membru care nu are dreptul pentru tranziție (de exemplu, responsabilul încearcă să aprobe sau să respingă) |
| `404` | sarcina nu există sau utilizatorul nu este membru al proiectului |
| `409` | versiune veche sau aceeași cerere trimisă de două ori (întoarce sarcina curentă) |
| `422` | pereche `(from, to)` nepermisă, sarcină pornită fără responsabil sau responsabil care nu mai este în proiect |

## 3. Plan de verificare

| Verificare | Tip test | Criteriu de acceptare | Stare |
|---|---|---|---|
| Cele 25 de perechi de stări × rol | unitate (`Vitest`) | trec doar cele 8 tranziții permise pentru rolul corect | făcut |
| Tranziție directă `TODO` → `DONE` | integrare | `422 INVALID_TRANSITION`; baza și istoricul neschimbate | făcut |
| `TODO` → `IN_PROGRESS` fără responsabil | integrare | `422`; starea rămâne `TODO` | făcut |
| `BLOCKED`, respingere și redeschidere fără motiv | integrare | respins (`400` `REASON_REQUIRED`); baza neschimbată | făcut |
| Responsabil fără rol de manager aprobă `IN_REVIEW` → `DONE` | integrare | `403 FORBIDDEN`; baza neschimbată | făcut |
| Nemembru sau membru neasignat | integrare | `404`, respectiv `403` | făcut |
| Aceeași tranziție trimisă de două ori (sau concurent) | integrare / concurență | un `200`, un `409`, un singur eveniment în istoric | făcut |
| Încercare de ocolire prin `PATCH .../update` cu `status` | integrare | `400 VALIDATION_ERROR`; starea neschimbată | făcut |
| Redeschidere cu un responsabil scos din proiect | integrare | `422 INVALID_ASSIGNEE`; sarcina rămâne `DONE` | făcut |
| Emoji în motivul tranziției | integrare | `400 VALIDATION_ERROR`, nu `500` | făcut |

## 4. Rezultate teste

Rezultate din `npx vitest run --coverage`, pe MySQL (28 decembrie 2026): **176/176 teste trecute**, **90,98% statement** și **83,28% branch** pentru tot back-end-ul.

| Fișier test | Teste trecute | Observații |
|---|---:|---|
| `tests/transitions.test.js` | 80/80 | unitate: 25 perechi × 3 roluri + condiții; `config/transitions.js` are 100% coverage |
| `tests/task.test.js` | 24/24 | integrare: CRUD, filtre, fluxul complet **U2**, `change-status`, `history`, cerere repetată, concurență `version` și responsabili scoși din proiect |

## 5. Pași de demonstrație

*De validat la M2 (prin Yaak / teste) și la M3 (prin interfață).*

1. Creează o sarcină în `TODO`, asigneaz-o unui `MEMBER` și încearcă trecerea directă `TODO` → `DONE` → arătat `422`.
2. Pornește sarcina (`TODO` → `IN_PROGRESS`), apoi trimite-o la verificare (`IN_PROGRESS` → `IN_REVIEW`).
3. Încearcă aprobarea (`IN_REVIEW` → `DONE`) ca `MEMBER` → arătat `403`.
4. Ca `MANAGER`, respinge (`IN_REVIEW` → `IN_PROGRESS`) fără motiv (respins), apoi cu motiv (reușește), apoi aprobă (`IN_REVIEW` → `DONE`).
5. Reîncearcă ultimul `change-status` cu `version` veche → arătat `409`.
6. Deschide `GET /api/tasks/:taskId/history` și arată toate tranzițiile salvate cu actor și oră (fluxul **U2** din [requirements.md](../requirements.md)).

## 6. Limite cunoscute

- Regulile de tranziție sunt identice pentru toate proiectele; un manager nu poate defini stări sau reguli personalizate.
- Baza de date respinge valori necunoscute prin `ENUM`, dar o modificare executată direct în SQL poate ocoli tabelul din `config/transitions.js`.
- `statusReason` conține doar motivul ultimei tranziții și se golește dacă aceasta nu a cerut unul; motivele anterioare rămân în `activity_events`.
- Un manager care este și responsabil își poate aproba singur sarcina.
