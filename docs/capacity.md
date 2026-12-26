# Capacitate și încărcare

La M1, documentul conține modelul de sarcină și planul testului. Rezultatele se completează la M3.

## Modelul de sarcină

Cerut de temă: 20 de clienți conectați, două editări simultane ale aceleiași sarcini și propagare sub 1 secundă. Restul valorilor sunt alegerile noastre.

| Date | Cantitate |
|---|---:|
| Utilizatori | 25 |
| Proiecte | 3 |
| Sarcini | 1.000 |
| Comentarii | 3.000 |

Datele se creează cu `node seed.js`. Un proiect îi conține pe toți cei 25 de utilizatori demo.

Presupunem că un utilizator activ face o cerere la 3 secunde:

| Utilizatori simultani | Cereri pe secundă | Din care scrieri |
|---:|---:|---:|
| 10 | aproximativ 3,3 | 0,7 |
| 20 (ținta) | aproximativ 6,7 | 1,3 |
| 40 | aproximativ 13,3 | 2,7 |

La 20 de utilizatori în același proiect, fiecare scriere ajunge la 20 de clienți, deci circa 27 de evenimente live pe secundă.

| Operație | Pondere |
|---|---:|
| Deschide un panou | 40% |
| Listă de sarcini filtrată | 25% |
| Detaliile unei sarcini | 15% |
| Editează o sarcină | 10% |
| Schimbă starea | 6% |
| Adaugă un comentariu | 4% |

## Obiective, la 20 de utilizatori

| Măsură | Țintă |
|---|---|
| Citire, p95 | sub 300 ms |
| Scriere, p95 | sub 500 ms |
| Erori neașteptate | sub 1% |
| Propagarea unui eveniment, p95 | sub 1 s |

Răspunsurile 409 la editări simultane sunt comportamentul corect și se numără separat de erori.

## Cum testăm

1. k6 rulează trei niveluri, cu 10, 20 și 40 de utilizatori, și raportează throughput, p50, p95 și erorile.
2. Un script Node ține deschiși 20 de clienți SSE și măsoară propagarea și reconectarea.
3. În timpul testului se notează procesorul și memoria pentru Node și MySQL.
4. Ruta `/reset` este comentată în timpul testelor.

## Unde ne așteptăm la blocaje

- **Deschiderea unui panou:** citește sute de sarcini odată și este cea mai frecventă operație.
- **Căutarea după text:** `LIKE '%text%'` nu poate folosi un index.
- **Conexiunile la MySQL:** Sequelize deschide implicit cel mult 5, deci cererile pot aștepta la rând.

## Mediul și rezultatele

De completat la M3: procesor, memorie, versiunile Node și MySQL, rezultatele, capacitatea estimată și blocajul găsit.
