import { beforeAll, describe, expect, it, vi } from 'vitest';

let anonymous, as, ana, dan;

beforeAll(async () => {
    // Limitele se citesc la pornirea serverului, deci le micsoram inainte de import
    vi.stubEnv('API_RATE_LIMIT', '5');
    vi.stubEnv('LOGIN_RATE_LIMIT', '2');
    const helpers = await import('./helpers.js');
    ({ anonymous, as } = helpers);
    await helpers.resetDb();
    [ana, dan] = [await helpers.createUser('Ana'), await helpers.createUser('Dan')];
});

describe('securitate de baza', () => {
    it('prea multe cereri primesc 429 in formatul comun, fara sa blocheze alt utilizator', async () => {
        for (let i = 0; i < 5; i += 1) {
            expect((await as(ana).get('/auth/me')).status).toBe(200);
        }

        const blocked = await as(ana).get('/auth/me');
        expect(blocked.status).toBe(429);
        expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
        expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

        expect((await as(dan).get('/auth/me')).status).toBe(200);
    });

    it('un token falsificat nu ofera un contor nou: se numara pe IP', async () => {
        const forged = (i) => anonymous().get('/api/auth/me').set('Cookie', `token=fals${i}`);
        const statuses = [];
        for (let i = 0; i < 6; i += 1) {
            statuses.push((await forged(i)).status);
        }
        expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    });

    it('login-ul are propria limita', async () => {
        // Cookie valid, ca limita generala sa fie a lui Dan, nu cea pe IP
        const statuses = [];
        for (let i = 0; i < 3; i += 1) {
            statuses.push((await as(dan).get('/auth/google/callback')).status);
        }
        expect(statuses[1]).not.toBe(429);
        expect(statuses[2]).toBe(429);
    });

    it('raspunsurile au headerele helmet si nu anunta Express', async () => {
        const { headers } = await anonymous().get('/nimic');
        expect(headers['x-content-type-options']).toBe('nosniff');
        expect(headers['content-security-policy']).toContain("default-src 'self'");
        expect(headers).not.toHaveProperty('x-powered-by');
    });
});
