# ADR 003: tabel de tranziții pentru stările sarcinilor (STA)

## Ce este STA

STA (Workflow State Integrity, „fluxuri cu stări”) este pachetul care cere un proces cu cel puțin patru stări, în care se poate trece dintr-una în alta doar după reguli clare: ce treceri sunt permise, cine le poate face și în ce condiții. Nu este o bibliotecă de instalat, ci o cerință pe care o implementăm noi.

O **tranziție** este trecerea dintr-o stare în alta, de exemplu din `TODO` în `IN_PROGRESS`.

**La ce îl folosim noi:**
- fiecare sarcină are una dintre cele 5 stări: `TODO`, `IN_PROGRESS`, `BLOCKED`, `IN_REVIEW`, `DONE`;
- sunt permise doar 8 tranziții; de exemplu, o sarcină nu poate sări din `TODO` direct în `DONE`;
- unele treceri cer un rol sau o condiție: doar managerul aprobă, iar blocarea cere un motiv;
- fiecare schimbare apare în istoricul sarcinii.

Codul este în `back-end/config/transitions.js` și în funcția `changeStatus` din `back-end/controllers/task.js`. Dovezile și pașii de demonstrație sunt în [STA.md](../packages/STA.md).

## Problema

O sarcină are 5 stări și 8 tranziții permise. Fiecare depinde de rol și uneori de o condiție: să existe responsabil sau motiv. O regulă uitată într-un singur loc ar permite, de exemplu, aprobarea propriei sarcini.

## Alternative

| Variantă | Avantaje | Dezavantaje |
|---|---|---|
| Condiții `if` în fiecare controller | rapid la început | regulile se împrăștie; greu de verificat că sunt complete |
| Tabel de tranziții într-un singur fișier | regulile se citesc și se testează dintr-un loc | puțin cod în plus la început |
| Bibliotecă (de exemplu XState) | multe funcții gata făcute | o dependență mare pentru 8 tranziții |
| Trigger în baza de date | nu poate fi ocolit de aplicație | greu de testat și de depanat; nu știe cine este utilizatorul |

## Alegerea

Un tabel în `config/transitions.js`. Fiecare rând spune: din ce stare, în ce stare, cine are voie și ce condiție trebuie îndeplinită. Ce nu este în tabel este interzis.

Starea se schimbă doar prin `change-status`. Ruta obișnuită de editare nu acceptă câmpul `status`.

Schimbarea se face cu `UPDATE ... WHERE id = ? AND version = ?`, în aceeași tranzacție cu istoricul. Astfel, aceeași cerere trimisă de două ori nu produce efectul de două ori: a doua primește 409.

O regulă nu încape în tabel, pentru că depinde de baza de date: responsabilul trebuie să fie încă membru al proiectului când sarcina trece în `IN_PROGRESS`. O verifică `changeStatus`, cu proiectul blocat pe durata tranzacției.

## Verificare și rezultate

Rulat pe MySQL la 28 decembrie 2026, cu `npx vitest run --coverage`: toate cele 176 de teste ale proiectului trec, dintre care 80 sunt pentru tabelul de tranziții. `config/transitions.js` are coverage 100%.

| Ce am verificat | Rezultat |
|---|---|
| Cele 25 de perechi de stări, pentru manager, responsabil și membru neasignat | trec doar cele 8 din tabel, fiecare doar pentru rolul potrivit; restul primesc 422 sau 403 |
| Pornire fără responsabil | 422 `ASSIGNEE_REQUIRED` |
| Blocare, respingere sau redeschidere fără motiv | 400 `REASON_REQUIRED` |
| Responsabilul fără rol de manager încearcă să aprobe | 403 |
| Nemembru | 404 |
| Aceeași cerere trimisă de două ori | prima 200, a doua 409 |
| Două cereri simultane pe aceeași versiune | un 200, un 409, un singur eveniment în istoric |
| Fluxul complet, cu blocare, respingere și aprobare | cele 7 schimbări de stare apar în istoric, cu autor |
| Redeschidere când responsabilul a fost scos din proiect | 422 `INVALID_ASSIGNEE`; sarcina rămâne `DONE` |

**Ce am descoperit pe parcurs:** ultimul caz nu era acoperit la început. O sarcină terminată putea fi redeschisă cu un responsabil care nu mai era în proiect, deși tabelul de tranziții era corect. Am adăugat verificarea și un test care pică fără ea.

## Limite

- Regulile sunt aceleași pentru toate proiectele; un manager nu își poate defini propriile stări.
- Baza de date respinge stările necunoscute, dar nu și o tranziție greșită făcută direct în SQL, ocolind aplicația.
- Un manager care este și responsabil își poate aproba singur sarcina. Altfel, un proiect cu un singur om s-ar bloca în `IN_REVIEW`.
