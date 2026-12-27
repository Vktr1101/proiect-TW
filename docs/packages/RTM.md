# Pachetul RTM: colaborare în timp real

Dovezile, scenariile de verificare și pașii de demonstrație pentru pachetul **RTM** (Server-Sent Events). Decizia și alternativele sunt în [ADR 002](../adr/002-rtm-sse.md).

**Stare:** back-end și teste de autorizare/revocare gata (M2, pasul 4); interfața și măsurătorile cu 20 de clienți se fac la M3.

## 1. Ce cere pachetul

Din [01-architectural-challenges.md](../../specs/01-architectural-challenges.md) și [tema2-collaborative-workspace.md](../../specs/tema2-collaborative-workspace.md):

- mai mulți clienți observă modificările fără refresh manual;
- starea învechită este controlată (`version` mai mică sau egală este ignorată);
- evenimentele ajung doar la membrii autorizați ai proiectului (invarianta **I7**);
- 20 de clienți conectați simultan, propagare sub 1 secundă în mediu local, reconectare și verificare de autorizare.

## 2. Soluția aleasă

```mermaid
sequenceDiagram
    participant C1 as Client 1 (editor)
    participant API as Express API + config/events.js
    participant DB as MySQL
    participant C2 as Client 2..20 (SSE)
    C2->>API: GET /api/projects/:projectId/events (cookie JWT)
    API->>DB: verifică apartenența la proiect
    C1->>API: PATCH /api/tasks/:taskId/update (cu version)
    API->>DB: tranzacție (update + activity_events)
    DB-->>API: commit reușit
    API-->>C2: eveniment SSE după commit
    API-->>C1: 200 OK (sarcina actualizată)
```

| Componentă | Rol | Stare |
|---|---|---|
| `back-end/config/events.js` | registru în memorie al conexiunilor SSE per proiect și utilizator | făcut |
| `back-end/routes/event.js` | `GET /api/projects/:projectId/events` cu `requireAuth` și `requireMember` | făcut |
| Emitere după commit | panouri, sarcini, tranziții STA, comentarii, membri | făcut |
| Închidere conexiuni | la scoaterea membrului, ștergerea proiectului și logout | făcut |
| Reconciliere client | la (re)conectare: deschide fluxul, păstrează evenimentele primite, recitește panoul, apoi le aplică; ignoră `version <=` versiunea curentă | de făcut (M3) |

### Reguli de autorizare a fluxului

| Caz | Comportament așteptat |
|---|---|
| Neautentificat | `401 UNAUTHENTICATED` |
| Autentificat, dar nemembru sau proiect inexistent | `404 PROJECT_NOT_FOUND` |
| Membru activ | conexiune SSE deschisă (`text/event-stream`), primește evenimentele proiectului |
| Membru scos cât timp are conexiunea deschisă | serverul închide conexiunea; nu mai primește niciun eveniment; la reconectare primește `404` |
| Proiect șters | serverul închide toate conexiunile pentru acel proiect |
| Logout | serverul închide conexiunile SSE ale utilizatorului delogat |

## 3. Plan de verificare

| Verificare | Cum o rulăm | Criteriu de acceptare | Stare |
|---|---|---|---|
| Acces nemembru și neautentificat | teste integrare Vitest (`tests/event.test.js`) | `404`, respectiv `401`; 0 evenimente primite | făcut |
| Scoatere membru în timpul conexiunii | test integrare Vitest (`tests/event.test.js`) | flux închis imediat; 0 evenimente după scoatere | făcut |
| Propagare către 20 de clienți | `node load/rtm-clients.js` | toți cei 20 primesc modificarea; p95 sub 1 s local | de făcut (M3) |
| Reconectare după întrerupere | `node load/rtm-clients.js` | după reconectare, starea finală este identică la toți clienții | de făcut (M3) |
| Flux end-to-end în 2 browsere | `npx playwright test` | sarcina mutată în browserul 1 apare în browserul 2 fără refresh | de făcut (M3) |

## 4. Rezultate măsurate

*De completat după implementare și rularea `node load/rtm-clients.js`.*

| Măsură | Țintă | Rezultat |
|---|---:|---:|
| Clienți conectați simultan | 20 | de măsurat |
| Propagare, p50 | – | de măsurat |
| Propagare, p95 | sub 1.000 ms | de măsurat |
| Evenimente primite de nemembru / membru scos | 0 | de verificat |
| Consistența stării finale după reconectare | identică | de verificat |

Mediul de test (procesor, RAM, Node, MySQL în Docker): de completat în [capacity.md](../capacity.md).

## 5. Pași de demonstrație

*De validat la finalul M3.*

1. Deschide două ferestre de browser (două conturi membre în același proiect demo) pe același panou.
2. Mută o sarcină sau adaugă un comentariu în fereastra 1 și arată apariția fără refresh în fereastra 2.
3. Scoate utilizatorul din fereastra 2 ca manager și arată că pierde accesul și nu mai primește actualizări (fluxul **U4** din [requirements.md](../requirements.md)).
4. Rulează `node load/rtm-clients.js` în terminal și arată p50, p95 și starea finală pentru cei 20 de clienți.

## 6. Limite cunoscute

- Conexiunile SSE stau în memoria unui singur proces Node; mai multe instanțe ar avea nevoie de un canal comun (de exemplu Redis).
- Pe HTTP/1.1, browserul limitează conexiunile simultane per origine (aproximativ 6).
- Recitirea panoului la reconectare este mai simplă decât retrimiterea prin `Last-Event-ID`, dar generează trafic suplimentar dacă se reconectează simultan mulți clienți.
- Un token JWT copiat rămâne valabil până expiră chiar dacă utilizatorul s-a delogat (vezi [architecture.md](../architecture.md)).
