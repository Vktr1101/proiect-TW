> An universitar / Academic year: **2026–2027**  
> Disciplina / Course: **Tehnologii Web / Web Technologies**  
> Statut / Status: **Draft v2.0 — pentru revizuire / for review**

---

# Spațiu colaborativ de proiect — RO

**Pachete obligatorii:** `RTM` \+ `STA`  
**Fișă comună:** [`00-general-specifications.md`](http://00-general-specifications.md)  
**Definiții pachete:** [`01-architectural-challenges.md`](http://01-architectural-challenges.md)

## 1\. Obiectiv

Echipele gestionează proiecte, sarcini și comentarii într-un panou comun.

## 2\. Funcționalitate minimă

Membri și roluri, panouri, sarcini, asignări, comentarii, date-limită, coloane și istoricul schimbărilor.

## 3\. Invariante și reguli critice

O tranziție invalidă este respinsă; o actualizare bazată pe versiune veche nu suprascrie în tăcere o modificare mai recentă; evenimentele ajung doar la membrii autorizați.

## 4\. Scenariu de volum și sarcină

20 clienți conectați, două editări concurente ale aceleiași sarcini; obiectiv de propagare \< 1 s în mediu local de test.

## 5\. Verificări obligatorii ale pachetelor

RTM: măsurare propagare/reconectare; STA: cel puțin patru stări și teste de tranziție permise/interzise.

## 6\. Criterii comune de acceptare

- Un student din rolul obișnuit poate efectua fluxurile proprii, dar nu poate exercita operațiile rolului privilegiat.  
- Există teste automate pentru fluxurile critice, permisiuni, intrări invalide și invariante.  
- Cele două pachete sunt implementate, demonstrate și însoțite de rezultate reproductibile; simpla descriere nu este suficientă.  
- Raportul de coverage, testul comun de încărcare și estimarea capacității sunt predate, conform specificației generale.  
- Se livrează seed-uri sintetice, scripturi de test, ADR pentru fiecare pachet și instrucțiuni de demonstrație.

## 7\. Livrare pe etape

**M1:** cazuri de utilizare, actori, reguli, schemă, API, profil de sarcină, plan de teste și alternative pentru pachete.  
**M2:** API, persistență, reguli critice și testele inițiale; primul scenariu de pachet demonstrabil.  
**M3:** SPA integrată, testele complete, ambele pachete validate, rapoarte de acoperire și performanță, ADR și demonstrație.

## 8\. Extensie opțională

Notificări sau activitate live cu filtrare pe proiect.

**Atenție:** extensia nu înlocuiește cerințele obligatorii și nu implică servicii plătite.

---

# Collaborative Project Workspace — EN

**Mandatory packages:** `RTM` \+ `STA`  
**Common specification:** [`00-general-specifications.md`](http://00-general-specifications.md)  
**Package definitions:** [`01-architectural-challenges.md`](http://01-architectural-challenges.md)

## 1\. Objective

Teams manage projects, tasks, and comments in a shared workspace.

## 2\. Minimum functionality

Members and roles, boards, tasks, assignments, comments, due dates, columns, and change history.

## 3\. Critical invariants and rules

Invalid transitions are rejected; stale updates never silently overwrite more recent changes; events are delivered only to authorized members.

## 4\. Data and workload scenario

20 connected clients, two concurrent edits to the same task; target update propagation \< 1 s in a local test environment.

## 5\. Mandatory package verification

RTM: propagation/reconnection measurements; STA: at least four states and allowed/forbidden transition tests.

## 6\. Common acceptance criteria

- Ordinary users can complete their allowed workflows, but cannot perform privileged operations.  
- Automated tests cover critical workflows, permissions, invalid inputs, and invariants.  
- Both packages are implemented and backed by reproducible evidence; a description alone is insufficient.  
- Coverage report, common load test, and capacity estimate are delivered under the general specification.  
- Synthetic seed data, test scripts, an ADR per package, and demonstration instructions are provided.

## 7\. Milestone deliverables

**M1:** use cases, actors, rules, schema, API, workload profile, test plan, and package alternatives.  
**M2:** API, persistence, critical rules, and initial tests; first demonstrable package scenario.  
**M3:** integrated SPA, completed tests, both packages verified, coverage/performance reports, ADRs, and demonstration.

## 8\. Optional extension

Notifications or project-scoped live activity.

**Note:** extensions never replace mandatory requirements and must not require paid services.