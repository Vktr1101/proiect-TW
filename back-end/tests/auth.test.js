import crypto from 'node:crypto';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import passport from 'passport';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const SITE = 'http://localhost:5173';
const LOGIN_ERROR = `${SITE}/login?error=google`;
const GOOGLE_TIMEOUT = 5000;

const anaProfile = { sub: 'google-ana', name: 'Ana Pop', email: 'ana@test.ro', email_verified: true };

let app, User, helpers, googleServer, google;

// Un server local care raspunde in locul lui Google
const startFakeGoogle = async () => {
    googleServer = http.createServer((req, res) => {
        const sendJson = (status, body) => {
            res.writeHead(status, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(body));
        };
        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
            google.calls += 1;
            if (google.silent) {
                return; // nu raspunde niciodata
            }
            if (req.url.startsWith('/token')) {
                google.tokenRequest = new URLSearchParams(body);
                return sendJson(google.tokenStatus, google.tokenStatus === 200
                    ? { access_token: 'token-google', token_type: 'Bearer' }
                    : { error: 'invalid_grant' });
            }
            return sendJson(200, google.profile);
        });
    });
    await new Promise((resolve) => googleServer.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${googleServer.address().port}`;
};

beforeAll(async () => {
    // Cheile se citesc la pornirea serverului, deci le punem inainte de import
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client-test');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret-test');
    vi.stubEnv('ORIGIN_SITE', SITE);
    app = (await import('../server.js')).default;
    ({ User } = await import('../models/index.js'));
    helpers = await import('./helpers.js');

    const url = await startFakeGoogle();
    const strategy = passport._strategy('google');
    strategy._oauth2._accessTokenUrl = `${url}/token`;
    strategy._userProfileURL = `${url}/profile`;
});

afterAll(async () => {
    googleServer.closeAllConnections();
    await new Promise((resolve) => googleServer.close(resolve));
    vi.unstubAllEnvs();
});

beforeEach(async () => {
    google = { calls: 0, silent: false, tokenStatus: 200, tokenRequest: null, profile: { ...anaProfile } };
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await helpers.resetDb();
});

afterEach(() => {
    vi.restoreAllMocks();
});

// Pasul 1 al login-ului; browser pastreaza cookie-urile intre cereri, ca un browser real
const startLogin = async () => {
    const browser = request.agent(app);
    const res = await browser.get('/api/auth/google');
    expect(res.status).toBe(302);
    return { browser, params: new URL(res.headers.location).searchParams, location: res.headers.location };
};

const login = async () => {
    const { browser, params } = await startLogin();
    const res = await browser.get('/api/auth/google/callback').query({ code: 'cod', state: params.get('state') });
    return { browser, res };
};

const loginCookie = (res) => res.headers['set-cookie']?.find((cookie) => cookie.startsWith('token='));

const expectFailedLogin = async (res) => {
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(LOGIN_ERROR);
    expect(loginCookie(res)).toBeUndefined();
    expect(await User.count()).toBe(0);
};

// Asteptarea de 5 secunde devine de 100 ms; erorile aparute in cronometru se aduna in lista intoarsa
const shortenGoogleTimeout = () => {
    const realSetTimeout = globalThis.setTimeout;
    const errors = [];
    vi.spyOn(globalThis, 'setTimeout').mockImplementation((fn, ms, ...args) => {
        if (ms !== GOOGLE_TIMEOUT) {
            return realSetTimeout(fn, ms, ...args);
        }
        return realSetTimeout(() => {
            try {
                fn(...args);
            } catch (err) {
                errors.push(err);
            }
        }, 100);
    });
    return errors;
};

describe('login cu Google', () => {
    it('pasul 1 trimite la Google cu state si PKCE', async () => {
        const { location, params } = await startLogin();
        expect(location.startsWith('https://accounts.google.com/')).toBe(true);
        expect(params.get('client_id')).toBe('client-test');
        expect(params.get('scope')).toBe('openid email profile');
        expect(params.get('state')).toBeTruthy();
        expect(params.get('code_challenge_method')).toBe('S256');
    });

    it('un login reusit creeaza contul si pune un cookie care merge', async () => {
        const { browser, params } = await startLogin();
        const res = await browser.get('/api/auth/google/callback')
            .query({ code: 'cod', state: params.get('state') });

        expect(res.status).toBe(302);
        expect(res.headers.location).toBe(SITE);
        expect(loginCookie(res)).toContain('HttpOnly');
        expect(loginCookie(res)).toContain('SameSite=Lax');

        // Codul secret trimis la final corespunde cu cel anuntat la pasul 1 (PKCE)
        const verifier = google.tokenRequest.get('code_verifier');
        expect(crypto.createHash('sha256').update(verifier).digest('base64url')).toBe(params.get('code_challenge'));

        const me = await browser.get('/api/auth/me');
        expect(me.status).toBe(200);
        expect(me.body).toEqual({ id: expect.any(Number), email: 'ana@test.ro', name: 'Ana Pop' });
    });

    it('al doilea login foloseste acelasi cont, chiar daca emailul de la Google s-a schimbat', async () => {
        const first = await login();
        const { id } = (await first.browser.get('/api/auth/me')).body;

        google.profile.email = 'ana.noua@test.ro';
        const second = await login();
        expect((await second.browser.get('/api/auth/me')).body.id).toBe(id);
        expect(await User.count()).toBe(1);
    });

    it.each([
        ['emoji-urile dispar din nume', 'Ana 😀 Pop🎉', 'Ana  Pop'],
        ['diacriticele raman', 'Ștefan Țăran', 'Ștefan Țăran'],
        ['un nume doar din emoji devine emailul', '😀', 'ana@test.ro'],
        ['un nume lipsa devine emailul', undefined, 'ana@test.ro'],
        ['un nume prea lung se taie la 100 de caractere', 'a'.repeat(150), 'a'.repeat(100)]
    ])('%s', async (_, name, expected) => {
        google.profile.name = name;
        const { res } = await login();
        expect(res.headers.location).toBe(SITE);
        expect((await User.findOne()).name).toBe(expected);
    });

    it.each([
        ['neverificat', { email_verified: false }],
        ['fara informatia de verificare', { email_verified: undefined }],
        ['lipsa', { email: undefined }]
    ])('email %s: login refuzat, fara cont creat', async (_, changes) => {
        Object.assign(google.profile, changes);
        const { res } = await login();
        await expectFailedLogin(res);
    });

    it('state gresit: login refuzat, fara sa intrebam Google', async () => {
        const { browser } = await startLogin();
        const res = await browser.get('/api/auth/google/callback').query({ code: 'cod', state: 'gresit' });
        await expectFailedLogin(res);
        expect(google.calls).toBe(0);
    });

    it('state corect, dar din alt browser: login refuzat', async () => {
        const { params } = await startLogin();
        const res = await request(app).get('/api/auth/google/callback')
            .query({ code: 'cod', state: params.get('state') });
        await expectFailedLogin(res);
        expect(google.calls).toBe(0);
    });

    it.each(['access_denied', 'server_error'])('Google intoarce %s: inapoi la pagina de login', async (error) => {
        const res = await request(app).get('/api/auth/google/callback').query({ error });
        await expectFailedLogin(res);
    });

    it('Google respinge codul: inapoi la pagina de login', async () => {
        google.tokenStatus = 400;
        const { res } = await login();
        await expectFailedLogin(res);
    });

    it('Google nu raspunde: renuntam dupa timpul stabilit', async () => {
        shortenGoogleTimeout();
        google.silent = true;
        const { res } = await login();
        await expectFailedLogin(res);
        expect(google.calls).toBe(1);
    });

    it('callback deschis fara code: porneste login-ul si nu opreste serverul', async () => {
        const timerErrors = shortenGoogleTimeout();
        const res = await request(app).get('/api/auth/google/callback');
        expect(res.status).toBe(302);
        expect(res.headers.location.startsWith('https://accounts.google.com/')).toBe(true);

        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(timerErrors).toEqual([]);
    });
});

describe('sesiunea', () => {
    const me = (token) => request(app).get('/api/auth/me').set('Cookie', `token=${token}`);
    const sign = (payload, secret = process.env.JWT_SECRET, options = { expiresIn: 60 }) =>
        jwt.sign(payload, secret, options);

    it('un token valid este acceptat, cele expirate sau falsificate primesc 401', async () => {
        const ana = await helpers.createUser('Ana');
        const payload = { id: ana.id };
        expect((await me(sign(payload))).status).toBe(200);

        const invalid = {
            expirat: sign(payload, process.env.JWT_SECRET, { expiresIn: -10 }),
            'semnat cu alt secret': sign(payload, 'alt-secret'),
            nesemnat: sign(payload, '', { algorithm: 'none' }),
            'fara sens': 'abc'
        };
        for (const [name, token] of Object.entries(invalid)) {
            const res = await me(token);
            expect(res.status, name).toBe(401);
            expect(res.body.error.code, name).toBe('UNAUTHENTICATED');
        }
    });

    it('token-ul unui utilizator sters primeste 401', async () => {
        const ana = await helpers.createUser('Ana');
        const token = sign({ id: ana.id });
        await ana.destroy();
        expect((await me(token)).status).toBe(401);
    });

    it('logout sterge cookie-ul, iar browserul nu mai este logat', async () => {
        const { browser } = await login();
        expect((await browser.get('/api/auth/me')).status).toBe(200);

        const res = await browser.post('/api/auth/logout');
        expect(res.status).toBe(204);
        expect(loginCookie(res)).toContain('Expires=Thu, 01 Jan 1970');
        expect((await browser.get('/api/auth/me')).status).toBe(401);
    });

    it('logout merge si fara autentificare', async () => {
        expect((await request(app).post('/api/auth/logout')).status).toBe(204);
    });
});

describe('fara chei Google', () => {
    it('login-ul raspunde cu 503, iar restul serverului merge', async () => {
        // Incarcam inca o data serverul, de data asta fara chei
        vi.stubEnv('GOOGLE_CLIENT_ID', '');
        vi.stubEnv('GOOGLE_CLIENT_SECRET', '');
        vi.resetModules();
        const { default: appWithoutGoogle } = await import('../server.js');

        for (const url of ['/api/auth/google', '/api/auth/google/callback']) {
            const res = await request(appWithoutGoogle).get(url);
            expect(res.status).toBe(503);
            expect(res.body.error.code).toBe('GOOGLE_NOT_CONFIGURED');
        }
        expect((await request(appWithoutGoogle).get('/api/auth/me')).status).toBe(401);
    });
});
