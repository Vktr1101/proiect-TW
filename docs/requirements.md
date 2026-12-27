# Cerințe

Spațiu colaborativ de proiect (Tema 2). Echipele gestionează proiecte, panouri, sarcini și comentarii și văd modificările colegilor în timp real.

Pachete obligatorii: **RTM** (timp real) și **STA** (fluxuri cu stări).

## Actori

| Actor | Descriere |
|---|---|
| Vizitator | nu este logat; poate doar să se autentifice cu Google |
| Nemembru | este logat, dar nu face parte din proiectul respectiv |
| `MEMBER` | membru obișnuit al unui proiect |
| `MANAGER` | conduce proiectul; cine îl creează devine manager |

Rolul este per proiect: aceeași persoană poate fi manager într-unul și membru în altul.

| Acțiune | MEMBER | MANAGER |
|---|:-:|:-:|
| Vede proiectul, creează sarcini, comentează | da | da |
| Editează o sarcină | dacă e autor sau responsabil | da |
| Își asignează o sarcină liberă | da | da |
| Asignează altora, șterge sarcini | nu | da |
| Aprobă, respinge, redeschide sarcini | nu | da |
| Gestionează membri, panouri, coloane, proiect | nu | da |

## Cerințe funcționale

| Cod | Cerință | Stare |
|---|---|---|
| F1 | Autentificare cu Google și logout | făcut |
| F2 | Creare, modificare, ștergere proiecte | back-end făcut |
| F3 | Gestionarea membrilor și a rolurilor | back-end făcut |
| F4 | Panouri cu 5 coloane, câte una pentru fiecare stare | back-end făcut |
| F5 | Sarcini cu responsabil, prioritate și termen-limită | back-end făcut |
| F6 | Filtrare, sortare și paginare a sarcinilor | back-end făcut |
| F7 | Schimbarea stării după reguli (STA) | back-end făcut |
| F8 | Comentarii la sarcini | back-end făcut |
| F9 | Istoricul schimbărilor | back-end făcut (scriere + `GET .../history`) |
| F10 | Actualizări live între utilizatori (RTM) | back-end făcut |
| F11 | Avertisment când termenul cade într-o sărbătoare legală (Nager.Date) | back-end făcut |

## Cerințe nefuncționale

- Permisiunile se verifică pe server la fiecare cerere, nu doar în interfață.
- Interfața este responsivă și arată stările de încărcare și de eroare.
- O modificare ajunge la ceilalți clienți în mai puțin de 1 secundă, local.
- Coverage backend: minimum 70% statement și 60% branch.
- Țintele de latență sunt în [capacity.md](capacity.md).

## Invariante

Reguli care trebuie să fie adevărate mereu, protejate de server și de baza de date.

| Cod | Regulă |
|---|---|
| I1 | O sarcină își schimbă starea doar prin tranzițiile permise |
| I2 | O editare bazată pe o versiune veche este respinsă, nu suprascrie modificarea mai nouă |
| I3 | Responsabilul este membru al proiectului, iar o sarcină pornită are mereu responsabil |
| I4 | Proiectul are mereu cel puțin un manager |
| I5 | Un membru cu sarcini neterminate nu poate fi scos |
| I6 | Modificarea și evenimentul din istoric se salvează împreună sau deloc |
| I7 | Evenimentele live ajung doar la membrii actuali ai proiectului |

I1, I2, I3, I4, I5 și I7 sunt implementate și testate; I6 este implementată pentru proiecte, membri, panouri, sarcini și tranziții STA, fără test dedicat de rollback.

## Stările unei sarcini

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

| Din | În | Cine | Condiție |
|---|---|---|---|
| TODO | IN_PROGRESS | responsabil / manager | are responsabil |
| IN_PROGRESS | TODO | responsabil / manager | – |
| IN_PROGRESS | BLOCKED | responsabil / manager | motiv obligatoriu |
| BLOCKED | IN_PROGRESS | responsabil / manager | – |
| IN_PROGRESS | IN_REVIEW | responsabil / manager | – |
| IN_REVIEW | IN_PROGRESS | manager | motiv obligatoriu |
| IN_REVIEW | DONE | manager | – |
| DONE | IN_PROGRESS | manager | motiv obligatoriu |

Orice altă tranziție este respinsă.

## Fluxuri și criterii de acceptare

### U1. Managerul pregătește un proiect

1. Se autentifică și creează un proiect.
2. Adaugă membri după email.
3. Creează un panou.

Acceptat când:
- creatorul este automat manager;
- persoana adăugată vede proiectul, iar un nemembru primește 404;
- un `MEMBER` care încearcă să adauge pe altcineva primește 403;
- panoul nou are cele 5 coloane.

### U2. O sarcină merge de la TODO la DONE, cu o respingere

1. Managerul creează sarcina și o asignează.
2. Responsabilul o pornește și o trimite la verificare.
3. Managerul o respinge, cu un motiv.
4. Responsabilul o corectează și o retrimite, iar managerul o aprobă.

Acceptat când:
- fiecare trecere apare în istoric, cu autor și oră;
- responsabilul fără rol de manager nu își poate aproba singur sarcina (403);
- trecerea directă TODO → DONE este respinsă (422);
- respingerea fără motiv nu este acceptată.

### U3. Doi utilizatori editează aceeași sarcină

1. Ana și Dan deschid aceeași sarcină.
2. Ana salvează prima.
3. Dan salvează și află că sarcina s-a schimbat între timp.
4. Dan vede versiunea nouă și decide ce păstrează.

Acceptat când:
- modificarea Anei nu se pierde;
- Dan primește 409 împreună cu sarcina actuală, iar textul scris de el rămâne pe ecran;
- în istoric apare doar modificarea reușită.

### U4. Un membru scos pierde accesul

1. Dan are proiectul deschis.
2. Managerul îl scoate din proiect.

Acceptat când:
- următoarea cerere a lui Dan primește 404;
- conexiunea lui live se închide și nu mai primește evenimente;
- dacă Dan avea sarcini neterminate, scoaterea este refuzată până la reasignare.

## În afara proiectului

Parole și conturi proprii, atașamente, aplicație mobilă, notificări pe email. Notificările în aplicație sunt extensia opțională și se fac doar dacă restul este gata.
