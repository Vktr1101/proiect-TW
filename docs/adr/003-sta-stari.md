# ADR 003: tabel de tranziții pentru stările sarcinilor (STA)

**Stare:** propus la M1; se confirmă prin teste după implementare.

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

## Verificare planificată

- Toate cele 25 de perechi de stări, pentru fiecare rol: trec doar cele 8 din tabel.
- Motiv lipsă și responsabil lipsă.
- Aceeași cerere trimisă de două ori și două cereri simultane.
- Tranziții cerute de un nemembru și de un membru care nu este responsabil.

## Limite

- Regulile sunt aceleași pentru toate proiectele; un manager nu își poate defini propriile stări.
- Baza de date respinge stările necunoscute, dar nu și o tranziție greșită făcută direct în SQL, ocolind aplicația.
