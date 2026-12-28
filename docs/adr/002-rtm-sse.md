# ADR 002: Server-Sent Events pentru timp real (RTM)

## Ce este RTM

RTM (Real-Time Collaboration, „colaborare în timp real”) este pachetul care cere ca mai mulți utilizatori să vadă modificările celorlalți imediat, fără să reîncarce pagina. Nu este o bibliotecă de instalat, ci o cerință din specificație pe care o implementăm noi.

**SSE** (Server-Sent Events) este tehnologia aleasă pentru asta: browserul deschide o conexiune HTTP care rămâne deschisă, iar serverul trimite prin ea mesaje când se întâmplă ceva.

**La ce îl folosim noi:**
- când cineva creează, modifică, mută sau șterge o sarcină, ceilalți membri ai proiectului primesc schimbarea; la fel pentru comentarii, panouri și membri;
- evenimentele ajung doar la membrii proiectului, iar cine este scos pierde conexiunea;
- `version` îi permite clientului să ignore datele mai vechi decât cele pe care le are.

Codul este în `back-end/config/events.js` și `back-end/routes/event.js`. Dovezile și pașii de demonstrație sunt în [RTM.md](../packages/RTM.md).

## Problema

Când cineva modifică o sarcină, ceilalți membri trebuie să vadă schimbarea în mai puțin de 1 secundă, fără refresh. Trebuie tratate reconectarea, datele învechite și accesul: evenimentele ajung doar la membri.

## Alternative

| Variantă | Avantaje | Dezavantaje |
|---|---|---|
| Polling (cerere la fiecare secundă) | cel mai simplu | 20 de clienți înseamnă 20 de cereri pe secundă chiar dacă nu se schimbă nimic; întârzierea depinde de interval |
| WebSocket | comunicare în ambele sensuri | protocol separat; autentificarea și reconectarea se scriu de mână sau cu o bibliotecă |
| SSE | HTTP obișnuit, cookie trimis automat, reconectare inclusă în browser | doar dinspre server spre client; circa 6 conexiuni per browser pe HTTP/1.1 |

## Alegerea

SSE. Avem nevoie doar de sensul server → client, pentru că modificările se trimit prin API, unde există deja verificarea rolurilor și validarea.

Cum va funcționa:
1. Clientul deschide `GET /projects/:projectId/events`, iar serverul verifică apartenența la proiect.
2. După ce o modificare este salvată, serverul o trimite membrilor conectați.
3. La conectare și reconectare, clientul deschide fluxul, păstrează evenimentele primite, recitește panoul, apoi le aplică.
4. Clientul ignoră o sarcină cu `version` mai mică sau egală cu cea pe care o are.
5. Când un membru este scos sau se deloghează, serverul îi închide conexiunile.

Am ales recitirea panoului în locul retrimiterii evenimentelor pierdute (`Last-Event-ID`): este mai simplă, iar clientul ajunge sigur la starea din baza de date.

## Experiment planificat

20 de clienți conectați la același proiect:
- se măsoară timpul de la salvare până la primire (p50, p95), cu ținta p95 sub 1 secundă;
- se întrerup și se refac conexiunile, apoi se compară starea finală la toți;
- se verifică faptul că un nemembru și un membru scos nu primesc nimic.

## Limite

- Lista conexiunilor stă în memoria unui singur proces. Mai multe instanțe ar avea nevoie de un canal comun, de exemplu Redis.
- Recitirea panoului costă mai mult decât retrimiterea evenimentelor, dacă mulți clienți se reconectează odată.
