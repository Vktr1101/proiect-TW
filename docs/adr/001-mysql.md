# ADR 001: MySQL ca bază de date

**Stare:** acceptat de echipă; de confirmat cu profesorul, pentru că specificația cere SQLite sau alt SGBD „justificat/aprobat”.

## Problema

Tema cere 20 de clienți conectați și editări simultane ale aceleiași sarcini. Baza trebuie să suporte scrieri concurente și să protejeze regulile prin constrângeri și tranzacții.

## Alternative

| Variantă | Avantaje | Dezavantaje |
|---|---|---|
| SQLite | fără server, instalare foarte simplă | o singură scriere la un moment dat pentru toată baza; nu are `SELECT ... FOR UPDATE` |
| MySQL | blocare la nivel de rând, tranzacții, constrângeri; echipa îl cunoaște | trebuie instalat și configurat un server |
| PostgreSQL | aceleași avantaje ca MySQL | trebuie învățat; niciun câștig clar pentru proiect |

## Alegerea

MySQL, prin Sequelize. Blocăm doar rândul proiectului modificat, deci două proiecte diferite nu se așteaptă unul pe altul.

## Verificare

Testul „doi manageri care se scot reciproc în același timp” trimite două cereri simultane: reușește una singură, iar proiectul rămâne cu un manager. Trece pe MySQL.

## Limite

- Proiectul nu pornește fără un server MySQL.
- Configurarea folosește `utf8`, care nu acceptă emoji-uri; serverul le respinge cu 400.
- Conexiunea folosește `allowPublicKeyRetrieval`, potrivit doar pentru o bază locală.
