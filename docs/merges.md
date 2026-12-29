# Merge-urile din M3

Ce a adus fiecare ramură în `main` și de ce am unit-o. Ramurile și ordinea lor sunt planificate în [plan-M3.md](../specs/plan-M3.md).

**Ce înseamnă un merge:** fiecare parte se lucrează pe o ramură separată, ca `main` să rămână mereu funcțional. Când partea este gata și verificată, merge-ul aduce commit-urile ei în `main`, iar ramurile următoare pornesc de acolo.

## Pe scurt

| # | Data | Ramura | Merge | Ce aduce |
|---|---|---|---|---|
| 1 | 29.12.2026 | `m3-baza` | `fcabb96` | baza interfeței: login, rute, bara de sus, stiluri |
| 2 | 29.12.2026 | `m3-e2e-pregatire` | `3389800` | testele end-to-end cu Playwright |

## Etapa 0: pregătire

Ambele merge-uri au mesajul „Merge etapa 0”. Ordinea a contat: `m3-e2e-pregatire` a pornit din `m3-baza`, pentru că testele verifică paginile făcute acolo. Nu au fost conflicte, iar back-end-ul nu s-a schimbat.

### 1. `m3-baza`

**Commit-uri:** `7479a45` Baza interfetei pentru M3, `f35f40f` Prototip pagina de profil

**Ce făcea ramura**
- `lib/api.js`: un singur loc prin care trec toate cererile către server, cu erori în același format;
- utilizatorul logat, citit o singură dată, și paginile protejate, care trimit la `/login`;
- bara de sus, cu proiectele, profilul și deconectarea;
- pagina de profil, prima după login;
- toate rutele din plan, cu pagini goale pentru proiecte, sarcini și panou;
- culorile, butoanele, câmpurile și mesajele de eroare comune.

**De ce i-am dat merge**
- Toate paginile următoare se bazează pe ea. Fără ea în `main`, nu puteam lucra în paralel la panou și la proiecte.
- Rutele există deja toate, deci nu mai modificăm amândoi `App.jsx`.
- Condiția din plan era îndeplinită: după login ajungi la profil, iar fără login orice pagină trimite la `/login`.

**Cum am verificat:** `npm run lint`, `npm run build` și încercarea paginilor în browser, pe calculator și pe ecran de telefon, cu un cookie semnat în locul login-ului real cu Google.

### 2. `m3-e2e-pregatire`

**Commit-uri:** `3c2c845` Testare end-to-end pregatita

**Ce făcea ramura**
- a instalat și configurat Playwright, care folosește aplicația într-un browser, ca un om;
- pornește singură back-end-ul pe `tw_db_test` și interfața, pe porturi separate de cele obișnuite;
- face login în teste cu un cookie semnat, fără Google și fără o rută ascunsă;
- are primele 4 teste: butonul Google, paginile protejate, două conturi în două browsere, deconectarea.

**De ce i-am dat merge**
- De acum, oricare dintre noi poate verifica aplicația întreagă cu o singură comandă.
- Testele prind din timp o pagină nouă care ar strica login-ul sau accesul.
- La final avem nevoie de un test cu două browsere, pentru pachetul RTM. Pregătirea lui este gata.

**Cum am verificat:** pe `main`, după ambele merge-uri, `npm run lint` nu dă erori și `npx playwright test` trece, 4 din 4 teste. Mai rămâne rularea pe al doilea calculator.

## Cum adăugăm un merge nou

Adaugă un rând în tabelul de sus și o secțiune în etapa potrivită:

```md
### <număr>. `<ramura>`

**Commit-uri:** `<hash>` <mesaj>

**Ce făcea ramura**
- ...

**De ce i-am dat merge**
- ce condiție „gata când” din plan este îndeplinită
- ce parte a proiectului avea nevoie de ea

**Cum am verificat:** comenzile rulate și rezultatul lor.
```

Hash-urile se văd cu `git log --oneline --graph`.
