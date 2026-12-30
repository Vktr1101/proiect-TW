# Pachetele folosite

Ce face fiecare pachet, în general și în proiectul nostru. Versiunile sunt cele instalate la 31 decembrie 2026.

Un pachet este cod scris de alții, descărcat cu `npm install` în `node_modules`. Lista stă în `package.json`, iar versiunile exacte în `package-lock.json`. Ambele fișiere se pun în git, `node_modules` nu.

- **Dependențe** (`dependencies`): aplicația are nevoie de ele ca să ruleze.
- **Dependențe de dezvoltare** (`devDependencies`): ne ajută doar pe noi, la teste, verificări și build.

## Back-end

### Server și bază de date

| Pachet | În general | La noi |
|---|---|---|
| `express` 5.3.0 | cadru pentru servere web: primește cereri și trimite răspunsuri | baza întregului API: rutele din `routes/` și pornirea din `server.js` |
| `sequelize` 6.37.8 | ORM: lucrezi cu tabelele prin obiecte JavaScript, nu prin SQL scris de mână | cele 8 modele, relațiile dintre ele, tranzacțiile și blocarea proiectului |
| `mysql2` 3.27.0 | driverul care vorbește efectiv cu MySQL | folosit de Sequelize; direct doar în `tests/globalSetup.js`, ca să creeze baza de test |
| `dotenv` 18.0.10 | citește variabilele din fișierul `.env` | portul, datele bazei, cheile Google și secretele |
| `cors` 2.8.6 | spune browserului ce alte adrese au voie să apeleze serverul | lasă front-end-ul de pe `ORIGIN_SITE` să trimită cereri cu cookie-uri |
| `zod` 4.6.7 | descrie cum trebuie să arate datele și le verifică | validează tot ce primim: body, filtre, date, id-uri; respinge emoji-urile |

### Autentificare

| Pachet | În general | La noi |
|---|---|---|
| `passport` 0.7.0 | cadru pentru autentificare, cu câte o „strategie” pentru fiecare metodă | pornește și încheie login-ul, în `routes/auth.js` |
| `passport-google-oauth20` 2.0.0 | strategia Passport pentru conturi Google | singura metodă de login; configurată în `config/auth.js` |
| `express-session` 1.19.0 | ține date despre vizitator între cereri | doar pe durata login-ului cu Google, cel mult 10 minute, pentru verificarea `state` |
| `jsonwebtoken` 9.0.3 | creează și verifică token-uri semnate (JWT) | token-ul care te ține logat 24 de ore; testele îl folosesc ca să se autentifice |
| `cookie-parser` 1.4.7 | citește cookie-urile dintr-o cerere | scoate cookie-ul `token`, verificat apoi de `requireAuth` |

### Securitate

| Pachet | În general | La noi |
|---|---|---|
| `helmet` 9.0.0 | adaugă headere HTTP care protejează de atacuri frecvente | activat pentru toate răspunsurile, în `server.js` |
| `express-rate-limit` 8.7.6 | limitează câte cereri poate trimite un client | limitele pentru API și pentru login, în `config/rateLimit.js` |

### Teste (dezvoltare)

| Pachet | În general | La noi |
|---|---|---|
| `vitest` 5.1.2 | rulează teste automate | toate testele din `back-end/tests/`; vezi [testing.md](testing.md) |
| `@vitest/coverage-v8` 5.1.2 | măsoară cât din cod execută testele | raportul creat cu `--coverage` |
| `supertest` 7.3.2 | trimite cereri HTTP către o aplicație Express, din teste | funcția `as(...)` din `tests/helpers.js` |

## Front-end

### Interfață

| Pachet | În general | La noi |
|---|---|---|
| `react` 19.3.1 | construiește interfețe din componente | toate paginile și componentele din `src/` |
| `react-dom` 19.3.1 | afișează componentele React în browser | pornirea aplicației, în `main.jsx` |
| `react-router-dom` 7.18.8 | schimbă paginile fără reîncărcarea site-ului | rutele din `App.jsx`, linkurile dintre pagini și valorile din adresă, de exemplu `?task=` |

### Dezvoltare

| Pachet | În general | La noi |
|---|---|---|
| `vite` 8.4.6 | server de dezvoltare rapid și build pentru producție | `npm run dev` și `npm run build` |
| `@vitejs/plugin-react` 6.4.0 | leagă React de Vite | înțelege JSX și actualizează pagina când salvezi un fișier |
| `eslint` 10.17.0 | găsește greșeli în cod fără să îl ruleze | `npm run lint` |
| `@eslint/js` 10.0.1 | regulile de bază pentru ESLint | activate în `eslint.config.js` |
| `eslint-plugin-react-hooks` 7.1.1 | verifică folosirea corectă a hook-urilor React | prinde greșeli la `useEffect` și `useState` |
| `eslint-plugin-react-refresh` 0.5.8 | verifică dacă o componentă se poate actualiza fără reîncărcarea paginii | avertismente la `npm run lint` |
| `@playwright/test` 1.66.1 | deschide singur un browser și folosește aplicația ca un om | testele end-to-end, `npx playwright test` |
| `globals` 17.15.1 | lista variabilelor existente în browser | îi spune lui ESLint că `fetch` sau `window` există |
| `@types/react` 19.3.4, `@types/react-dom` 19.3.0 | descrieri de tipuri pentru React | doar autocompletare în VS Code; nu folosim TypeScript |

## Folosite, dar neinstalate în proiect

| Unealtă | La ce folosește |
|---|---|
| `nodemon` | repornește serverul când salvezi un fișier; `npx nodemon server.js` îl descarcă la nevoie |
| MySQL | baza de date, pornită separat, de exemplu în Docker |
| Yaak | testarea manuală a rutelor |
| Chromium pentru Playwright | browserul folosit de testele end-to-end; se descarcă o dată, cu `npx playwright install chromium` |
| k6 | testul de încărcare; se adaugă la M3 |

## De știut

- Pentru SSE și pentru Nager.Date nu folosim pachete: Node și browserul au deja tot ce trebuie (`fetch`, `EventSource`).
- **Nu rula `npm audit fix --force`** în `back-end/`: ar instala Sequelize 3, o versiune foarte veche, care ar strica modelele.
- Specificația permite pachete în plus doar dacă sunt motivate. Când adăugăm unul, îl trecem și aici.
